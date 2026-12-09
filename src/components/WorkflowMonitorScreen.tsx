import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Square, RotateCcw, SkipForward, CheckCircle2, Clock, Send } from 'lucide-react';
import {
  formatDuration,
  formatShortTime,
  type CalculatedTaskMetrics,
  type HumanActivityInterval,
  type Project,
  type TaskRun,
  type Workflow,
  type WorkflowEventType,
} from '../shared/timeEngine';
import { soundEngine } from '../utils/sound';
import { apiFetch } from '../utils/apiClient';

interface WorkflowMonitorScreenProps {
  workflows: Workflow[];
  projects: Project[];
  tasks: TaskRun[];
  humanActivities: HumanActivityInterval[];
  taskMetrics: Record<string, CalculatedTaskMetrics>;
  selectedWorkflowId: string | null;
  onSelectWorkflow: (id: string) => void;
  onSnapshotUpdate: (snapshot: unknown) => void;
  onOpenAnalysis: (taskId?: string) => void;
}

interface SimStep {
  event_type: WorkflowEventType;
  label: string;
  source: string;
  offsetSec: number; // Illustrative realistic spacing so runs reveal realistic operational ratios
}

const DEMO_10_STEP_SEQUENCE: SimStep[] = [
  { event_type: 'task_started', label: 'Task started — Campaign brief queued', source: 'demo_simulator', offsetSec: 0 },
  { event_type: 'execution_started', label: 'AI execution started — Generating social campaign concepts', source: 'demo_simulator', offsetSec: 4 },
  { event_type: 'execution_completed', label: 'Content generated — First AI draft ready', source: 'demo_simulator', offsetSec: 34 },
  { event_type: 'review_started', label: 'Human review started — Checking tone & Meridian Retail guidelines', source: 'human_activity_tracker', offsetSec: 124 },
  { event_type: 'review_completed', label: 'Initial review finished — Tone corrections identified', source: 'human_activity_tracker', offsetSec: 314 },
  { event_type: 'correction_started', label: 'Corrections started — Recording copy & offer adjustments', source: 'human_activity_tracker', offsetSec: 314 },
  { event_type: 'correction_completed', label: 'Corrections recorded — Revised prompt submitted', source: 'human_activity_tracker', offsetSec: 428 },
  { event_type: 'reexecution_started', label: 'AI re-execution started — Generating revised campaign posts', source: 'demo_simulator', offsetSec: 452 },
  { event_type: 'reexecution_completed', label: 'Revised version generated', source: 'demo_simulator', offsetSec: 472 },
  { event_type: 'review_started', label: 'Human review of revision started', source: 'human_activity_tracker', offsetSec: 552 },
  { event_type: 'review_completed', label: 'Revision review finished — Verified for brand sign-off', source: 'human_activity_tracker', offsetSec: 842 },
  { event_type: 'approval_recorded', label: 'Final approval recorded', source: 'human_activity_tracker', offsetSec: 912 },
  { event_type: 'task_completed', label: 'Task completed — Campaign ready for publishing', source: 'demo_simulator', offsetSec: 916 },
];

