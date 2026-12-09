export type TrackingStatus =
  | 'waiting'
  | 'recording'
  | 'paused'
  | 'completed'
  | 'connection_unavailable';

export type WorkflowEventType =
  | 'task_started'
  | 'execution_started'
  | 'execution_completed'
  | 'execution_failed'
  | 'review_started'
  | 'review_completed'
  | 'correction_started'
  | 'correction_completed'
  | 'reexecution_started'
  | 'reexecution_completed'
  | 'approval_recorded'
  | 'task_completed'
  | 'waiting_started'
  | 'waiting_ended';

export type HumanActivityType = 'review' | 'correction' | 'approval' | 'manual_work';

export interface UserPreferences {
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  theme?: 'light' | 'dark';
}

export interface UserAccount {
  id: string;
  email: string;
  password?: string;
  name: string;
  isDemo: boolean;
  onboardingCompleted: boolean;
  createdAt: string;
  preferences: UserPreferences;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  businessCategory: string;
  businessSize?: string;
  aiActivities: string[];
  isDemoEnvironment: boolean;
  createdAt: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  clientName: string;
  estimatedRevenue?: number;
  hourlyLabourRate?: number;
  monthlyAiSubscriptionCost?: number;
  createdAt: string;
}

export interface Workflow {
  id: string;
  workspaceId: string;
  projectId: string;
  name: string;
  description: string;
  sourceType: 'demo_simulator' | 'webhook_collector' | 'manual_tracker';
  sourceLabel: string;
  status: TrackingStatus;
  isDemo: boolean;
  createdAt: string;
  lastActivityAt: string;
}

export interface TaskRun {
  id: string;
  workflowId: string;
  workspaceId: string;
  title: string;
  status: 'waiting' | 'recording' | 'paused' | 'completed' | 'failed';
  isDemo: boolean;
  startedAt: string;
  completedAt?: string;
}

export interface WorkflowEvent {
  event_id: string;
  task_id: string;
  workflow_id: string;
  source: string;
  event_type: WorkflowEventType;
  source_timestamp: string;
  received_timestamp: string;
  label?: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface HumanActivityInterval {
  activity_id: string;
  task_id: string;
  activity_type: HumanActivityType;
  start_timestamp: string;
  end_timestamp?: string;
  notes?: string;
}

export interface IntegrationSource {
  id: string;
  workspaceId: string;
  provider: string;
  label: string;
  method: 'simulator' | 'webhook' | 'sdk' | 'oauth';
  status: 'connected' | 'available' | 'planned' | 'disconnected';
  permissions: string;
  description: string;
  lastEventAt?: string;
}

export interface TimeInterval {
  startMs: number;
  endMs: number;
  category: 'ai_execution' | 'human_active' | 'waiting' | 'rework';
  label: string;
}

export interface CalculatedTaskMetrics {
  taskId: string;
  workflowId: string;
  aiExecutionMs: number;
  humanActiveMs: number;
  waitingMs: number;
  reworkMs: number;
  totalElapsedMs: number;
  unclassifiedMs: number;
  reworkCycles: number;
  duplicateEventsIgnored: number;
  outOfOrderEventsDetected: number;
  hasMissingBoundaries: boolean;
  isOngoing: boolean;
  isFailed: boolean;
  dataCompleteness: 'complete' | 'partial' | 'unavailable';
  startTimestamp?: string;
  endTimestamp?: string;
  intervals: TimeInterval[];
  sortedEvents: WorkflowEvent[];
}

export interface BusinessInsight {
  id: string;
  decisionArea:
    | 'keep_workflow'
    | 'modify_workflow'
    | 'assign_person'
    | 'automate_next'
    | 'project_profitability'
    | 'subscription_value';
  decisionTitle: string;
  workflowId?: string;
  projectId?: string;
  severity: 'attention' | 'neutral' | 'informative';
  observed: string;
  supportingMeasurements: string[];
  whyItMatters: string;
  possibleNextStep: string;
  hasSufficientData: boolean;
}

export function mergeIntervals(intervals: Array<{ startMs: number; endMs: number }>): Array<{ startMs: number; endMs: number }> {
  const valid = intervals
    .filter((i) => Number.isFinite(i.startMs) && Number.isFinite(i.endMs) && i.endMs > i.startMs)
    .sort((a, b) => a.startMs - b.startMs);

  if (valid.length === 0) return [];

  const merged: Array<{ startMs: number; endMs: number }> = [{ ...valid[0] }];
  for (let i = 1; i < valid.length; i++) {
    const current = valid[i];
    const last = merged[merged.length - 1];
    if (current.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, current.endMs);
    } else {
      merged.push({ ...current });
    }
  }
  return merged;
}

