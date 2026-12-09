import {
  calculateTaskMetrics,
  generateEvidenceInsights,
  type CalculatedTaskMetrics,
  type HumanActivityInterval,
  type Project,
  type TaskRun,
  type TrackingStatus,
  type UserAccount,
  type Workflow,
  type WorkflowEvent,
  type WorkflowEventType,
  type Workspace,
} from '../shared/timeEngine';
import {
  createDemoRecordsForWorkspace,
  createInitialDemoStore,
  type AppStoreData,
} from '../shared/seedData';

const LOCAL_STORE_KEY = 'timeshadow_local_store_v1';

let memoryStore: AppStoreData | null = null;
let backendUnavailable = false;

function safeGetLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetLocal(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors in restricted iframe/privacy contexts
  }
}

function getLocalStore(): AppStoreData {
  if (memoryStore) return memoryStore;
  const raw = safeGetLocal(LOCAL_STORE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as AppStoreData;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.workspaces)) {
        memoryStore = parsed;
        return memoryStore;
      }
    } catch {
      // Fall through to clean demo store
    }
  }
  memoryStore = createInitialDemoStore();
  safeSetLocal(LOCAL_STORE_KEY, JSON.stringify(memoryStore));
  return memoryStore;
}

function saveLocalStore(store: AppStoreData): void {
  memoryStore = store;
  safeSetLocal(LOCAL_STORE_KEY, JSON.stringify(store));
}

function sanitizeUser(user: UserAccount): Omit<UserAccount, 'password'> {
  const { password: _pw, ...safe } = user;
  return safe;
}

function buildLocalSnapshot(store: AppStoreData, userId: string) {
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;

  const workspace = store.workspaces.find((w) => w.ownerId === userId);
  if (!workspace) {
    return {
      user: sanitizeUser(user),
      workspace: null,
      projects: [],
      workflows: [],
      tasks: [],
      events: [],
      humanActivities: [],
      integrations: [],
      taskMetrics: {} as Record<string, CalculatedTaskMetrics>,
      insights: [],
    };
  }

  const projects = store.projects.filter((p) => p.workspaceId === workspace.id);
  const workflows = store.workflows.filter((w) => w.workspaceId === workspace.id);
  const tasks = store.tasks.filter((t) => t.workspaceId === workspace.id);
  const taskIds = new Set(tasks.map((t) => t.id));
  const workflowIds = new Set(workflows.map((w) => w.id));
  const events = store.events.filter((e) => taskIds.has(e.task_id) || workflowIds.has(e.workflow_id));
  const humanActivities = store.humanActivities.filter((h) => taskIds.has(h.task_id));
  const integrations = store.integrations.filter((i) => i.workspaceId === workspace.id);

  const taskMetrics: Record<string, CalculatedTaskMetrics> = {};
  for (const t of tasks) {
    taskMetrics[t.id] = calculateTaskMetrics(t, events, humanActivities);
  }

  const insights = generateEvidenceInsights({
    projects,
    workflows,
    tasks,
    events,
    humanActivities,
  });

  return {
    user: sanitizeUser(user),
    workspace,
    projects,
    workflows,
    tasks,
    events,
    humanActivities,
    integrations,
    taskMetrics,
    insights,
  };
}

