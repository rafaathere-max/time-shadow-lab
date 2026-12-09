import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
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
} from './src/shared/timeEngine.ts';
import {
  createDemoRecordsForWorkspace,
  createInitialDemoStore,
  type AppStoreData,
} from './src/shared/seedData.ts';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';
const hasNginxProxy = Boolean(process.env.NGINX_PORT);
const PORT =
  !hasNginxProxy && process.env.PORT
    ? Number(process.env.PORT) || 3000
    : Number(process.env.DEFAULT_APP_PORT) || 3000;

function resolveDataDir(): string {
  const localDir = path.resolve(process.cwd(), '.data');
  const localFile = path.join(localDir, 'timeshadow-store.json');
  try {
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    fs.accessSync(localDir, fs.constants.W_OK);
    if (fs.existsSync(localFile)) {
      fs.accessSync(localFile, fs.constants.W_OK);
    }
    return localDir;
  } catch {
    return path.join(os.tmpdir(), 'timeshadow-data');
  }
}

const DATA_DIR = resolveDataDir();
const STORE_PATH = path.join(DATA_DIR, 'timeshadow-store.json');

function ensureStore(): AppStoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createInitialDemoStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as AppStoreData;
    if (!parsed.users || !parsed.workspaces) {
      const initial = createInitialDemoStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    return parsed;
  } catch (err) {
    console.error('Failed to read store, re-initializing demo store:', err);
    return createInitialDemoStore();
  }
}

function saveStore(store: AppStoreData): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

let store: AppStoreData = ensureStore();

function sanitizeUser(user: UserAccount): Omit<UserAccount, 'password'> {
  const { password: _pw, ...safe } = user;
  return safe;
}