export function sumMergedIntervals(intervals: Array<{ startMs: number; endMs: number }>): number {
  return mergeIntervals(intervals).reduce((acc, item) => acc + (item.endMs - item.startMs), 0);
}

export function deduplicateAndSortEvents(rawEvents: WorkflowEvent[]): {
  sortedEvents: WorkflowEvent[];
  duplicateCount: number;
  outOfOrderCount: number;
} {
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const unique: WorkflowEvent[] = [];
  let duplicateCount = 0;

  for (const ev of rawEvents) {
    const sig = `${ev.task_id}::${ev.event_type}::${ev.source_timestamp}`;
    if (seenIds.has(ev.event_id) || seenSignatures.has(sig)) {
      duplicateCount++;
      continue;
    }
    seenIds.add(ev.event_id);
    seenSignatures.add(sig);
    unique.push(ev);
  }

  let outOfOrderCount = 0;
  for (let i = 1; i < unique.length; i++) {
    const prevT = Date.parse(unique[i - 1].source_timestamp || unique[i - 1].received_timestamp);
    const currT = Date.parse(unique[i].source_timestamp || unique[i].received_timestamp);
    if (currT < prevT) {
      outOfOrderCount++;
    }
  }

  const sortedEvents = [...unique].sort((a, b) => {
    const tA = Date.parse(a.source_timestamp || a.received_timestamp);
    const tB = Date.parse(b.source_timestamp || b.received_timestamp);
    if (tA !== tB) return tA - tB;
    return Date.parse(a.received_timestamp) - Date.parse(b.received_timestamp);
  });

  return { sortedEvents, duplicateCount, outOfOrderCount };
}