function inferStatusFromEvent(eventType: WorkflowEventType): TrackingStatus | null {
  switch (eventType) {
    case 'task_started':
    case 'execution_started':
    case 'review_started':
    case 'correction_started':
    case 'reexecution_started':
      return 'recording';
    case 'waiting_started':
    case 'execution_completed':
    case 'reexecution_completed':
      return 'waiting';
    case 'task_completed':
      return 'completed';
    case 'execution_failed':
      return 'connection_unavailable';
    default:
      return null;
  }
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function parseRequestBody(init?: RequestInit): Record<string, unknown> {
  if (!init?.body || typeof init.body !== 'string') return {};
  try {
    return JSON.parse(init.body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function handleLocalApi(url: string, init?: RequestInit): Response {
  const method = (init?.method || 'GET').toUpperCase();
  const path = url.split('?')[0];
  const body = parseRequestBody(init);
  const store = getLocalStore();

  // POST /api/auth/demo
  if (method === 'POST' && path === '/api/auth/demo') {
    let demoUser = store.users.find((u) => u.email === 'demo@timeshadow.example');
    if (!demoUser) {
      const fresh = createInitialDemoStore();
      store.users.push(...fresh.users);
      store.workspaces.push(...fresh.workspaces);
      store.projects.push(...fresh.projects);
      store.workflows.push(...fresh.workflows);
      store.tasks.push(...fresh.tasks);
      store.events.push(...fresh.events);
      store.humanActivities.push(...fresh.humanActivities);
      store.integrations.push(...fresh.integrations);
      saveLocalStore(store);
      demoUser = store.users.find((u) => u.email === 'demo@timeshadow.example')!;
    }
    return jsonResponse(buildLocalSnapshot(store, demoUser.id), 200);
  }

  // POST /api/auth/login
  if (method === 'POST' && path === '/api/auth/login') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    if (!email || !password) {
      return jsonResponse({ error: 'Email and password are required.' }, 400);
    }
    const user = store.users.find((u) => u.email.toLowerCase() === email && u.password === password);
    if (!user) {
      return jsonResponse(
        {
          error:
            'Invalid credentials. Try the sample account (demo@timeshadow.example / ShadowDemo123) or create a demo account.',
        },
        401
      );
    }
    return jsonResponse(buildLocalSnapshot(store, user.id), 200);
  }

  // POST /api/auth/register
  if (method === 'POST' && path === '/api/auth/register') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const name = String(body.name ?? '').trim() || 'Business Owner';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ error: 'Please enter a valid email address.' }, 400);
    }
    if (password.length < 6) {
      return jsonResponse({ error: 'Password must be at least 6 characters.' }, 400);
    }
    const existing = store.users.find((u) => u.email.toLowerCase() === email);
    if (existing) {
      if (existing.password === password) {
        return jsonResponse(buildLocalSnapshot(store, existing.id), 200);
      }
      return jsonResponse(
        { error: 'An account with this email already exists. Switch to Sign in or use a different email.' },
        409
      );
    }

    const now = new Date().toISOString();
    const suffix = Math.random().toString(36).slice(2, 6);
    const userId = `user_${Date.now()}_${suffix}`;
    const workspaceId = `ws_${Date.now()}_${suffix}`;

    const newUser: UserAccount = {
      id: userId,
      email,
      password,
      name,
      isDemo: true,
      onboardingCompleted: false,
      createdAt: now,
      preferences: {
        soundEnabled: true,
        notificationsEnabled: true,
        theme: 'dark',
      },
    };
    const newWorkspace: Workspace = {
      id: workspaceId,
      name: `${name}'s Workspace`,
      ownerId: userId,
      businessCategory: 'AI-Powered Business',
      aiActivities: [],
      isDemoEnvironment: true,
      createdAt: now,
    };
    const defaultProject: Project = {
      id: `proj_${workspaceId}_default`,
      workspaceId,
      name: 'General Operations',
      clientName: 'Internal',
      createdAt: now,
    };
    const defaultIntegrations = createDemoRecordsForWorkspace(workspaceId).integrations.map((i) => ({
      ...i,
      lastEventAt: undefined,
    }));

    store.users.push(newUser);
    store.workspaces.push(newWorkspace);
    store.projects.push(defaultProject);
    store.integrations.push(...defaultIntegrations);
    saveLocalStore(store);

    return jsonResponse(buildLocalSnapshot(store, userId), 201);
  }

  // GET /api/workspace/:userId
  const wsGetMatch = path.match(/^\/api\/workspace\/([^/]+)$/);
  if (method === 'GET' && wsGetMatch) {
    const snap = buildLocalSnapshot(store, decodeURIComponent(wsGetMatch[1]));
    if (!snap) return jsonResponse({ error: 'User workspace not found.' }, 404);
    return jsonResponse(snap, 200);
  }

  // POST /api/workspace/:workspaceId/onboarding
  const onboardingMatch = path.match(/^\/api\/workspace\/([^/]+)\/onboarding$/);
  if (method === 'POST' && onboardingMatch) {
    const wsId = decodeURIComponent(onboardingMatch[1]);
    const ws = store.workspaces.find((w) => w.id === wsId);
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);

    if (typeof body.businessName === 'string' && body.businessName.trim()) {
      ws.name = body.businessName.trim();
    }
    if (typeof body.businessCategory === 'string' && body.businessCategory.trim()) {
      ws.businessCategory = body.businessCategory.trim();
    }
    if (typeof body.businessSize === 'string') {
      ws.businessSize = body.businessSize.trim() || undefined;
    }
    if (Array.isArray(body.aiActivities)) {
      ws.aiActivities = body.aiActivities.map(String);
    }
    const owner = store.users.find((u) => u.id === ws.ownerId);
    if (owner) owner.onboardingCompleted = true;

    if (body.seedSampleData && !store.workflows.some((w) => w.workspaceId === ws.id)) {
      const sample = createDemoRecordsForWorkspace(ws.id);
      store.projects.push(...sample.projects);
      store.workflows.push(...sample.workflows);
      store.tasks.push(...sample.tasks);
      store.events.push(...sample.events);
      store.humanActivities.push(...sample.humanActivities);
    }
    saveLocalStore(store);
    return jsonResponse(buildLocalSnapshot(store, ws.ownerId), 200);
  }

  // PATCH /api/user/:userId/preferences
  const prefMatch = path.match(/^\/api\/user\/([^/]+)\/preferences$/);
  if (method === 'PATCH' && prefMatch) {
    const user = store.users.find((u) => u.id === decodeURIComponent(prefMatch[1]));
    if (!user) return jsonResponse({ error: 'User not found.' }, 404);
    if (typeof body.soundEnabled === 'boolean') user.preferences.soundEnabled = body.soundEnabled;
    if (typeof body.notificationsEnabled === 'boolean') {
      user.preferences.notificationsEnabled = body.notificationsEnabled;
    }
    if (body.theme === 'light' || body.theme === 'dark') user.preferences.theme = body.theme;
    if (typeof body.name === 'string' && body.name.trim()) user.name = body.name.trim();
    saveLocalStore(store);
    return jsonResponse(buildLocalSnapshot(store, user.id), 200);
  }

  // POST /api/projects
  if (method === 'POST' && path === '/api/projects') {
    const wsId = String(body.workspaceId ?? '');
    const ws = store.workspaces.find((w) => w.id === wsId);
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);
    if (!body.name || !String(body.name).trim()) return jsonResponse({ error: 'Project name is required.' }, 400);

    const project: Project = {
      id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspaceId: wsId,
      name: String(body.name).trim(),
      clientName: String(body.clientName ?? 'Client').trim() || 'Client',
      estimatedRevenue: typeof body.estimatedRevenue === 'number' ? body.estimatedRevenue : undefined,
      hourlyLabourRate: typeof body.hourlyLabourRate === 'number' ? body.hourlyLabourRate : undefined,
      monthlyAiSubscriptionCost:
        typeof body.monthlyAiSubscriptionCost === 'number' ? body.monthlyAiSubscriptionCost : undefined,
      createdAt: new Date().toISOString(),
    };
    store.projects.push(project);
    saveLocalStore(store);
    return jsonResponse({ project, snapshot: buildLocalSnapshot(store, ws.ownerId) }, 201);
  }

  // PATCH /api/projects/:projectId
  const projMatch = path.match(/^\/api\/projects\/([^/]+)$/);
  if (method === 'PATCH' && projMatch) {
    const project = store.projects.find((p) => p.id === decodeURIComponent(projMatch[1]));
    if (!project) return jsonResponse({ error: 'Project not found.' }, 404);
    const ws = store.workspaces.find((w) => w.id === project.workspaceId);
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);
    if (typeof body.name === 'string' && body.name.trim()) project.name = body.name.trim();
    if (typeof body.clientName === 'string' && body.clientName.trim()) project.clientName = body.clientName.trim();
    if (body.estimatedRevenue !== undefined) project.estimatedRevenue = Number(body.estimatedRevenue);
    if (body.hourlyLabourRate !== undefined) project.hourlyLabourRate = Number(body.hourlyLabourRate);
    if (body.monthlyAiSubscriptionCost !== undefined) {
      project.monthlyAiSubscriptionCost = Number(body.monthlyAiSubscriptionCost);
    }
    saveLocalStore(store);
    return jsonResponse(buildLocalSnapshot(store, ws.ownerId), 200);
  }

  // POST /api/workflows
  if (method === 'POST' && path === '/api/workflows') {
    const wsId = String(body.workspaceId ?? '');
    const ws = store.workspaces.find((w) => w.id === wsId);
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);
    if (!body.name || !String(body.name).trim()) return jsonResponse({ error: 'Workflow name is required.' }, 400);

    let resolvedProjectId = typeof body.projectId === 'string' ? body.projectId : '';
    if (!resolvedProjectId || !store.projects.some((p) => p.id === resolvedProjectId && p.workspaceId === wsId)) {
      const existing = store.projects.find((p) => p.workspaceId === wsId);
      if (existing) {
        resolvedProjectId = existing.id;
      } else {
        const createdProj: Project = {
          id: `proj_${Date.now()}`,
          workspaceId: wsId,
          name: 'General Operations',
          clientName: 'Internal',
          createdAt: new Date().toISOString(),
        };
        store.projects.push(createdProj);
        resolvedProjectId = createdProj.id;
      }
    }

    const normalizedSource: Workflow['sourceType'] =
      body.sourceType === 'webhook_collector' || body.sourceType === 'manual_tracker'
        ? body.sourceType
        : 'demo_simulator';
    const sourceLabel =
      normalizedSource === 'webhook_collector'
        ? 'Event Collector Endpoint'
        : normalizedSource === 'manual_tracker'
        ? 'Human Activity Tracker'
        : 'Demo Workflow Simulator';

    const now = new Date().toISOString();
    const workflow: Workflow = {
      id: `wf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspaceId: wsId,
      projectId: resolvedProjectId,
      name: String(body.name).trim(),
      description: String(body.description ?? '').trim() || 'AI-assisted operational workflow.',
      sourceType: normalizedSource,
      sourceLabel,
      status: 'waiting',
      isDemo: normalizedSource === 'demo_simulator',
      createdAt: now,
      lastActivityAt: now,
    };
    store.workflows.push(workflow);
    saveLocalStore(store);
    return jsonResponse({ workflow, snapshot: buildLocalSnapshot(store, ws.ownerId) }, 201);
  }

  // POST /api/tasks
  if (method === 'POST' && path === '/api/tasks') {
    const wfId = String(body.workflowId ?? '');
    const wf = store.workflows.find((w) => w.id === wfId);
    if (!wf) return jsonResponse({ error: 'Workflow not found.' }, 404);
    const ws = store.workspaces.find((w) => w.id === wf.workspaceId);
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);

    const existingRunsCount = store.tasks.filter((t) => t.workflowId === wfId).length;
    const now = new Date().toISOString();
    const task: TaskRun = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workflowId: wfId,
      workspaceId: wf.workspaceId,
      title: String(body.title ?? '').trim() || `${wf.name} (Run #${existingRunsCount + 1})`,
      status: 'recording',
      isDemo: typeof body.isDemo === 'boolean' ? body.isDemo : wf.isDemo,
      startedAt: now,
    };
    wf.status = 'recording';
    wf.lastActivityAt = now;
    store.tasks.unshift(task);
    saveLocalStore(store);
    return jsonResponse({ task, snapshot: buildLocalSnapshot(store, ws.ownerId) }, 201);
  }

  // PATCH /api/tasks/:taskId
  const taskMatch = path.match(/^\/api\/tasks\/([^/]+)$/);
  if (method === 'PATCH' && taskMatch) {
    const task = store.tasks.find((t) => t.id === decodeURIComponent(taskMatch[1]));
    if (!task) return jsonResponse({ error: 'Task run not found.' }, 404);
    const ws = store.workspaces.find((w) => w.id === task.workspaceId);
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);
    const status = body.status as TaskRun['status'];
    if (['waiting', 'recording', 'paused', 'completed', 'failed'].includes(status)) {
      task.status = status;
      if (status === 'completed' || status === 'failed') {
        task.completedAt = new Date().toISOString();
      }
      const wf = store.workflows.find((w) => w.id === task.workflowId);
      if (wf) {
        wf.status = status === 'failed' ? 'connection_unavailable' : status;
        wf.lastActivityAt = new Date().toISOString();
      }
      saveLocalStore(store);
    }
    return jsonResponse(buildLocalSnapshot(store, ws.ownerId), 200);
  }

  // POST /api/events
  if (method === 'POST' && path === '/api/events') {
    const receivedTimestamp = new Date().toISOString();
    const { event_id, task_id, workflow_id, source, event_type, source_timestamp, label, metadata } = body;
    if (!task_id || !workflow_id || !event_type) {
      return jsonResponse({ error: 'task_id, workflow_id, and event_type are required.' }, 400);
    }
    const wf = store.workflows.find((w) => w.id === workflow_id);
    if (!wf) return jsonResponse({ error: 'Workflow not found.' }, 404);
    const ws = store.workspaces.find((w) => w.id === wf.workspaceId);
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);
    const task = store.tasks.find((t) => t.id === task_id);
    if (!task) return jsonResponse({ error: 'Task run not found.' }, 404);

    const resolvedSourceTs =
      typeof source_timestamp === 'string' && !Number.isNaN(Date.parse(source_timestamp))
        ? new Date(source_timestamp).toISOString()
        : receivedTimestamp;
    const resolvedEventId = event_id
      ? String(event_id)
      : `ev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const duplicate = store.events.find(
      (e) =>
        e.event_id === resolvedEventId ||
        (e.task_id === task_id && e.event_type === event_type && e.source_timestamp === resolvedSourceTs)
    );
    if (duplicate) {
      return jsonResponse({ deduplicated: true, event: duplicate, snapshot: buildLocalSnapshot(store, ws.ownerId) }, 200);
    }

    const newEvent: WorkflowEvent = {
      event_id: resolvedEventId,
      task_id: String(task_id),
      workflow_id: String(workflow_id),
      source: String(source ?? wf.sourceType),
      event_type: event_type as WorkflowEventType,
      source_timestamp: resolvedSourceTs,
      received_timestamp: receivedTimestamp,
      label: typeof label === 'string' ? label : undefined,
      metadata: typeof metadata === 'object' && metadata !== null ? (metadata as WorkflowEvent['metadata']) : undefined,
    };
    store.events.push(newEvent);

    const inferred = inferStatusFromEvent(newEvent.event_type);
    if (inferred) {
      wf.status = inferred;
      if (newEvent.event_type === 'task_completed') {
        task.status = 'completed';
        task.completedAt = resolvedSourceTs;
      } else if (newEvent.event_type === 'execution_failed') {
        task.status = 'failed';
        task.completedAt = resolvedSourceTs;
      } else if (inferred === 'recording') {
        task.status = 'recording';
      }
    }
    wf.lastActivityAt = receivedTimestamp;
    const matchingIntegration = store.integrations.find(
      (i) => i.workspaceId === wf.workspaceId && i.method === (wf.sourceType === 'demo_simulator' ? 'simulator' : 'webhook')
    );
    if (matchingIntegration) matchingIntegration.lastEventAt = receivedTimestamp;

    saveLocalStore(store);
    return jsonResponse({ deduplicated: false, event: newEvent, snapshot: buildLocalSnapshot(store, ws.ownerId) }, 201);
  }

  // POST /api/human-activities
  if (method === 'POST' && path === '/api/human-activities') {
    const now = new Date().toISOString();
    const { action, task_id, activity_id, activity_type, notes } = body;
    const task = store.tasks.find((t) => t.id === task_id);
    if (!task) return jsonResponse({ error: 'Task run not found.' }, 404);
    const wf = store.workflows.find((w) => w.id === task.workflowId);
    if (!wf) return jsonResponse({ error: 'Workflow not found.' }, 404);
    const ws = store.workspaces.find((w) => w.id === wf.workspaceId);
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);

    if (action === 'start') {
      const interval: HumanActivityInterval = {
        activity_id: `hum_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        task_id: String(task_id),
        activity_type: (activity_type as HumanActivityInterval['activity_type']) || 'review',
        start_timestamp: now,
        notes: typeof notes === 'string' ? notes : undefined,
      };
      store.humanActivities.push(interval);
      const evType: WorkflowEventType =
        interval.activity_type === 'correction' ? 'correction_started' : 'review_started';
      store.events.push({
        event_id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        task_id: String(task_id),
        workflow_id: wf.id,
        source: 'human_activity_tracker',
        event_type: evType,
        source_timestamp: now,
        received_timestamp: now,
        label:
          interval.activity_type === 'correction'
            ? 'Human correction started (live manual control)'
            : 'Human review started (live manual control)',
      });
      wf.status = 'recording';
      task.status = 'recording';
      wf.lastActivityAt = now;
      saveLocalStore(store);
      return jsonResponse({ interval, snapshot: buildLocalSnapshot(store, ws.ownerId) }, 201);
    }

    if (action === 'finish') {
      const target =
        store.humanActivities.find((h) => h.activity_id === activity_id) ||
        [...store.humanActivities]
          .reverse()
          .find((h) => h.task_id === task_id && !h.end_timestamp && (!activity_type || h.activity_type === activity_type));
      if (!target) return jsonResponse({ error: 'No open human activity found to finish.' }, 404);
      target.end_timestamp = now;
      const evType: WorkflowEventType =
        target.activity_type === 'correction' ? 'correction_completed' : 'review_completed';
      store.events.push({
        event_id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        task_id: String(task_id),
        workflow_id: wf.id,
        source: 'human_activity_tracker',
        event_type: evType,
        source_timestamp: now,
        received_timestamp: now,
        label:
          target.activity_type === 'correction'
            ? 'Human correction finished (live manual control)'
            : 'Human review finished (live manual control)',
      });
      wf.status = 'waiting';
      wf.lastActivityAt = now;
      saveLocalStore(store);
      return jsonResponse({ interval: target, snapshot: buildLocalSnapshot(store, ws.ownerId) }, 200);
    }

    return jsonResponse({ error: 'Invalid human activity action.' }, 400);
  }

  // POST /api/integrations/:integrationId/toggle
  const intMatch = path.match(/^\/api\/integrations\/([^/]+)\/toggle$/);
  if (method === 'POST' && intMatch) {
    const integration = store.integrations.find((i) => i.id === decodeURIComponent(intMatch[1]));
    if (!integration) return jsonResponse({ error: 'Integration not found.' }, 404);
    const ws = store.workspaces.find((w) => w.id === integration.workspaceId);
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);
    if (integration.status === 'planned') {
      return jsonResponse({ error: 'This integration is planned and not available in the prototype.' }, 400);
    }
    integration.status = integration.status === 'connected' ? 'disconnected' : 'connected';
    saveLocalStore(store);
    return jsonResponse(buildLocalSnapshot(store, ws.ownerId), 200);
  }

  // POST /api/workspace/:workspaceId/reset-demo
  const resetMatch = path.match(/^\/api\/workspace\/([^/]+)\/reset-demo$/);
  if (method === 'POST' && resetMatch) {
    const ws = store.workspaces.find((w) => w.id === decodeURIComponent(resetMatch[1]));
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);

    const wfIds = new Set(store.workflows.filter((w) => w.workspaceId === ws.id).map((w) => w.id));
    const taskIds = new Set(store.tasks.filter((t) => t.workspaceId === ws.id).map((t) => t.id));
    store.projects = store.projects.filter((p) => p.workspaceId !== ws.id);
    store.workflows = store.workflows.filter((w) => w.workspaceId !== ws.id);
    store.tasks = store.tasks.filter((t) => t.workspaceId !== ws.id);
    store.events = store.events.filter((e) => !taskIds.has(e.task_id) && !wfIds.has(e.workflow_id));
    store.humanActivities = store.humanActivities.filter((h) => !taskIds.has(h.task_id));
    store.integrations = store.integrations.filter((i) => i.workspaceId !== ws.id);

    const fresh = createDemoRecordsForWorkspace(ws.id);
    store.projects.push(...fresh.projects);
    store.workflows.push(...fresh.workflows);
    store.tasks.push(...fresh.tasks);
    store.events.push(...fresh.events);
    store.humanActivities.push(...fresh.humanActivities);
    store.integrations.push(...fresh.integrations);
    saveLocalStore(store);
    return jsonResponse(buildLocalSnapshot(store, ws.ownerId), 200);
  }

  // DELETE /api/workspace/:workspaceId/data
  const deleteMatch = path.match(/^\/api\/workspace\/([^/]+)\/data$/);
  if (method === 'DELETE' && deleteMatch) {
    const ws = store.workspaces.find((w) => w.id === decodeURIComponent(deleteMatch[1]));
    if (!ws) return jsonResponse({ error: 'Workspace not found.' }, 404);
    const wfIds = new Set(store.workflows.filter((w) => w.workspaceId === ws.id).map((w) => w.id));
    const taskIds = new Set(store.tasks.filter((t) => t.workspaceId === ws.id).map((t) => t.id));
    store.workflows = store.workflows.filter((w) => w.workspaceId !== ws.id);
    store.tasks = store.tasks.filter((t) => t.workspaceId !== ws.id);
    store.events = store.events.filter((e) => !taskIds.has(e.task_id) && !wfIds.has(e.workflow_id));
    store.humanActivities = store.humanActivities.filter((h) => !taskIds.has(h.task_id));
    saveLocalStore(store);
    return jsonResponse(buildLocalSnapshot(store, ws.ownerId), 200);
  }

  // POST /api/insights/interpret
  if (method === 'POST' && path === '/api/insights/interpret') {
    return jsonResponse(
      {
        error:
          'AI narrative interpretation requires the live backend server with a Gemini API key. Deterministic evidence-based insights remain active.',
      },
      503
    );
  }

  return jsonResponse({ error: 'Endpoint not found.' }, 404);
}

/**
 * Calls the Express `/api/*` backend when mounted, and transparently falls back
 * to the local Time Shadow workspace engine if static hosting returns 404/405/HTML.
 */
export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  if (backendUnavailable) {
    return handleLocalApi(input, init);
  }

  try {
    const res = await fetch(input, {
      credentials: 'same-origin',
      ...init,
    });
    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const isKnownAuthEndpoint =
      input === '/api/auth/demo' || input === '/api/auth/login' || input === '/api/auth/register';

    if (res.status === 404 && (!isJson || isKnownAuthEndpoint)) {
      backendUnavailable = true;
      return handleLocalApi(input, init);
    }
    if (res.status === 405 || (res.ok && !isJson && input.startsWith('/api/'))) {
      backendUnavailable = true;
      return handleLocalApi(input, init);
    }
    return res;
  } catch {
    backendUnavailable = true;
    return handleLocalApi(input, init);
  }
}
