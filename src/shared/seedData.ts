import type {
  HumanActivityInterval,
  IntegrationSource,
  Project,
  TaskRun,
  UserAccount,
  Workflow,
  WorkflowEvent,
  Workspace,
} from './timeEngine';

export interface AppStoreData {
  users: UserAccount[];
  workspaces: Workspace[];
  projects: Project[];
  workflows: Workflow[];
  tasks: TaskRun[];
  events: WorkflowEvent[];
  humanActivities: HumanActivityInterval[];
  integrations: IntegrationSource[];
}

export function createDemoRecordsForWorkspace(workspaceId: string): {
  projects: Project[];
  workflows: Workflow[];
  tasks: TaskRun[];
  events: WorkflowEvent[];
  humanActivities: HumanActivityInterval[];
  integrations: IntegrationSource[];
} {
  // Base time: Dec 9, 2026 09:00:00Z for clean deterministic illustrative demo run
  const base = Date.parse('2026-12-09T09:00:00.000Z');
  const iso = (offsetSec: number) => new Date(base + offsetSec * 1000).toISOString();

  const projectId = `proj_${workspaceId}_meridian`;
  const projectOpsId = `proj_${workspaceId}_internal`;

  const projects: Project[] = [
    {
      id: projectId,
      workspaceId,
      name: 'Holiday Social Campaign',
      clientName: 'Meridian Retail',
      estimatedRevenue: 2400,
      hourlyLabourRate: 65,
      monthlyAiSubscriptionCost: 80,
      createdAt: iso(0),
    },
    {
      id: projectOpsId,
      workspaceId,
      name: 'Weekly Client Brief Digest',
      clientName: 'Northstar Internal Ops',
      estimatedRevenue: 0,
      hourlyLabourRate: 55,
      monthlyAiSubscriptionCost: 40,
      createdAt: iso(0),
    },
  ];

  const wfCampaignId = `wf_${workspaceId}_campaign`;
  const wfBriefId = `wf_${workspaceId}_brief`;

  const workflows: Workflow[] = [
    {
      id: wfCampaignId,
      workspaceId,
      projectId,
      name: 'AI Campaign Production',
      description:
        'Generate social campaign drafts for Meridian Retail, run editorial review, record copy corrections, re-generate revised assets, and log final approval.',
      sourceType: 'demo_simulator',
      sourceLabel: 'Demo Workflow Simulator',
      status: 'completed',
      isDemo: true,
      createdAt: iso(0),
      lastActivityAt: iso(1024),
    },
    {
      id: wfBriefId,
      workspaceId,
      projectId: projectOpsId,
      name: 'Client Brief Summarisation',
      description:
        'Summarise incoming client campaign briefs into structured creative checklists for account managers.',
      sourceType: 'webhook_collector',
      sourceLabel: 'Event Collector Endpoint',
      status: 'waiting',
      isDemo: true,
      createdAt: iso(1200),
      lastActivityAt: iso(2140),
    },
  ];

  const task1Id = `task_${workspaceId}_campaign_001`;
  const task2Id = `task_${workspaceId}_brief_001`;

  const tasks: TaskRun[] = [
    {
      id: task1Id,
      workflowId: wfCampaignId,
      workspaceId,
      title: 'Create a social media campaign for Meridian Retail (Run #1 — Illustrative)',
      status: 'completed',
      isDemo: true,
      startedAt: iso(0),
      completedAt: iso(1024),
    },
    {
      id: task2Id,
      workflowId: wfBriefId,
      workspaceId,
      title: 'Summarise Q4 Meridian Retail creative brief (Illustrative)',
      status: 'completed',
      isDemo: true,
      startedAt: iso(1500),
      completedAt: iso(2140),
    },
  ];

  // Realistic 10-step scenario from Part 11:
  // AI execution: 0:04 -> 0:36 (32s) + re-execution 8:10 -> 8:32 (22s) = 54s AI
  // Waiting: 0:36 -> 2:16 (100s), 7:40 -> 8:10 (30s), 8:32 -> 10:12 (100s), 15:40 -> 17:00 (80s) = 310s (5m 10s)
  // Human review 1: 2:16 -> 5:46 (210s = 3m 30s)
  // Human corrections: 5:46 -> 7:40 (114s = 1m 54s)
  // Human review 2: 10:12 -> 15:40 (328s = 5m 28s)
  // Approval + Complete: 17:00 -> 17:04 (4s)
  // Total elapsed: 1024s (17m 04s)
  const events: WorkflowEvent[] = [
    {
      event_id: `${task1Id}_ev_01`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'demo_simulator',
      event_type: 'task_started',
      source_timestamp: iso(0),
      received_timestamp: iso(1),
      label: 'Task started — Campaign brief queued',
    },
    {
      event_id: `${task1Id}_ev_02`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'demo_simulator',
      event_type: 'execution_started',
      source_timestamp: iso(4),
      received_timestamp: iso(5),
      label: 'AI execution started — Generating 6 social concepts',
    },
    {
      event_id: `${task1Id}_ev_03`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'demo_simulator',
      event_type: 'execution_completed',
      source_timestamp: iso(36),
      received_timestamp: iso(37),
      label: 'Content generated — First AI draft ready',
    },
    {
      event_id: `${task1Id}_ev_04`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'human_activity_tracker',
      event_type: 'review_started',
      source_timestamp: iso(136),
      received_timestamp: iso(136),
      label: 'Human review started — Copywriter checking brand tone',
    },
    {
      event_id: `${task1Id}_ev_05`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'human_activity_tracker',
      event_type: 'review_completed',
      source_timestamp: iso(346),
      received_timestamp: iso(346),
      label: 'Initial review finished — Tone adjustments required',
    },
    {
      event_id: `${task1Id}_ev_06`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'human_activity_tracker',
      event_type: 'correction_started',
      source_timestamp: iso(346),
      received_timestamp: iso(347),
      label: 'Corrections started — Logging brand guidelines & offer edits',
    },
    {
      event_id: `${task1Id}_ev_07`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'human_activity_tracker',
      event_type: 'correction_completed',
      source_timestamp: iso(460),
      received_timestamp: iso(460),
      label: 'Corrections recorded — Prompt updated with constraints',
    },
    {
      event_id: `${task1Id}_ev_08`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'demo_simulator',
      event_type: 'reexecution_started',
      source_timestamp: iso(490),
      received_timestamp: iso(491),
      label: 'AI re-execution started — Generating revised campaign copy',
    },
    {
      event_id: `${task1Id}_ev_09`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'demo_simulator',
      event_type: 'reexecution_completed',
      source_timestamp: iso(512),
      received_timestamp: iso(513),
      label: 'Revised version generated',
    },
    {
      event_id: `${task1Id}_ev_10`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'human_activity_tracker',
      event_type: 'review_started',
      source_timestamp: iso(612),
      received_timestamp: iso(612),
      label: 'Human review of revision started',
    },
    {
      event_id: `${task1Id}_ev_11`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'human_activity_tracker',
      event_type: 'review_completed',
      source_timestamp: iso(940),
      received_timestamp: iso(940),
      label: 'Revision review finished — Ready for sign-off',
    },
    {
      event_id: `${task1Id}_ev_12`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'human_activity_tracker',
      event_type: 'approval_recorded',
      source_timestamp: iso(1020),
      received_timestamp: iso(1020),
      label: 'Final approval recorded by Account Lead',
    },
    {
      event_id: `${task1Id}_ev_13`,
      task_id: task1Id,
      workflow_id: wfCampaignId,
      source: 'demo_simulator',
      event_type: 'task_completed',
      source_timestamp: iso(1024),
      received_timestamp: iso(1025),
      label: 'Task completed — Campaign handed off for scheduling',
    },
    // Task 2: Brief Summarisation (clean light oversight)
    {
      event_id: `${task2Id}_ev_01`,
      task_id: task2Id,
      workflow_id: wfBriefId,
      source: 'webhook_collector',
      event_type: 'task_started',
      source_timestamp: iso(1500),
      received_timestamp: iso(1501),
      label: 'Brief document ingested',
    },
    {
      event_id: `${task2Id}_ev_02`,
      task_id: task2Id,
      workflow_id: wfBriefId,
      source: 'webhook_collector',
      event_type: 'execution_started',
      source_timestamp: iso(1505),
      received_timestamp: iso(1506),
      label: 'AI brief extraction started',
    },
    {
      event_id: `${task2Id}_ev_03`,
      task_id: task2Id,
      workflow_id: wfBriefId,
      source: 'webhook_collector',
      event_type: 'execution_completed',
      source_timestamp: iso(1545),
      received_timestamp: iso(1546),
      label: 'Structured brief checklist generated',
    },
    {
      event_id: `${task2Id}_ev_04`,
      task_id: task2Id,
      workflow_id: wfBriefId,
      source: 'human_activity_tracker',
      event_type: 'review_started',
      source_timestamp: iso(1660),
      received_timestamp: iso(1660),
      label: 'Account manager sanity-check started',
    },
    {
      event_id: `${task2Id}_ev_05`,
      task_id: task2Id,
      workflow_id: wfBriefId,
      source: 'human_activity_tracker',
      event_type: 'review_completed',
      source_timestamp: iso(1880),
      received_timestamp: iso(1880),
      label: 'Sanity-check complete',
    },
    {
      event_id: `${task2Id}_ev_06`,
      task_id: task2Id,
      workflow_id: wfBriefId,
      source: 'human_activity_tracker',
      event_type: 'approval_recorded',
      source_timestamp: iso(2135),
      received_timestamp: iso(2135),
      label: 'Checklist approved',
    },
    {
      event_id: `${task2Id}_ev_07`,
      task_id: task2Id,
      workflow_id: wfBriefId,
      source: 'webhook_collector',
      event_type: 'task_completed',
      source_timestamp: iso(2140),
      received_timestamp: iso(2141),
      label: 'Task completed',
    },
  ];

  const humanActivities: HumanActivityInterval[] = [
    {
      activity_id: `${task1Id}_hum_01`,
      task_id: task1Id,
      activity_type: 'review',
      start_timestamp: iso(136),
      end_timestamp: iso(346),
      notes: 'Reviewed initial 6 AI-generated social posts against Meridian Retail tone.',
    },
    {
      activity_id: `${task1Id}_hum_02`,
      task_id: task1Id,
      activity_type: 'correction',
      start_timestamp: iso(346),
      end_timestamp: iso(460),
      notes: 'Adjusted seasonal discount phrasing and CTA constraints.',
    },
    {
      activity_id: `${task1Id}_hum_03`,
      task_id: task1Id,
      activity_type: 'review',
      start_timestamp: iso(612),
      end_timestamp: iso(940),
      notes: 'Edited revised AI captions and verified compliance copy.',
    },
    {
      activity_id: `${task2Id}_hum_01`,
      task_id: task2Id,
      activity_type: 'review',
      start_timestamp: iso(1660),
      end_timestamp: iso(1880),
      notes: 'Verified deliverables list and campaign dates.',
    },
  ];

  const integrations: IntegrationSource[] = [
    {
      id: `int_${workspaceId}_sim`,
      workspaceId,
      provider: 'Time Shadow Simulator',
      label: 'Interactive Demo Workflow Simulator',
      method: 'simulator',
      status: 'connected',
      permissions: 'Emits timestamped workflow lifecycle events into the workspace collector.',
      description: 'Generates realistic sequential workflow events for testing and demonstration.',
      lastEventAt: iso(1025),
    },
    {
      id: `int_${workspaceId}_webhook`,
      workspaceId,
      provider: 'Event Collector API',
      label: 'REST / Webhook Event Collector',
      method: 'webhook',
      status: 'connected',
      permissions: 'Accepts POST /api/events JSON payloads with independent receipt timestamps.',
      description: 'Observe external scripts or agents by posting structured workflow event timestamps.',
      lastEventAt: iso(2141),
    },
    {
      id: `int_${workspaceId}_n8n`,
      workspaceId,
      provider: 'Automation Platforms',
      label: 'n8n / Zapier / Make Connector',
      method: 'webhook',
      status: 'planned',
      permissions: 'Not connected in prototype',
      description: 'Pre-built templates for automation platforms. Planned for post-prototype release.',
    },
    {
      id: `int_${workspaceId}_agentsdk`,
      workspaceId,
      provider: 'AI Agent SDKs',
      label: 'Python / TypeScript Agent Instrumentation',
      method: 'sdk',
      status: 'planned',
      permissions: 'Not connected in prototype',
      description: 'Lightweight wrapper for LangGraph, CrewAI, or custom agent loops. Planned.',
    },
  ];

  return { projects, workflows, tasks, events, humanActivities, integrations };
}

export function createInitialDemoStore(): AppStoreData {
  const demoUserId = 'user_demo_northstar';
  const demoWorkspaceId = 'ws_northstar_demo';
  const now = '2026-12-09T09:00:00.000Z';

  const demoUser: UserAccount = {
    id: demoUserId,
    email: 'demo@timeshadow.example',
    password: 'ShadowDemo123',
    name: 'Clara Vance',
    isDemo: true,
    onboardingCompleted: true,
    createdAt: now,
    preferences: {
      soundEnabled: true,
      notificationsEnabled: true,
      theme: 'dark',
    },
  };

  const demoWorkspace: Workspace = {
    id: demoWorkspaceId,
    name: 'Northstar Creative Studio',
    ownerId: demoUserId,
    businessCategory: 'Digital & Marketing Agency',
    businessSize: '6–15 people',
    aiActivities: ['Marketing and content', 'Research and reporting'],
    isDemoEnvironment: true,
    createdAt: now,
  };

  const seeded = createDemoRecordsForWorkspace(demoWorkspaceId);

  return {
    users: [demoUser],
    workspaces: [demoWorkspace],
    ...seeded,
  };
}