export function calculateTaskMetrics(
  task: TaskRun,
  rawEvents: WorkflowEvent[],
  humanActivities: HumanActivityInterval[],
  nowMs: number = Date.now()
): CalculatedTaskMetrics {
  const taskEvents = rawEvents.filter((e) => e.task_id === task.id);
  const taskHuman = humanActivities.filter((h) => h.task_id === task.id);
  const { sortedEvents, duplicateCount, outOfOrderCount } = deduplicateAndSortEvents(taskEvents);

  if (sortedEvents.length === 0 && taskHuman.length === 0) {
    return {
      taskId: task.id,
      workflowId: task.workflowId,
      aiExecutionMs: 0,
      humanActiveMs: 0,
      waitingMs: 0,
      reworkMs: 0,
      totalElapsedMs: 0,
      unclassifiedMs: 0,
      reworkCycles: 0,
      duplicateEventsIgnored: duplicateCount,
      outOfOrderEventsDetected: outOfOrderCount,
      hasMissingBoundaries: true,
      isOngoing: task.status === 'recording' || task.status === 'waiting',
      isFailed: task.status === 'failed',
      dataCompleteness: 'unavailable',
      intervals: [],
      sortedEvents: [],
    };
  }

  const intervals: TimeInterval[] = [];
  const aiRanges: Array<{ startMs: number; endMs: number }> = [];
  const humanRanges: Array<{ startMs: number; endMs: number }> = [];
  const waitingRanges: Array<{ startMs: number; endMs: number }> = [];
  const reworkRanges: Array<{ startMs: number; endMs: number }> = [];

  let openAiStart: number | null = null;
  let openReexecStart: number | null = null;
  let openWaitStart: number | null = null;
  let openReviewStart: number | null = null;
  let openCorrectionStart: number | null = null;
  let reworkCycles = 0;
  let hasTaskStart = false;
  let hasTaskComplete = false;
  let isFailed = task.status === 'failed';
  let hasMissingBoundaries = false;

  const parsedTimes: number[] = [];

  for (const ev of sortedEvents) {
    const t = Date.parse(ev.source_timestamp || ev.received_timestamp);
    if (!Number.isFinite(t)) continue;
    parsedTimes.push(t);

    switch (ev.event_type) {
      case 'task_started':
        hasTaskStart = true;
        break;
      case 'execution_started':
        if (openAiStart !== null) hasMissingBoundaries = true;
        openAiStart = t;
        if (openWaitStart !== null && t > openWaitStart) {
          waitingRanges.push({ startMs: openWaitStart, endMs: t });
          intervals.push({ startMs: openWaitStart, endMs: t, category: 'waiting', label: 'Queue / Pending' });
          openWaitStart = null;
        }
        break;
      case 'execution_completed':
        if (openAiStart !== null && t >= openAiStart) {
          aiRanges.push({ startMs: openAiStart, endMs: t });
          intervals.push({ startMs: openAiStart, endMs: t, category: 'ai_execution', label: 'AI Execution' });
          openAiStart = null;
        } else {
          hasMissingBoundaries = true;
        }
        openWaitStart = t;
        break;
      case 'execution_failed':
        isFailed = true;
        if (openAiStart !== null && t >= openAiStart) {
          aiRanges.push({ startMs: openAiStart, endMs: t });
          intervals.push({ startMs: openAiStart, endMs: t, category: 'ai_execution', label: 'AI Execution (Failed)' });
          openAiStart = null;
        } else {
          hasMissingBoundaries = true;
        }
        break;
      case 'waiting_started':
        if (openWaitStart === null) openWaitStart = t;
        break;
      case 'waiting_ended':
        if (openWaitStart !== null && t > openWaitStart) {
          waitingRanges.push({ startMs: openWaitStart, endMs: t });
          intervals.push({ startMs: openWaitStart, endMs: t, category: 'waiting', label: 'Waiting for Handoff' });
        }
        openWaitStart = null;
        break;
      case 'review_started':
        if (openWaitStart !== null && t > openWaitStart) {
          waitingRanges.push({ startMs: openWaitStart, endMs: t });
          intervals.push({ startMs: openWaitStart, endMs: t, category: 'waiting', label: 'Waiting for Human Review' });
          openWaitStart = null;
        }
        openReviewStart = t;
        break;
      case 'review_completed':
        if (openReviewStart !== null && t >= openReviewStart) {
          // Only add from event if no overlapping explicit HumanActivityInterval covers it
          const coveredByExplicit = taskHuman.some((h) => {
            const hs = Date.parse(h.start_timestamp);
            const he = h.end_timestamp ? Date.parse(h.end_timestamp) : nowMs;
            return h.activity_type === 'review' && Math.abs(hs - openReviewStart!) < 5000 && Math.abs(he - t) < 5000;
          });
          if (!coveredByExplicit) {
            humanRanges.push({ startMs: openReviewStart, endMs: t });
            intervals.push({ startMs: openReviewStart, endMs: t, category: 'human_active', label: 'Human Review' });
          }
          openReviewStart = null;
        } else {
          hasMissingBoundaries = true;
        }
        break;
      case 'correction_started':
        if (openWaitStart !== null && t > openWaitStart) {
          waitingRanges.push({ startMs: openWaitStart, endMs: t });
          intervals.push({ startMs: openWaitStart, endMs: t, category: 'waiting', label: 'Pending Correction' });
          openWaitStart = null;
        }
        reworkCycles++;
        openCorrectionStart = t;
        break;
      case 'correction_completed':
        if (openCorrectionStart !== null && t >= openCorrectionStart) {
          reworkRanges.push({ startMs: openCorrectionStart, endMs: t });
          intervals.push({ startMs: openCorrectionStart, endMs: t, category: 'rework', label: 'Human Corrections' });
          const coveredByExplicit = taskHuman.some((h) => {
            const hs = Date.parse(h.start_timestamp);
            const he = h.end_timestamp ? Date.parse(h.end_timestamp) : nowMs;
            return h.activity_type === 'correction' && Math.abs(hs - openCorrectionStart!) < 5000 && Math.abs(he - t) < 5000;
          });
          if (!coveredByExplicit) {
            humanRanges.push({ startMs: openCorrectionStart, endMs: t });
          }
          openCorrectionStart = null;
        } else {
          hasMissingBoundaries = true;
        }
        openWaitStart = t;
        break;
      case 'reexecution_started':
        if (openWaitStart !== null && t > openWaitStart) {
          waitingRanges.push({ startMs: openWaitStart, endMs: t });
          intervals.push({ startMs: openWaitStart, endMs: t, category: 'waiting', label: 'Queued Re-execution' });
          openWaitStart = null;
        }
        if (reworkCycles === 0) reworkCycles = 1;
        openReexecStart = t;
        break;
      case 'reexecution_completed':
        if (openReexecStart !== null && t >= openReexecStart) {
          aiRanges.push({ startMs: openReexecStart, endMs: t });
          reworkRanges.push({ startMs: openReexecStart, endMs: t });
          intervals.push({ startMs: openReexecStart, endMs: t, category: 'rework', label: 'AI Re-execution' });
          openReexecStart = null;
        } else {
          hasMissingBoundaries = true;
        }
        openWaitStart = t;
        break;
      case 'approval_recorded':
        if (openWaitStart !== null && t > openWaitStart) {
          waitingRanges.push({ startMs: openWaitStart, endMs: t });
          intervals.push({ startMs: openWaitStart, endMs: t, category: 'waiting', label: 'Waiting for Approval' });
          openWaitStart = null;
        }
        break;
      case 'task_completed':
        hasTaskComplete = true;
        openWaitStart = null;
        break;
    }
  }

  for (const h of taskHuman) {
    const startMs = Date.parse(h.start_timestamp);
    const endMs = h.end_timestamp ? Date.parse(h.end_timestamp) : (task.status === 'recording' ? nowMs : NaN);
    if (Number.isFinite(startMs)) parsedTimes.push(startMs);
    if (Number.isFinite(endMs)) parsedTimes.push(endMs);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      humanRanges.push({ startMs, endMs });
      const label =
        h.activity_type === 'review'
          ? 'Human Review'
          : h.activity_type === 'correction'
          ? 'Human Correction'
          : h.activity_type === 'approval'
          ? 'Final Approval'
          : 'Human Effort';
      intervals.push({ startMs, endMs, category: 'human_active', label });
      if (h.activity_type === 'correction') {
        reworkRanges.push({ startMs, endMs });
      }
    }
  }

  // Handle open intervals only if task is actively recording
  const isOngoing = !hasTaskComplete && !isFailed && (task.status === 'recording' || task.status === 'waiting' || task.status === 'paused');
  if (!hasTaskStart || !hasTaskComplete || openAiStart !== null || openReexecStart !== null || openReviewStart !== null || openCorrectionStart !== null) {
    hasMissingBoundaries = !isOngoing;
  }

  if (isOngoing && task.status === 'recording') {
    if (openAiStart !== null && nowMs > openAiStart) {
      aiRanges.push({ startMs: openAiStart, endMs: nowMs });
      intervals.push({ startMs: openAiStart, endMs: nowMs, category: 'ai_execution', label: 'AI Execution (Active)' });
    }
    if (openReexecStart !== null && nowMs > openReexecStart) {
      aiRanges.push({ startMs: openReexecStart, endMs: nowMs });
      reworkRanges.push({ startMs: openReexecStart, endMs: nowMs });
      intervals.push({ startMs: openReexecStart, endMs: nowMs, category: 'rework', label: 'AI Re-execution (Active)' });
    }
    if (openReviewStart !== null && nowMs > openReviewStart) {
      humanRanges.push({ startMs: openReviewStart, endMs: nowMs });
      intervals.push({ startMs: openReviewStart, endMs: nowMs, category: 'human_active', label: 'Human Review (Active)' });
    }
    if (openCorrectionStart !== null && nowMs > openCorrectionStart) {
      humanRanges.push({ startMs: openCorrectionStart, endMs: nowMs });
      reworkRanges.push({ startMs: openCorrectionStart, endMs: nowMs });
      intervals.push({ startMs: openCorrectionStart, endMs: nowMs, category: 'rework', label: 'Human Correction (Active)' });
    }
  }

  const aiExecutionMs = sumMergedIntervals(aiRanges);
  const humanActiveMs = sumMergedIntervals(humanRanges);
  const waitingMs = sumMergedIntervals(waitingRanges);
  const reworkMs = sumMergedIntervals(reworkRanges);

  const minMs = parsedTimes.length > 0 ? Math.min(...parsedTimes) : Date.parse(task.startedAt);
  const maxMs = isOngoing
    ? Math.max(nowMs, ...(parsedTimes.length > 0 ? parsedTimes : [minMs]))
    : parsedTimes.length > 0
    ? Math.max(...parsedTimes)
    : minMs;

  const totalElapsedMs = Math.max(0, maxMs - minMs);
  const allClassifiedUnionMs = sumMergedIntervals([...aiRanges, ...humanRanges, ...waitingRanges, ...reworkRanges]);
  const unclassifiedMs = Math.max(0, totalElapsedMs - allClassifiedUnionMs);

  const dataCompleteness: 'complete' | 'partial' | 'unavailable' =
    sortedEvents.length === 0
      ? 'unavailable'
      : hasTaskStart && hasTaskComplete && !hasMissingBoundaries
      ? 'complete'
      : 'partial';

  return {
    taskId: task.id,
    workflowId: task.workflowId,
    aiExecutionMs,
    humanActiveMs,
    waitingMs,
    reworkMs,
    totalElapsedMs,
    unclassifiedMs,
    reworkCycles,
    duplicateEventsIgnored: duplicateCount,
    outOfOrderEventsDetected: outOfOrderCount,
    hasMissingBoundaries,
    isOngoing,
    isFailed,
    dataCompleteness,
    startTimestamp: Number.isFinite(minMs) ? new Date(minMs).toISOString() : undefined,
    endTimestamp: Number.isFinite(maxMs) ? new Date(maxMs).toISOString() : undefined,
    intervals: intervals.sort((a, b) => a.startMs - b.startMs),
    sortedEvents,
  };
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