function buildWorkspaceSnapshot(userId: string) {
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

  const taskMetrics: Record<string, ReturnType<typeof calculateTaskMetrics>> = {};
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Auth: Demo 1-click sign-in
  app.post('/api/auth/demo', (_req, res) => {
    const demoUser = store.users.find((u) => u.email === 'demo@timeshadow.example');
    if (!demoUser) {
      store = createInitialDemoStore();
      saveStore(store);
    }
    const user = store.users.find((u) => u.email === 'demo@timeshadow.example')!;
    res.json(buildWorkspaceSnapshot(user.id));
  });

  // Auth: Email + password sign-in
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const user = store.users.find((u) => u.email.toLowerCase() === email && u.password === password);
    if (!user) {
      return res.status(401).json({
        error: 'Invalid credentials. Try the sample account (demo@timeshadow.example / ShadowDemo123) or create a demo account.',
      });
    }
    return res.json(buildWorkspaceSnapshot(user.id));
  });

  // Auth: Create prototype account
  app.post('/api/auth/register', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const name = String(req.body?.name ?? '').trim() || 'Business Owner';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      console.warn('[auth/register] Rejected invalid email');
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      console.warn('[auth/register] Rejected short password');
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const existingUser = store.users.find((u) => u.email.toLowerCase() === email);
    if (existingUser) {
      if (existingUser.password === password) {
        console.info('[auth/register] Returning existing account snapshot for', existingUser.id);
        return res.status(200).json(buildWorkspaceSnapshot(existingUser.id));
      }
      console.warn('[auth/register] Duplicate email conflict for', existingUser.id);
      return res.status(409).json({
        error: 'An account with this email already exists. Switch to Sign in or use a different email.',
      });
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
    saveStore(store);

    console.info('[auth/register] Created account', userId, 'workspace', workspaceId);
    return res.status(201).json(buildWorkspaceSnapshot(userId));
  });

  // Workspace snapshot
  app.get('/api/workspace/:userId', (req, res) => {
    const snapshot = buildWorkspaceSnapshot(req.params.userId);
    if (!snapshot) {
      return res.status(404).json({ error: 'User workspace not found.' });
    }
    return res.json(snapshot);
  });

  // Complete or update onboarding
  app.post('/api/workspace/:workspaceId/onboarding', (req, res) => {
    const { businessName, businessCategory, businessSize, aiActivities, seedSampleData, userId, userEmail, userName } = req.body ?? {};
    let ws = store.workspaces.find((w) => w.id === req.params.workspaceId);

    // Rehydrate workspace if routed to a fresh stateless container instance
    if (!ws && typeof userId === 'string' && userId.trim()) {
      const now = new Date().toISOString();
      const safeUserId = userId.trim();
      const safeName = typeof userName === 'string' && userName.trim() ? userName.trim() : 'Business Owner';
      const safeEmail = typeof userEmail === 'string' && userEmail.trim() ? userEmail.trim().toLowerCase() : `${safeUserId}@timeshadow.local`;

      let owner = store.users.find((u) => u.id === safeUserId);
      if (!owner) {
        owner = {
          id: safeUserId,
          email: safeEmail,
          name: safeName,
          isDemo: true,
          onboardingCompleted: true,
          createdAt: now,
          preferences: {
            soundEnabled: true,
            notificationsEnabled: true,
            theme: 'dark',
          },
        };
        store.users.push(owner);
      }

      ws = {
        id: req.params.workspaceId,
        name: typeof businessName === 'string' && businessName.trim() ? businessName.trim() : `${safeName}'s Workspace`,
        ownerId: owner.id,
        businessCategory: typeof businessCategory === 'string' && businessCategory.trim() ? businessCategory.trim() : 'AI-Powered Business',
        aiActivities: Array.isArray(aiActivities) ? aiActivities.map(String) : [],
        isDemoEnvironment: true,
        createdAt: now,
      };
      store.workspaces.push(ws);
      store.projects.push({
        id: `proj_${ws.id}_default`,
        workspaceId: ws.id,
        name: 'General Operations',
        clientName: 'Internal',
        createdAt: now,
      });
      store.integrations.push(
        ...createDemoRecordsForWorkspace(ws.id).integrations.map((i) => ({ ...i, lastEventAt: undefined }))
      );
    }

    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    if (typeof businessName === 'string' && businessName.trim()) {
      ws.name = businessName.trim();
    }
    if (typeof businessCategory === 'string' && businessCategory.trim()) {
      ws.businessCategory = businessCategory.trim();
    }
    if (typeof businessSize === 'string') {
      ws.businessSize = businessSize.trim() || undefined;
    }
    if (Array.isArray(aiActivities)) {
      ws.aiActivities = aiActivities.map(String);
    }

    const owner = store.users.find((u) => u.id === ws.ownerId);
    if (owner) {
      owner.onboardingCompleted = true;
    }

    if (seedSampleData && !store.workflows.some((w) => w.workspaceId === ws.id)) {
      const sample = createDemoRecordsForWorkspace(ws.id);
      store.projects.push(...sample.projects);
      store.workflows.push(...sample.workflows);
      store.tasks.push(...sample.tasks);
      store.events.push(...sample.events);
      store.humanActivities.push(...sample.humanActivities);
    }

    saveStore(store);
    return res.json(buildWorkspaceSnapshot(ws.ownerId));
  });

  // User preferences (sound / notifications / theme)
  app.patch('/api/user/:userId/preferences', (req, res) => {
    const user = store.users.find((u) => u.id === req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (typeof req.body?.soundEnabled === 'boolean') {
      user.preferences.soundEnabled = req.body.soundEnabled;
    }
    if (typeof req.body?.notificationsEnabled === 'boolean') {
      user.preferences.notificationsEnabled = req.body.notificationsEnabled;
    }
    if (req.body?.theme === 'light' || req.body?.theme === 'dark') {
      user.preferences.theme = req.body.theme;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      user.name = req.body.name.trim();
    }

    saveStore(store);
    return res.json(buildWorkspaceSnapshot(user.id));
  });

  // Projects: create & update economics
  app.post('/api/projects', (req, res) => {
    const { workspaceId, name, clientName, estimatedRevenue, hourlyLabourRate, monthlyAiSubscriptionCost } = req.body ?? {};
    const ws = store.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });
    if (!name || !String(name).trim()) return res.status(400).json({ error: 'Project name is required.' });

    const project: Project = {
      id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspaceId,
      name: String(name).trim(),
      clientName: String(clientName ?? 'Client').trim() || 'Client',
      estimatedRevenue: typeof estimatedRevenue === 'number' ? estimatedRevenue : undefined,
      hourlyLabourRate: typeof hourlyLabourRate === 'number' ? hourlyLabourRate : undefined,
      monthlyAiSubscriptionCost: typeof monthlyAiSubscriptionCost === 'number' ? monthlyAiSubscriptionCost : undefined,
      createdAt: new Date().toISOString(),
    };

    store.projects.push(project);
    saveStore(store);
    return res.status(201).json({ project, snapshot: buildWorkspaceSnapshot(ws.ownerId) });
  });

  app.patch('/api/projects/:projectId', (req, res) => {
    const project = store.projects.find((p) => p.id === req.params.projectId);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    const ws = store.workspaces.find((w) => w.id === project.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    const { estimatedRevenue, hourlyLabourRate, monthlyAiSubscriptionCost, name, clientName } = req.body ?? {};
    if (typeof name === 'string' && name.trim()) project.name = name.trim();
    if (typeof clientName === 'string' && clientName.trim()) project.clientName = clientName.trim();
    if (estimatedRevenue !== undefined) project.estimatedRevenue = Number(estimatedRevenue);
    if (hourlyLabourRate !== undefined) project.hourlyLabourRate = Number(hourlyLabourRate);
    if (monthlyAiSubscriptionCost !== undefined) project.monthlyAiSubscriptionCost = Number(monthlyAiSubscriptionCost);

    saveStore(store);
    return res.json(buildWorkspaceSnapshot(ws.ownerId));
  });

  // Workflows: create
  app.post('/api/workflows', (req, res) => {
    const { workspaceId, projectId, name, description, sourceType } = req.body ?? {};
    const ws = store.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });
    if (!name || !String(name).trim()) return res.status(400).json({ error: 'Workflow name is required.' });

    let resolvedProjectId = projectId;
    if (!resolvedProjectId || !store.projects.some((p) => p.id === resolvedProjectId && p.workspaceId === workspaceId)) {
      const existing = store.projects.find((p) => p.workspaceId === workspaceId);
      if (existing) {
        resolvedProjectId = existing.id;
      } else {
        const createdProj: Project = {
          id: `proj_${Date.now()}`,
          workspaceId,
          name: 'General Operations',
          clientName: 'Internal',
          createdAt: new Date().toISOString(),
        };
        store.projects.push(createdProj);
        resolvedProjectId = createdProj.id;
      }
    }

    const normalizedSource: Workflow['sourceType'] =
      sourceType === 'webhook_collector' || sourceType === 'manual_tracker' ? sourceType : 'demo_simulator';

    const sourceLabel =
      normalizedSource === 'webhook_collector'
        ? 'Event Collector Endpoint'
        : normalizedSource === 'manual_tracker'
        ? 'Human Activity Tracker'
        : 'Demo Workflow Simulator';

    const now = new Date().toISOString();
    const workflow: Workflow = {
      id: `wf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspaceId,
      projectId: resolvedProjectId,
      name: String(name).trim(),
      description: String(description ?? '').trim() || 'AI-assisted operational workflow.',
      sourceType: normalizedSource,
      sourceLabel,
      status: 'waiting',
      isDemo: normalizedSource === 'demo_simulator',
      createdAt: now,
      lastActivityAt: now,
    };

    store.workflows.push(workflow);
    saveStore(store);
    return res.status(201).json({ workflow, snapshot: buildWorkspaceSnapshot(ws.ownerId) });
  });

  app.patch('/api/workflows/:workflowId/status', (req, res) => {
    const wf = store.workflows.find((w) => w.id === req.params.workflowId);
    if (!wf) return res.status(404).json({ error: 'Workflow not found.' });
    const ws = store.workspaces.find((w) => w.id === wf.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    const status = req.body?.status as TrackingStatus;
    if (['waiting', 'recording', 'paused', 'completed', 'connection_unavailable'].includes(status)) {
      wf.status = status;
      wf.lastActivityAt = new Date().toISOString();
      saveStore(store);
    }
    return res.json(buildWorkspaceSnapshot(ws.ownerId));
  });

  // Tasks: start a new run
  app.post('/api/tasks', (req, res) => {
    const { workflowId, title, isDemo } = req.body ?? {};
    const wf = store.workflows.find((w) => w.id === workflowId);
    if (!wf) return res.status(404).json({ error: 'Workflow not found.' });
    const ws = store.workspaces.find((w) => w.id === wf.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    const existingRunsCount = store.tasks.filter((t) => t.workflowId === workflowId).length;
    const now = new Date().toISOString();
    const task: TaskRun = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workflowId,
      workspaceId: wf.workspaceId,
      title: String(title ?? '').trim() || `${wf.name} (Run #${existingRunsCount + 1})`,
      status: 'recording',
      isDemo: typeof isDemo === 'boolean' ? isDemo : wf.isDemo,
      startedAt: now,
    };

    wf.status = 'recording';
    wf.lastActivityAt = now;
    store.tasks.unshift(task);
    saveStore(store);

    return res.status(201).json({ task, snapshot: buildWorkspaceSnapshot(ws.ownerId) });
  });

  app.patch('/api/tasks/:taskId', (req, res) => {
    const task = store.tasks.find((t) => t.id === req.params.taskId);
    if (!task) return res.status(404).json({ error: 'Task run not found.' });
    const ws = store.workspaces.find((w) => w.id === task.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    const { status } = req.body ?? {};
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
      saveStore(store);
    }

    return res.json(buildWorkspaceSnapshot(ws.ownerId));
  });

  // Core Event Collector Endpoint (Part 10 & Part 18)
  app.post('/api/events', (req, res) => {
    const receivedTimestamp = new Date().toISOString();
    const { event_id, task_id, workflow_id, source, event_type, source_timestamp, label, metadata } = req.body ?? {};

    if (!task_id || !workflow_id || !event_type) {
      return res.status(400).json({ error: 'task_id, workflow_id, and event_type are required.' });
    }

    const wf = store.workflows.find((w) => w.id === workflow_id);
    if (!wf) return res.status(404).json({ error: 'Workflow not found.' });
    const ws = store.workspaces.find((w) => w.id === wf.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    const task = store.tasks.find((t) => t.id === task_id);
    if (!task) return res.status(404).json({ error: 'Task run not found.' });

    const resolvedSourceTs =
      typeof source_timestamp === 'string' && !Number.isNaN(Date.parse(source_timestamp))
        ? new Date(source_timestamp).toISOString()
        : receivedTimestamp;

    const resolvedEventId = event_id ? String(event_id) : `ev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    // Deduplicate identical event deliveries
    const duplicate = store.events.find(
      (e) =>
        e.event_id === resolvedEventId ||
        (e.task_id === task_id && e.event_type === event_type && e.source_timestamp === resolvedSourceTs)
    );

    if (duplicate) {
      return res.status(200).json({
        deduplicated: true,
        event: duplicate,
        snapshot: buildWorkspaceSnapshot(ws.ownerId),
      });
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
      metadata: typeof metadata === 'object' && metadata !== null ? metadata : undefined,
    };

    store.events.push(newEvent);

    // Update task & workflow state safely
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
    if (matchingIntegration) {
      matchingIntegration.lastEventAt = receivedTimestamp;
    }

    saveStore(store);
    return res.status(201).json({
      deduplicated: false,
      event: newEvent,
      snapshot: buildWorkspaceSnapshot(ws.ownerId),
    });
  });

  // Human Activity Interval Recording (Part 12)
  app.post('/api/human-activities', (req, res) => {
    const now = new Date().toISOString();
    const { action, task_id, activity_id, activity_type, notes } = req.body ?? {};
    const task = store.tasks.find((t) => t.id === task_id);
    if (!task) return res.status(404).json({ error: 'Task run not found.' });
    const wf = store.workflows.find((w) => w.id === task.workflowId);
    if (!wf) return res.status(404).json({ error: 'Workflow not found.' });
    const ws = store.workspaces.find((w) => w.id === wf.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    if (action === 'start') {
      const interval: HumanActivityInterval = {
        activity_id: `hum_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        task_id,
        activity_type: activity_type || 'review',
        start_timestamp: now,
        notes: typeof notes === 'string' ? notes : undefined,
      };
      store.humanActivities.push(interval);

      const evType: WorkflowEventType =
        interval.activity_type === 'correction' ? 'correction_started' : 'review_started';
      store.events.push({
        event_id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        task_id,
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
      saveStore(store);
      return res.status(201).json({ interval, snapshot: buildWorkspaceSnapshot(ws.ownerId) });
    }

    if (action === 'finish') {
      const target =
        store.humanActivities.find((h) => h.activity_id === activity_id) ||
        [...store.humanActivities].reverse().find((h) => h.task_id === task_id && !h.end_timestamp && (!activity_type || h.activity_type === activity_type));
      if (!target) {
        return res.status(404).json({ error: 'No open human activity found to finish.' });
      }
      target.end_timestamp = now;

      const evType: WorkflowEventType =
        target.activity_type === 'correction' ? 'correction_completed' : 'review_completed';
      store.events.push({
        event_id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        task_id,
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
      saveStore(store);
      return res.json({ interval: target, snapshot: buildWorkspaceSnapshot(ws.ownerId) });
    }

    return res.status(400).json({ error: 'Invalid human activity action. Use "start" or "finish".' });
  });

  // Toggle integration source (disconnect / reconnect)
  app.post('/api/integrations/:integrationId/toggle', (req, res) => {
    const integration = store.integrations.find((i) => i.id === req.params.integrationId);
    if (!integration) return res.status(404).json({ error: 'Integration not found.' });
    const ws = store.workspaces.find((w) => w.id === integration.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    if (integration.status === 'planned') {
      return res.status(400).json({ error: 'This integration is planned and not available in the prototype.' });
    }

    integration.status = integration.status === 'connected' ? 'disconnected' : 'connected';
    saveStore(store);
    return res.json(buildWorkspaceSnapshot(ws.ownerId));
  });

  // Reset demo workspace to clean baseline
  app.post('/api/workspace/:workspaceId/reset-demo', (req, res) => {
    const ws = store.workspaces.find((w) => w.id === req.params.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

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

    saveStore(store);
    return res.json(buildWorkspaceSnapshot(ws.ownerId));
  });

  // Delete all recorded workflow & event data for workspace (Privacy control)
  app.delete('/api/workspace/:workspaceId/data', (req, res) => {
    const ws = store.workspaces.find((w) => w.id === req.params.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    const wfIds = new Set(store.workflows.filter((w) => w.workspaceId === ws.id).map((w) => w.id));
    const taskIds = new Set(store.tasks.filter((t) => t.workspaceId === ws.id).map((t) => t.id));

    store.workflows = store.workflows.filter((w) => w.workspaceId !== ws.id);
    store.tasks = store.tasks.filter((t) => t.workspaceId !== ws.id);
    store.events = store.events.filter((e) => !taskIds.has(e.task_id) && !wfIds.has(e.workflow_id));
    store.humanActivities = store.humanActivities.filter((h) => !taskIds.has(h.task_id));

    saveStore(store);
    return res.json(buildWorkspaceSnapshot(ws.ownerId));
  });

  // Gemini AI Evidence Interpretation (Measure first. Interpret second.)
  app.post('/api/insights/interpret', async (req, res) => {
    const { workspaceId } = req.body ?? {};
    const ws = store.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error: 'Gemini API key is not configured in environment secrets. Deterministic evidence-based insights remain active.',
      });
    }

    const snapshot = buildWorkspaceSnapshot(ws.ownerId);
    if (!snapshot || snapshot.tasks.length === 0) {
      return res.status(400).json({ error: 'Record at least one workflow run before requesting AI interpretation.' });
    }

    const evidencePayload = {
      workspaceName: ws.name,
      businessCategory: ws.businessCategory,
      projects: snapshot.projects.map((p) => ({
        name: p.name,
        client: p.clientName,
        estimatedRevenue: p.estimatedRevenue ?? null,
        hourlyLabourRate: p.hourlyLabourRate ?? null,
        monthlyAiSubscriptionCost: p.monthlyAiSubscriptionCost ?? null,
      })),
      measuredRuns: snapshot.tasks.map((t) => {
        const m = snapshot.taskMetrics[t.id];
        const wf = snapshot.workflows.find((w) => w.id === t.workflowId);
        return {
          workflowName: wf?.name ?? t.workflowId,
          taskTitle: t.title,
          aiExecutionSeconds: Math.round((m?.aiExecutionMs ?? 0) / 1000),
          humanActiveSeconds: Math.round((m?.humanActiveMs ?? 0) / 1000),
          waitingSeconds: Math.round((m?.waitingMs ?? 0) / 1000),
          reworkSeconds: Math.round((m?.reworkMs ?? 0) / 1000),
          totalElapsedSeconds: Math.round((m?.totalElapsedMs ?? 0) / 1000),
          unclassifiedSeconds: Math.round((m?.unclassifiedMs ?? 0) / 1000),
          reworkCycles: m?.reworkCycles ?? 0,
          dataCompleteness: m?.dataCompleteness ?? 'unavailable',
        };
      }),
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Interpret ONLY the following independently measured workflow timestamps for ${ws.name}. Never invent missing numbers or exaggerate savings. Cite exact measured durations from the JSON.\n\n${JSON.stringify(evidencePayload, null, 2)}`,
        config: {
          systemInstruction:
            'You are Time Shadow, a calm, grounded operational time intelligence analyst for non-technical business owners. Follow "Measure first. Interpret second." Only state observations directly backed by the supplied numbers. Keep prose concise, objective, and practical.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: {
                type: Type.STRING,
                description: '2-3 sentence plain-language summary citing the exact measured totals.',
              },
              keyFindings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    observation: { type: Type.STRING },
                    recommendation: { type: Type.STRING },
                  },
                },
              },
              dataLimitations: {
                type: Type.STRING,
                description: 'Brief note on missing financial inputs, small sample size, or demo nature if applicable.',
              },
            },
          },
        },
      });

      const text = (response.text ?? '{}').trim();
      const parsed = JSON.parse(text);
      return res.json({
        interpretedAt: new Date().toISOString(),
        interpretation: parsed,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to interpret workflow data with Gemini.';
      console.error('Gemini interpretation error:', message);
      return res.status(502).json({ error: message });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    console.error('[api/error]', status, message);
    res.status(status).json({ error: message });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Time Shadow server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