export const WorkflowMonitorScreen: React.FC<WorkflowMonitorScreenProps> = ({
  workflows,
  projects,
  tasks,
  humanActivities,
  taskMetrics,
  selectedWorkflowId,
  onSelectWorkflow,
  onSnapshotUpdate,
  onOpenAnalysis,
}) => {
  const activeWorkflow = workflows.find((w) => w.id === selectedWorkflowId) ?? workflows[0];
  const workflowTasks = tasks.filter((t) => t.workflowId === activeWorkflow?.id);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(workflowTasks[0]?.id ?? null);

  useEffect(() => {
    if (activeWorkflow) {
      const wfTasks = tasks.filter((t) => t.workflowId === activeWorkflow.id);
      if (!wfTasks.some((t) => t.id === selectedTaskId)) {
        setSelectedTaskId(wfTasks[0]?.id ?? null);
      }
    }
  }, [activeWorkflow?.id, tasks, selectedTaskId]);

  const activeTask = workflowTasks.find((t) => t.id === selectedTaskId) ?? workflowTasks[0];
  const metrics = activeTask ? taskMetrics[activeTask.id] : undefined;

  // Interactive simulation runner state
  const [simRunning, setSimRunning] = useState(false);
  const [simPaused, setSimPaused] = useState(false);
  const [simIndex, setSimIndex] = useState(0);
  const [simTaskId, setSimTaskId] = useState<string | null>(null);
  const [simBaseTimeMs, setSimBaseTimeMs] = useState<number>(Date.now());
  const simPausedRef = useRef(false);
  simPausedRef.current = simPaused;
  const simCancelledRef = useRef(false);

  useEffect(() => {
    return () => {
      simCancelledRef.current = true;
    };
  }, []);

  // Live stopwatch for open manual human activity
  const openHuman = activeTask
    ? humanActivities.find((h) => h.task_id === activeTask.id && !h.end_timestamp)
    : undefined;
  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    if (!openHuman) return;
    const id = setInterval(() => setNowTick(Date.now()), 500);
    return () => clearInterval(id);
  }, [openHuman?.activity_id]);

  // Custom event sender state
  const [customEventType, setCustomEventType] = useState<WorkflowEventType>('execution_started');
  const [customEventLabel, setCustomEventLabel] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const emitEvent = async (payload: {
    task_id: string;
    workflow_id: string;
    source: string;
    event_type: WorkflowEventType;
    source_timestamp: string;
    label: string;
  }) => {
    const res = await apiFetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.snapshot) {
      onSnapshotUpdate(data.snapshot);
      if (payload.event_type === 'task_started') soundEngine.workflowStart();
      else if (payload.event_type === 'task_completed') soundEngine.workflowComplete();
      else soundEngine.eventRecorded();
    }
    return data;
  };

  const startDemoSimulation = async (autoPlay: boolean) => {
    if (!activeWorkflow) return;
    setBusyAction(true);
    try {
      const runNumber = workflowTasks.length + 1;
      const taskRes = await apiFetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflowId: activeWorkflow.id,
          title: `${activeWorkflow.name} — Demo Run #${runNumber}`,
          isDemo: true,
        }),
      });
      const taskData = await taskRes.json();
      if (!taskRes.ok || !taskData.task) return;

      const newTaskId = taskData.task.id as string;
      const baseMs = Date.now();
      onSnapshotUpdate(taskData.snapshot);
      setSelectedTaskId(newTaskId);
      setSimTaskId(newTaskId);
      setSimBaseTimeMs(baseMs);
      setSimIndex(0);
      setSimPaused(false);
      simPausedRef.current = false;
      simCancelledRef.current = false;

      if (autoPlay) {
        setSimRunning(true);
        for (let i = 0; i < DEMO_10_STEP_SEQUENCE.length; i++) {
          if (simCancelledRef.current) break;
          while (simPausedRef.current && !simCancelledRef.current) {
            await new Promise((r) => setTimeout(r, 200));
          }
          if (simCancelledRef.current) break;
          const step = DEMO_10_STEP_SEQUENCE[i];
          const sourceIso = new Date(baseMs + step.offsetSec * 1000).toISOString();
          await emitEvent({
            task_id: newTaskId,
            workflow_id: activeWorkflow.id,
            source: step.source,
            event_type: step.event_type,
            source_timestamp: sourceIso,
            label: step.label,
          });
          if (simCancelledRef.current) break;
          setSimIndex(i + 1);
          if (i < DEMO_10_STEP_SEQUENCE.length - 1) {
            await new Promise((r) => setTimeout(r, 850));
          }
        }
        setSimRunning(false);
        setSimPaused(false);
      }
    } finally {
      setBusyAction(false);
    }
  };

  const stopDemoSimulation = async () => {
    simCancelledRef.current = true;
    simPausedRef.current = false;
    setSimRunning(false);
    setSimPaused(false);
    if (simTaskId) {
      await apiFetch(`/api/tasks/${simTaskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'paused' }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((snap) => {
          if (snap) onSnapshotUpdate(snap);
        })
        .catch(() => {});
    }
    soundEngine.statusNotice();
  };

  const stepDemoForward = async () => {
    if (!activeWorkflow || !simTaskId || simIndex >= DEMO_10_STEP_SEQUENCE.length) return;
    setBusyAction(true);
    try {
      const step = DEMO_10_STEP_SEQUENCE[simIndex];
      const sourceIso = new Date(simBaseTimeMs + step.offsetSec * 1000).toISOString();
      await emitEvent({
        task_id: simTaskId,
        workflow_id: activeWorkflow.id,
        source: step.source,
        event_type: step.event_type,
        source_timestamp: sourceIso,
        label: step.label,
      });
      setSimIndex((prev) => prev + 1);
    } finally {
      setBusyAction(false);
    }
  };

  const startNewLiveRun = async () => {
    if (!activeWorkflow) return;
    setBusyAction(true);
    try {
      const runNumber = workflowTasks.length + 1;
      const taskRes = await apiFetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflowId: activeWorkflow.id,
          title: `${activeWorkflow.name} — Live Run #${runNumber}`,
          isDemo: activeWorkflow.isDemo,
        }),
      });
      const taskData = await taskRes.json();
      if (taskRes.ok && taskData.task) {
        onSnapshotUpdate(taskData.snapshot);
        setSelectedTaskId(taskData.task.id);
        await emitEvent({
          task_id: taskData.task.id,
          workflow_id: activeWorkflow.id,
          source: activeWorkflow.sourceType,
          event_type: 'task_started',
          source_timestamp: new Date().toISOString(),
          label: 'Live task started',
        });
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleHumanControl = async (action: 'start' | 'finish', activityType: 'review' | 'correction') => {
    if (!activeTask) return;
    setBusyAction(true);
    try {
      const res = await apiFetch('/api/human-activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          task_id: activeTask.id,
          activity_id: openHuman?.activity_id,
          activity_type: activityType,
        }),
      });
      const data = await res.json();
      if (res.ok && data.snapshot) {
        onSnapshotUpdate(data.snapshot);
        soundEngine.eventRecorded();
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleApproveOrComplete = async (eventType: 'approval_recorded' | 'task_completed') => {
    if (!activeTask || !activeWorkflow) return;
    setBusyAction(true);
    try {
      await emitEvent({
        task_id: activeTask.id,
        workflow_id: activeWorkflow.id,
        source: 'human_activity_tracker',
        event_type: eventType,
        source_timestamp: new Date().toISOString(),
        label: eventType === 'approval_recorded' ? 'Final approval recorded' : 'Task completed',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSendCustomEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask || !activeWorkflow) return;
    setBusyAction(true);
    try {
      await emitEvent({
        task_id: activeTask.id,
        workflow_id: activeWorkflow.id,
        source: activeWorkflow.sourceType,
        event_type: customEventType,
        source_timestamp: new Date().toISOString(),
        label: customEventLabel.trim() || `Recorded ${customEventType.replace('_', ' ')}`,
      });
      setCustomEventLabel('');
    } finally {
      setBusyAction(false);
    }
  };

  if (!activeWorkflow) {
    return (
      <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-10 text-center">
        <h1 className="font-display text-2xl text-[var(--ts-ink-strong)] mb-2">No workflow selected</h1>
        <p className="text-sm text-[var(--ts-muted)]">Create a workflow first to monitor live events.</p>
      </div>
    );
  }

  const project = projects.find((p) => p.id === activeWorkflow.projectId);

  return (
    <div className="space-y-6">
      {/* Top Selector & Status Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[var(--ts-accent-text)]">
            {project ? `${project.name} · ${project.clientName}` : 'Workspace Workflow'} ·{' '}
            {activeWorkflow.isDemo ? 'Demo workflow · Simulated activity' : activeWorkflow.sourceLabel}
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <select
              aria-label="Select workflow"
              value={activeWorkflow.id}
              onChange={(e) => onSelectWorkflow(e.target.value)}
              className="font-display text-2xl sm:text-3xl bg-transparent text-[var(--ts-ink-strong)] border-b border-[var(--ts-border-strong)] pb-0.5 pr-4 focus:outline-none focus:border-[var(--ts-focus)]"
            >
              {workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ts-ink)]">
              {(activeWorkflow.status === 'recording' || simRunning) && (
                <span className="w-2 h-2 rounded-full bg-[var(--ts-accent-text)] animate-pulse" aria-hidden="true" />
              )}
              <span>
                Status: {simRunning ? 'Recording (Simulation)' : activeWorkflow.status.replace('_', ' ')}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {workflowTasks.length > 0 && (
            <select
              aria-label="Select task run"
              value={activeTask?.id ?? ''}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="px-3 py-2 rounded-md bg-[var(--ts-card)] border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] max-w-[260px]"
            >
              {workflowTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          )}
          {activeTask && (
            <button
              type="button"
              onClick={() => onOpenAnalysis(activeTask.id)}
              className="px-3.5 py-2 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] whitespace-nowrap cursor-pointer min-h-[40px]"
            >
              Inspect Time Analysis
            </button>
          )}
        </div>
      </div>

      {/* Live Metrics Strip for Selected Run */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          ['Total Elapsed', metrics ? formatDuration(metrics.totalElapsedMs) : '0s'],
          ['AI Execution', metrics ? formatDuration(metrics.aiExecutionMs) : '0s'],
          ['Human Effort', metrics ? formatDuration(metrics.humanActiveMs) : '0s'],
          ['Waiting', metrics ? formatDuration(metrics.waitingMs) : '0s'],
          ['Rework', metrics ? formatDuration(metrics.reworkMs) : '0s'],
        ].map(([label, val]) => (
          <div key={label} className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-3.5">
            <p className="text-[11px] text-[var(--ts-muted)]">{label}</p>
            <p className="font-mono text-lg font-medium tabular-nums text-[var(--ts-ink-strong)] mt-0.5">{val}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls Column */}
        <div className="lg:col-span-5 space-y-5">
          {/* Interactive Sample Workflow Simulator */}
          <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-5 space-y-4">
            <div>
              <p className="text-xs font-medium text-[var(--ts-accent-text)]">Interactive demonstration · 10-step scenario</p>
              <h2 className="font-display text-xl text-[var(--ts-ink-strong)] mt-0.5">Sample AI Workflow Simulator</h2>
              <p className="text-xs text-[var(--ts-muted)] mt-1 leading-relaxed">
                Starts a new run and emits sequential lifecycle events into the server collector without overwriting
                previous runs.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {!simRunning ? (
                <>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => startDemoSimulation(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-xs font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer min-h-[42px] disabled:opacity-60"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Run Sample Workflow</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => startDemoSimulation(false)}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] cursor-pointer min-h-[42px]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Step-by-step Run</span>
                  </button>
                </>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSimPaused(!simPaused)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] hover:bg-[var(--ts-accent-hover)] text-xs font-medium cursor-pointer min-h-[42px]"
                  >
                    {simPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    <span>{simPaused ? 'Resume Simulation' : 'Pause Simulation'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopDemoSimulation}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] cursor-pointer min-h-[42px]"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>Stop</span>
                  </button>
                </div>
              )}

              {simTaskId && !simRunning && simIndex < DEMO_10_STEP_SEQUENCE.length && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={stepDemoForward}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md bg-[var(--ts-secondary-btn-bg)] text-[var(--ts-secondary-btn-on)] hover:bg-[var(--ts-secondary-btn-hover)] text-xs font-medium cursor-pointer min-h-[42px]"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Emit Step {simIndex + 1}/{DEMO_10_STEP_SEQUENCE.length}</span>
                </button>
              )}
            </div>

            {simTaskId && (
              <div className="pt-2 border-t border-[var(--ts-border)] flex items-center justify-between text-xs text-[var(--ts-muted)]">
                <span>Simulation progress</span>
                <span className="font-mono tabular-nums text-[var(--ts-ink-strong)]">
                  {simIndex} / {DEMO_10_STEP_SEQUENCE.length} events
                </span>
              </div>
            )}
          </div>

          {/* Human Activity Controls */}
          <div className="bg-[var(--ts-panel)] border border-[var(--ts-border)] rounded-lg p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-[var(--ts-accent-text)]">Live timestamp recorder</p>
                <h2 className="font-display text-xl text-[var(--ts-ink-strong)] mt-0.5">Human Activity Controls</h2>
              </div>
              <button
                type="button"
                disabled={busyAction}
                onClick={startNewLiveRun}
                className="text-xs font-medium underline text-[var(--ts-accent-text)] hover:text-[var(--ts-ink-strong)] cursor-pointer shrink-0"
              >
                + New live run
              </button>
            </div>
            <p className="text-xs text-[var(--ts-muted)] leading-relaxed">
              Record real human review, correction, and approval timestamps separately from AI execution. Idle gaps are
              never automatically billed as active human effort.
            </p>

            {openHuman && (
              <div className="p-3 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-accent-border)] flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[var(--ts-ink-strong)]">
                  <Clock className="w-3.5 h-3.5 text-[var(--ts-accent-text)]" />
                  Active {openHuman.activity_type} session
                </span>
                <span className="font-mono font-semibold tabular-nums text-[var(--ts-accent-text)]">
                  {formatDuration(Math.max(1000, nowTick - Date.parse(openHuman.start_timestamp)))}
                </span>
              </div>
            )}

            {simRunning && (
              <p className="text-xs text-[var(--ts-ink)] bg-[var(--ts-inset)] border border-[var(--ts-border)] rounded px-3 py-2">
                Simulation running — pause or stop the simulation to record manual live timestamps.
              </p>
            )}

            {!simRunning && activeTask?.status === 'completed' && (
              <p className="text-xs text-[var(--ts-muted)] bg-[var(--ts-inset)] border border-[var(--ts-border)] rounded px-3 py-2">
                This run is completed. Click <strong className="text-[var(--ts-ink-strong)]">+ New live run</strong> above to track fresh human effort.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!activeTask || busyAction || simRunning || activeTask?.status === 'completed' || Boolean(openHuman)}
                onClick={() => handleHumanControl('start', 'review')}
                className="px-3 py-2.5 rounded-md bg-[var(--ts-card)] border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] disabled:opacity-40 cursor-pointer min-h-[42px]"
              >
                Start review
              </button>
              <button
                type="button"
                disabled={!activeTask || busyAction || simRunning || openHuman?.activity_type !== 'review'}
                onClick={() => handleHumanControl('finish', 'review')}
                className="px-3 py-2.5 rounded-md bg-[var(--ts-secondary-btn-bg)] text-[var(--ts-secondary-btn-on)] text-xs font-medium hover:bg-[var(--ts-secondary-btn-hover)] disabled:opacity-40 cursor-pointer min-h-[42px]"
              >
                Finish review
              </button>

              <button
                type="button"
                disabled={!activeTask || busyAction || simRunning || activeTask?.status === 'completed' || Boolean(openHuman)}
                onClick={() => handleHumanControl('start', 'correction')}
                className="px-3 py-2.5 rounded-md bg-[var(--ts-card)] border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] disabled:opacity-40 cursor-pointer min-h-[42px]"
              >
                Start correction
              </button>
              <button
                type="button"
                disabled={!activeTask || busyAction || simRunning || openHuman?.activity_type !== 'correction'}
                onClick={() => handleHumanControl('finish', 'correction')}
                className="px-3 py-2.5 rounded-md bg-[var(--ts-secondary-btn-bg)] text-[var(--ts-secondary-btn-on)] text-xs font-medium hover:bg-[var(--ts-secondary-btn-hover)] disabled:opacity-40 cursor-pointer min-h-[42px]"
              >
                Finish correction
              </button>

              <button
                type="button"
                disabled={!activeTask || busyAction || simRunning || activeTask?.status === 'completed' || Boolean(openHuman)}
                onClick={() => handleApproveOrComplete('approval_recorded')}
                className="px-3 py-2.5 rounded-md bg-[var(--ts-card)] border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] disabled:opacity-40 cursor-pointer min-h-[42px]"
              >
                Approve task
              </button>
              <button
                type="button"
                disabled={!activeTask || busyAction || simRunning || Boolean(openHuman) || activeTask?.status === 'completed'}
                onClick={() => handleApproveOrComplete('task_completed')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] hover:bg-[var(--ts-accent-hover)] text-xs font-medium disabled:opacity-40 cursor-pointer min-h-[42px]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Complete task</span>
              </button>
            </div>
          </div>

          {/* Manual Event Collector Trigger */}
          <form onSubmit={handleSendCustomEvent} className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-5 space-y-3">
            <h3 className="font-sans text-sm font-semibold text-[var(--ts-ink-strong)]">Emit single event to collector</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={customEventType}
                onChange={(e) => setCustomEventType(e.target.value as WorkflowEventType)}
                className="px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-xs text-[var(--ts-ink)]"
              >
                <option value="execution_started">execution_started</option>
                <option value="execution_completed">execution_completed</option>
                <option value="reexecution_started">reexecution_started</option>
                <option value="reexecution_completed">reexecution_completed</option>
                <option value="waiting_started">waiting_started</option>
                <option value="waiting_ended">waiting_ended</option>
                <option value="execution_failed">execution_failed</option>
              </select>
              <input
                type="text"
                value={customEventLabel}
                onChange={(e) => setCustomEventLabel(e.target.value)}
                placeholder="Optional note"
                className="px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-xs text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70"
              />
            </div>
            <button
              type="submit"
              disabled={!activeTask || busyAction || simRunning}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] cursor-pointer disabled:opacity-45"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Record timestamped event</span>
            </button>
          </form>
        </div>

        {/* Right Live Event Timeline */}
        <div className="lg:col-span-7 bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--ts-border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Observed event timeline</h2>
              <p className="text-xs text-[var(--ts-muted)]">
                Independent event timestamps collected by Time Shadow (never AI self-estimates).
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-[var(--ts-accent-text)]">
              {metrics?.sortedEvents.length ?? 0} event{metrics?.sortedEvents.length === 1 ? '' : 's'}
            </span>
          </div>

          {!activeTask || !metrics || metrics.sortedEvents.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--ts-muted)]">
              No events recorded for this run yet. Click <strong className="text-[var(--ts-ink-strong)]">Run Sample Workflow</strong> or record a live human
              activity step to observe events arrive here.
            </div>
          ) : (
            <div className="divide-y divide-[var(--ts-border)] max-h-[620px] overflow-y-auto">
              {metrics.sortedEvents.map((ev, idx) => {
                const prev = idx > 0 ? metrics.sortedEvents[idx - 1] : null;
                const deltaMs = prev
                  ? Math.max(0, Date.parse(ev.source_timestamp) - Date.parse(prev.source_timestamp))
                  : 0;
                const isAi = ev.event_type.includes('execution');
                const isHuman = ev.source === 'human_activity_tracker' || ev.event_type.includes('review') || ev.event_type.includes('correction') || ev.event_type.includes('approval');

                return (
                  <div key={ev.event_id} className="px-6 py-3.5 flex items-start justify-between gap-4 hover:bg-[var(--ts-hover)] transition-colors">
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${
                          isAi ? 'bg-[var(--ts-chart-ai)]' : isHuman ? 'bg-[var(--ts-chart-human)]' : 'bg-[var(--ts-chart-rework)]'
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-medium text-[var(--ts-ink-strong)]">
                          {ev.label || ev.event_type.replace(/_/g, ' ')}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--ts-muted)] mt-0.5">
                          {ev.event_type} · Source: {ev.source}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-medium tabular-nums text-[var(--ts-ink-strong)]">
                        Source {formatShortTime(ev.source_timestamp)}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-[var(--ts-muted)] mt-0.5">
                        Received {formatShortTime(ev.received_timestamp)} ·{' '}
                        {idx === 0 ? 'Run start' : `+${formatDuration(deltaMs)}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