export function formatShortTime(iso?: string): string {
  if (!iso) return 'Unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unavailable';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function generateEvidenceInsights(params: {
  projects: Project[];
  workflows: Workflow[];
  tasks: TaskRun[];
  events: WorkflowEvent[];
  humanActivities: HumanActivityInterval[];
}): BusinessInsight[] {
  const { projects, workflows, tasks, events, humanActivities } = params;
  const insights: BusinessInsight[] = [];

  if (tasks.length === 0 || events.length === 0) {
    return insights;
  }

  const metricsByTask = tasks.map((t) => ({
    task: t,
    metrics: calculateTaskMetrics(t, events, humanActivities),
  }));

  const validRuns = metricsByTask.filter((m) => m.metrics.totalElapsedMs > 0);
  if (validRuns.length === 0) return insights;

  const totalAiMs = validRuns.reduce((s, r) => s + r.metrics.aiExecutionMs, 0);
  const totalHumanMs = validRuns.reduce((s, r) => s + r.metrics.humanActiveMs, 0);
  const totalWaitMs = validRuns.reduce((s, r) => s + r.metrics.waitingMs, 0);
  const totalReworkMs = validRuns.reduce((s, r) => s + r.metrics.reworkMs, 0);
  const totalElapsedMs = validRuns.reduce((s, r) => s + r.metrics.totalElapsedMs, 0);
  const totalReworkCycles = validRuns.reduce((s, r) => s + r.metrics.reworkCycles, 0);

  const primaryWorkflow = workflows[0];

  // 1. Keep or retire AI workflow
  if (totalAiMs > 0 && totalHumanMs > 0) {
    const humanToAiRatio = totalHumanMs / totalAiMs;
    if (totalHumanMs > totalAiMs) {
      insights.push({
        id: 'insight_keep_workflow',
        decisionArea: 'keep_workflow',
        decisionTitle: 'Whether to keep using an AI workflow',
        workflowId: primaryWorkflow?.id,
        severity: 'attention',
        observed: `Human review and correction consumed ${formatDuration(totalHumanMs)}, which is ${humanToAiRatio.toFixed(1)}× longer than AI execution (${formatDuration(totalAiMs)}).`,
        supportingMeasurements: [
          `Measured AI execution: ${formatDuration(totalAiMs)} across ${validRuns.length} run${validRuns.length > 1 ? 's' : ''}`,
          `Recorded human active effort: ${formatDuration(totalHumanMs)}`,
          `Total elapsed workflow time: ${formatDuration(totalElapsedMs)}`,
        ],
        whyItMatters:
          'Fast AI generation creates the impression of speed, but most operational cost is still coming from human oversight and revision.',
        possibleNextStep:
          'Compare whether starting from a cleaner structured brief or template reduces the human review burden on the next run.',
        hasSufficientData: true,
      });
    } else {
      insights.push({
        id: 'insight_keep_workflow',
        decisionArea: 'keep_workflow',
        decisionTitle: 'Whether to keep using an AI workflow',
        workflowId: primaryWorkflow?.id,
        severity: 'informative',
        observed: `AI execution (${formatDuration(totalAiMs)}) is operating with lighter human oversight (${formatDuration(totalHumanMs)}).`,
        supportingMeasurements: [
          `Measured AI execution: ${formatDuration(totalAiMs)}`,
          `Recorded human active effort: ${formatDuration(totalHumanMs)}`,
        ],
        whyItMatters:
          'Human review time remains lower than or proportional to generation effort, suggesting the workflow is not creating excessive supervision overhead.',
        possibleNextStep:
          'Continue observing across at least 3–5 runs to confirm consistency before scaling volume.',
        hasSufficientData: true,
      });
    }
  }

  // 2. Replace or modify workflow (Rework & waiting bottlenecks)
  if (totalReworkCycles > 0 || totalWaitMs > totalAiMs) {
    const reworkShare = totalElapsedMs > 0 ? Math.round((totalReworkMs / totalElapsedMs) * 100) : 0;
    const waitShare = totalElapsedMs > 0 ? Math.round((totalWaitMs / totalElapsedMs) * 100) : 0;
    insights.push({
      id: 'insight_modify_workflow',
      decisionArea: 'modify_workflow',
      decisionTitle: 'Whether to replace or modify a workflow',
      workflowId: primaryWorkflow?.id,
      severity: totalReworkCycles >= 2 || waitShare >= 25 ? 'attention' : 'neutral',
      observed:
        totalReworkCycles > 0
          ? `Correction and re-execution cycles accounted for ${formatDuration(totalReworkMs)} (${reworkShare}% of elapsed time), while handoff waiting added ${formatDuration(totalWaitMs)} (${waitShare}%).`
          : `Pending handoff gaps accounted for ${formatDuration(totalWaitMs)} (${waitShare}% of elapsed time).`,
      supportingMeasurements: [
        `Recorded correction cycles: ${totalReworkCycles}`,
        `Measured rework duration: ${formatDuration(totalReworkMs)}`,
        `Measured waiting between events: ${formatDuration(totalWaitMs)}`,
      ],
      whyItMatters:
        'Repeated correction loops and idle handoffs between AI completion and human pickup often explain why fast AI tasks still miss delivery windows.',
      possibleNextStep:
        'Review the specific prompt instructions or approval handoff step where corrections were triggered and test a revised workflow prompt.',
      hasSufficientData: true,
    });
  }

  // 3. Assign a person to a task
  if (totalHumanMs > 0) {
    const avgHumanMs = totalHumanMs / validRuns.length;
    insights.push({
      id: 'insight_assign_person',
      decisionArea: 'assign_person',
      decisionTitle: 'Whether to assign a person to a task',
      workflowId: primaryWorkflow?.id,
      severity: 'informative',
      observed: `Each tracked run currently requires an average of ${formatDuration(avgHumanMs)} of active human involvement across review and approval.`,
      supportingMeasurements: [
        `Average human active effort per run: ${formatDuration(avgHumanMs)}`,
        `Tracked task runs: ${validRuns.length}`,
      ],
      whyItMatters:
        'Even AI-assisted deliverables require dedicated human review slots on a team member’s calendar so tasks do not stall in pending queues.',
      possibleNextStep:
        'Allocate a scheduled review window matching the measured human effort rather than treating the workflow as hands-free.',
      hasSufficientData: true,
    });
  }

  // 4. Automate another part of the business
  if (totalHumanMs > 0 && totalWaitMs > 0) {
    insights.push({
      id: 'insight_automate_next',
      decisionArea: 'automate_next',
      decisionTitle: 'Whether to automate another part of the business',
      severity: 'neutral',
      observed: `Human review and waiting together represent ${Math.round(((totalHumanMs + totalWaitMs) / Math.max(1, totalElapsedMs)) * 100)}% of total measured elapsed time.`,
      supportingMeasurements: [
        `Combined human active + waiting time: ${formatDuration(totalHumanMs + totalWaitMs)}`,
        `Total elapsed time across workflows: ${formatDuration(totalElapsedMs)}`,
      ],
      whyItMatters:
        'Automating only content generation leaves the surrounding coordination, QA formatting, and approval routing manual.',
      possibleNextStep:
        'Look at repetitive pre-checks (brand guidelines, formatting, routing alerts) before expanding AI automation into new departments.',
      hasSufficientData: true,
    });
  }

  // 5. Client project profitability (evaluate every project with tracked runs, or fallback to first project)
  const projectsToEvaluate = projects.filter((proj) => {
    const projWfIds = new Set(workflows.filter((w) => w.projectId === proj.id).map((w) => w.id));
    return validRuns.some((r) => projWfIds.has(r.task.workflowId));
  });
  const targetProjects = projectsToEvaluate.length > 0 ? projectsToEvaluate : projects.slice(0, 1);

  for (const proj of targetProjects) {
    const projectWorkflowIds = new Set(workflows.filter((w) => w.projectId === proj.id).map((w) => w.id));
    const projectRuns = validRuns.filter((r) => projectWorkflowIds.has(r.task.workflowId));
    const projectHumanMs = projectRuns.reduce((s, r) => s + r.metrics.humanActiveMs, 0);
    const projectElapsedMs = projectRuns.reduce((s, r) => s + r.metrics.totalElapsedMs, 0);

    if (
      proj.estimatedRevenue !== undefined &&
      proj.hourlyLabourRate !== undefined &&
      proj.estimatedRevenue > 0 &&
      proj.hourlyLabourRate > 0
    ) {
      const humanHours = projectHumanMs / 3600000;
      const estimatedLabourCost = humanHours * proj.hourlyLabourRate;
      const aiCost = proj.monthlyAiSubscriptionCost ?? 0;
      const netBeforeOverhead = proj.estimatedRevenue - estimatedLabourCost - aiCost;

      insights.push({
        id: `insight_project_profitability_${proj.id}`,
        decisionArea: 'project_profitability',
        decisionTitle: `Whether ${proj.name} is profitable`,
        projectId: proj.id,
        severity: netBeforeOverhead < 0 ? 'attention' : 'informative',
        observed: `For ${proj.name} (${proj.clientName}), measured human effort of ${formatDuration(projectHumanMs)} equals $${estimatedLabourCost.toFixed(2)} in direct labour against $${proj.estimatedRevenue.toFixed(2)} project revenue (illustrative rate: $${proj.hourlyLabourRate}/hr).`,
        supportingMeasurements: [
          `Project elapsed delivery time: ${formatDuration(projectElapsedMs)} across ${projectRuns.length} run${projectRuns.length === 1 ? '' : 's'}`,
          `Measured human active time: ${formatDuration(projectHumanMs)} (${humanHours.toFixed(2)} hrs)`,
          `Direct labour cost from recorded effort: $${estimatedLabourCost.toFixed(2)}`,
          `User-supplied AI subscription/usage cost: $${aiCost.toFixed(2)}`,
        ],
        whyItMatters:
          'Time measurements alone cannot determine profitability; pairing recorded human hours with actual billing rates reveals whether revisions are eroding margin.',
        possibleNextStep:
          'Track additional campaign runs on this project or update the project labour rate and revenue inputs to verify full delivery margin.',
        hasSufficientData: true,
      });
    } else {
      insights.push({
        id: `insight_project_profitability_${proj.id}`,
        decisionArea: 'project_profitability',
        decisionTitle: `Whether ${proj.name} is profitable`,
        projectId: proj.id,
        severity: 'neutral',
        observed: `${proj.name} (${proj.clientName}) has accumulated ${formatDuration(projectElapsedMs)} of measured elapsed delivery time, but financial inputs are incomplete.`,
        supportingMeasurements: [
          `Measured human effort: ${formatDuration(projectHumanMs)}`,
          `Project revenue & labour rate: Not yet supplied`,
        ],
        whyItMatters:
          'Time Shadow does not invent financial conclusions from time data alone.',
        possibleNextStep:
          'Supply client revenue and internal hourly labour rate in the Project Economics panel below to calculate delivery cost against revenue.',
        hasSufficientData: false,
      });
    }
  }

  // 6. AI subscription & usage costs justified
  const totalMonthlyAiCost = projects.reduce((sum, p) => sum + (p.monthlyAiSubscriptionCost ?? 0), 0);
  if (totalMonthlyAiCost > 0) {
    const costPerRun = totalMonthlyAiCost / Math.max(1, validRuns.length);
    insights.push({
      id: 'insight_subscription_value',
      decisionArea: 'subscription_value',
      decisionTitle: 'Whether an AI subscription and its usage costs are justified',
      severity: 'informative',
      observed: `At $${totalMonthlyAiCost.toFixed(2)}/month across ${validRuns.length} tracked run${validRuns.length > 1 ? 's' : ''}, recorded AI usage averages $${costPerRun.toFixed(2)} per tracked run.`,
      supportingMeasurements: [
        `Monthly AI subscription entered: $${totalMonthlyAiCost.toFixed(2)}`,
        `Measured AI execution across tracked runs: ${formatDuration(totalAiMs)}`,
        `Associated human oversight required: ${formatDuration(totalHumanMs)}`,
      ],
      whyItMatters:
        'Evaluating subscription spend alongside measured rework and human review ensures tools are judged on net operational contribution, not sticker price.',
      possibleNextStep:
        'Continue logging workflow runs over the billing month to see cost per completed deliverable stabilize.',
      hasSufficientData: true,
    });
  } else {
    insights.push({
      id: 'insight_subscription_value',
      decisionArea: 'subscription_value',
      decisionTitle: 'Whether an AI subscription and its usage costs are justified',
      severity: 'neutral',
      observed: `${validRuns.length} AI-assisted run${validRuns.length > 1 ? 's' : ''} measured (${formatDuration(totalAiMs)} execution), with no monthly subscription cost supplied yet.`,
      supportingMeasurements: [
        `Measured AI execution time: ${formatDuration(totalAiMs)}`,
        `Monthly AI subscription spend: Not supplied`,
      ],
      whyItMatters:
        'Knowing whether an AI tool is worth its subscription requires comparing recurring spend against both execution volume and human review overhead.',
      possibleNextStep:
        'Add your monthly AI tool spend in the Project Economics panel to inspect cost per tracked workflow run.',
      hasSufficientData: false,
    });
  }

  return insights;
}
