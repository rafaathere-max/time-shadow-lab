import React, { useState } from 'react';
import { Plus, Link2, ArrowRight, X, Check } from 'lucide-react';
import { apiFetch } from '../utils/apiClient';
import {
  formatDuration,
  type CalculatedTaskMetrics,
  type IntegrationSource,
  type Project,
  type TaskRun,
  type Workflow,
} from '../shared/timeEngine';

interface WorkflowsScreenProps {
  workspaceId: string;
  workflows: Workflow[];
  projects: Project[];
  tasks: TaskRun[];
  taskMetrics: Record<string, CalculatedTaskMetrics>;
  integrations: IntegrationSource[];
  onOpenMonitor: (workflowId: string) => void;
  onSnapshotUpdate: (snapshot: unknown) => void;
}

const STATUS_LABELS: Record<Workflow['status'], string> = {
  waiting: 'Waiting',
  recording: 'Recording',
  paused: 'Paused',
  completed: 'Completed',
  connection_unavailable: 'Connection unavailable',
};

export const WorkflowsScreen: React.FC<WorkflowsScreenProps> = ({
  workspaceId,
  workflows,
  projects,
  tasks,
  taskMetrics,
  integrations,
  onOpenMonitor,
  onSnapshotUpdate,
}) => {
  const [createOpen, setCreateOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);

  const [wfName, setWfName] = useState('');
  const [wfDesc, setWfDesc] = useState('');
  const [projectId, setProjectId] = useState(projects[0]?.id ?? 'new');
  const [newProjName, setNewProjName] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [sourceType, setSourceType] = useState<'demo_simulator' | 'webhook_collector'>('demo_simulator');
  const [saving, setSaving] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [testWfId, setTestWfId] = useState(workflows[0]?.id ?? '');
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wfName.trim()) return;
    setSaving(true);
    try {
      let targetProjectId = projectId;
      if (projectId === 'new') {
        const projRes = await apiFetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspaceId,
            name: newProjName.trim() || 'Client Deliverable',
            clientName: newClientName.trim() || 'Client',
          }),
        });
        const projData = await projRes.json();
        if (projRes.ok && projData.project) {
          targetProjectId = projData.project.id;
        }
      }

      const res = await apiFetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          projectId: targetProjectId,
          name: wfName.trim(),
          description: wfDesc.trim(),
          sourceType,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        onSnapshotUpdate(data.snapshot);
        setCreateOpen(false);
        setWfName('');
        setWfDesc('');
        setNewProjName('');
        setNewClientName('');
        if (data.workflow?.id) {
          onOpenMonitor(data.workflow.id);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const getWorkflowElapsed = (workflowId: string) => {
    return tasks
      .filter((t) => t.workflowId === workflowId)
      .reduce((sum, t) => sum + (taskMetrics[t.id]?.totalElapsedMs ?? 0), 0);
  };

  const resolvedTestWfId = workflows.some((w) => w.id === testWfId) ? testWfId : workflows[0]?.id || 'wf_001';
  const resolvedTestTask = tasks.find((t) => t.workflowId === resolvedTestWfId) ?? tasks[0];

  const samplePayloadObj = {
    task_id: resolvedTestTask?.id || 'task_001',
    workflow_id: resolvedTestWfId,
    source: 'webhook_collector',
    event_type: 'execution_completed',
    source_timestamp: new Date().toISOString(),
    label: 'External AI step finished',
  };
  const samplePayload = JSON.stringify(samplePayloadObj, null, 2);
  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const sampleCurl = `curl -X POST "${originUrl}/api/events" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(samplePayloadObj)}'`;

  const handleSendTestWebhook = async () => {
    if (!workflows.length) {
      setTestResult('Create a workflow first before sending a test event.');
      return;
    }
    setTestSending(true);
    setTestResult(null);
    try {
      let targetTaskId = resolvedTestTask?.id;
      if (!targetTaskId || resolvedTestTask?.workflowId !== resolvedTestWfId) {
        const taskRes = await apiFetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workflowId: resolvedTestWfId,
            title: 'Webhook Test Run',
            isDemo: false,
          }),
        });
        const taskData = await taskRes.json();
        if (taskRes.ok && taskData.task) {
          targetTaskId = taskData.task.id;
        }
      }
      if (!targetTaskId) throw new Error('Could not resolve target task run.');

      const res = await apiFetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task_id: targetTaskId,
          workflow_id: resolvedTestWfId,
          source: 'webhook_collector',
          event_type: 'execution_completed',
          source_timestamp: new Date().toISOString(),
          label: 'Test event received via Event Collector',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record event.');
      if (data.snapshot) onSnapshotUpdate(data.snapshot);
      setTestResult(`Event recorded at ${new Date(data.event.received_timestamp).toLocaleTimeString()}`);
    } catch (err) {
      setTestResult(err instanceof Error ? err.message : 'Test event failed.');
    } finally {
      setTestSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[var(--ts-ink-strong)]">Workflows</h1>
          <p className="text-sm text-[var(--ts-muted)] mt-1">
            Create, connect, and observe AI-assisted operational workflows.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setConnectOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[var(--ts-border-strong)] text-sm font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] transition-colors whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
            <span>Connect an agent</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setProjectId(projects[0]?.id ?? 'new');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] transition-colors whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create workflow</span>
          </button>
        </div>
      </div>

      {workflows.length === 0 ? (
        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-10 text-center max-w-xl mx-auto">
          <h2 className="font-display text-2xl text-[var(--ts-ink-strong)] mb-2">No workflows tracked yet</h2>
          <p className="text-sm text-[var(--ts-muted)] leading-relaxed mb-6">
            Start by creating a workflow for one of your recurring AI-assisted tasks. You can test it immediately
            with the interactive sample simulator or send real timestamps to the Event Collector.
          </p>
          <button
            type="button"
            onClick={() => {
              setProjectId(projects[0]?.id ?? 'new');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] hover:bg-[var(--ts-accent-hover)] text-sm font-medium cursor-pointer min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>Create your first workflow</span>
          </button>
        </div>
      ) : (
        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--ts-border)] bg-[var(--ts-panel)] text-xs font-medium text-[var(--ts-muted)]">
                  <th className="py-3.5 px-5">Workflow</th>
                  <th className="py-3.5 px-4">Project</th>
                  <th className="py-3.5 px-4">Source</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Last activity</th>
                  <th className="py-3.5 px-4 text-right">Measured time</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ts-border)] text-sm">
                {workflows.map((wf) => {
                  const proj = projects.find((p) => p.id === wf.projectId);
                  const elapsed = getWorkflowElapsed(wf.id);
                  const runsCount = tasks.filter((t) => t.workflowId === wf.id).length;
                  return (
                    <tr key={wf.id} className="hover:bg-[var(--ts-hover)] transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-semibold text-[var(--ts-ink-strong)]">{wf.name}</p>
                        <p className="text-xs text-[var(--ts-muted)] mt-0.5 line-clamp-1">{wf.description}</p>
                      </td>
                      <td className="py-4 px-4 text-xs text-[var(--ts-ink)]">
                        <span className="font-medium block">{proj?.name ?? 'General'}</span>
                        <span className="text-[var(--ts-muted)]">{proj?.clientName ?? 'Internal'}</span>
                      </td>
                      <td className="py-4 px-4 text-xs text-[var(--ts-muted)]">
                        {wf.sourceLabel}
                        {wf.isDemo ? ' · Demo' : ''}
                      </td>
                      <td className="py-4 px-4 text-xs text-[var(--ts-ink)]">
                        <span className="inline-flex items-center gap-1.5">
                          {wf.status === 'recording' && (
                            <span className="w-2 h-2 rounded-full bg-[var(--ts-accent-text)]" aria-hidden="true" />
                          )}
                          <span>{STATUS_LABELS[wf.status]}</span>
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs font-mono tabular-nums text-[var(--ts-muted)]">
                        {new Date(wf.lastActivityAt).toLocaleDateString()} · {runsCount} run{runsCount === 1 ? '' : 's'}
                      </td>
                      <td className="py-4 px-4 text-right font-mono font-medium tabular-nums text-[var(--ts-ink-strong)]">
                        {formatDuration(elapsed)}
                      </td>
                      <td className="py-4 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenMonitor(wf.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-secondary-btn-bg)] hover:text-[var(--ts-secondary-btn-on)] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <span>Open monitor</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Workflow Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[var(--ts-backdrop)] backdrop-blur-[2px]" onClick={() => setCreateOpen(false)} />
          <div className="relative z-10 w-full max-w-lg bg-[var(--ts-panel)] text-[var(--ts-ink)] border border-[var(--ts-border-strong)] rounded-lg p-6 sm:p-7 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl text-[var(--ts-ink-strong)]">Create workflow</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-md text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] hover:bg-[var(--ts-hover)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateWorkflow} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Workflow name</label>
                <input
                  type="text"
                  required
                  value={wfName}
                  onChange={(e) => setWfName(e.target.value)}
                  placeholder="e.g. Monthly SEO Content Briefs"
                  className="w-full px-3 py-2.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70 focus:outline-none focus:border-[var(--ts-focus)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Task description</label>
                <textarea
                  rows={2}
                  value={wfDesc}
                  onChange={(e) => setWfDesc(e.target.value)}
                  placeholder="Briefly describe what AI and humans do in this workflow."
                  className="w-full px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70 focus:outline-none focus:border-[var(--ts-focus)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Associated project</label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] focus:outline-none focus:border-[var(--ts-focus)]"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.clientName})
                    </option>
                  ))}
                  <option value="new">+ Create a new project</option>
                </select>
              </div>
              {projectId === 'new' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-md bg-[var(--ts-card)] border border-[var(--ts-border)]">
                  <div>
                    <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">New project name</label>
                    <input
                      type="text"
                      required
                      value={newProjName}
                      onChange={(e) => setNewProjName(e.target.value)}
                      placeholder="e.g. Spring Launch"
                      className="w-full px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Client name</label>
                    <input
                      type="text"
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="e.g. Meridian Retail"
                      className="w-full px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70"
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1.5">Tracking source</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSourceType('demo_simulator')}
                    className={`p-3 rounded-md border text-left text-xs cursor-pointer ${
                      sourceType === 'demo_simulator'
                        ? 'bg-[var(--ts-accent-soft)] border-[var(--ts-accent-border)] font-medium'
                        : 'bg-[var(--ts-inset)] border-[var(--ts-border)]'
                    }`}
                  >
                    <span className="block text-sm text-[var(--ts-ink-strong)]">Run a sample workflow</span>
                    <span className="text-[var(--ts-muted)] mt-0.5 block">Interactive demo simulator</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceType('webhook_collector')}
                    className={`p-3 rounded-md border text-left text-xs cursor-pointer ${
                      sourceType === 'webhook_collector'
                        ? 'bg-[var(--ts-accent-soft)] border-[var(--ts-accent-border)] font-medium'
                        : 'bg-[var(--ts-inset)] border-[var(--ts-border)]'
                    }`}
                  >
                    <span className="block text-sm text-[var(--ts-ink-strong)]">Event Collector API</span>
                    <span className="text-[var(--ts-muted)] mt-0.5 block">REST POST /api/events</span>
                  </button>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 text-sm text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer"
                >
                  {saving ? 'Creating...' : 'Create workflow'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Connect an Agent Modal */}
      {connectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[var(--ts-backdrop)] backdrop-blur-[2px]" onClick={() => setConnectOpen(false)} />
          <div className="relative z-10 w-full max-w-2xl bg-[var(--ts-panel)] text-[var(--ts-ink)] border border-[var(--ts-border-strong)] rounded-lg p-6 sm:p-7 shadow-2xl max-h-[88vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl text-[var(--ts-ink-strong)]">Connect an event source</h2>
                <p className="text-xs text-[var(--ts-muted)] mt-0.5">
                  Unsupported third-party integrations are never marked connected until implemented.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConnectOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-md text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] hover:bg-[var(--ts-hover)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {integrations.map((intg) => (
                <div key={intg.id} className="p-4 rounded-md bg-[var(--ts-card)] border border-[var(--ts-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--ts-ink-strong)]">{intg.label}</p>
                    <p className="text-xs text-[var(--ts-muted)] mt-0.5">{intg.description}</p>
                    <p className="text-[11px] text-[var(--ts-muted)]/85 mt-1">{intg.permissions}</p>
                  </div>
                  <span className="text-xs font-medium text-[var(--ts-accent-text)] shrink-0 capitalize">
                    {intg.status === 'planned' ? 'Planned (not connected)' : intg.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-md bg-[var(--ts-card)] border border-[var(--ts-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--ts-ink-strong)]">Prototype Event Collector Endpoint</p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(samplePayload);
                      setCopiedPayload(true);
                      setTimeout(() => setCopiedPayload(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 text-xs underline text-[var(--ts-accent-text)] hover:text-[var(--ts-ink-strong)] cursor-pointer"
                  >
                    {copiedPayload ? <Check className="w-3.5 h-3.5" /> : null}
                    <span>{copiedPayload ? 'Copied JSON' : 'Copy JSON'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(sampleCurl);
                      setCopiedCurl(true);
                      setTimeout(() => setCopiedCurl(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 text-xs underline text-[var(--ts-accent-text)] hover:text-[var(--ts-ink-strong)] cursor-pointer"
                  >
                    {copiedCurl ? <Check className="w-3.5 h-3.5" /> : null}
                    <span>{copiedCurl ? 'Copied curl' : 'Copy curl'}</span>
                  </button>
                </div>
              </div>

              {workflows.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label className="text-xs text-[var(--ts-muted)] shrink-0">Target workflow:</label>
                  <select
                    value={resolvedTestWfId}
                    onChange={(e) => setTestWfId(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-xs text-[var(--ts-ink)] flex-1"
                  >
                    {workflows.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={testSending}
                    onClick={handleSendTestWebhook}
                    className="px-3.5 py-1.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-xs font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {testSending ? 'Sending...' : 'Send test event now'}
                  </button>
                </div>
              )}

              {testResult && (
                <p className="text-xs font-medium text-[var(--ts-ink-strong)] bg-[var(--ts-inset)] px-3 py-2 rounded border border-[var(--ts-accent-border)]">
                  {testResult}
                </p>
              )}

              <p className="font-mono text-xs text-[var(--ts-accent-text)]">POST {originUrl}/api/events</p>
              <pre className="p-3 rounded bg-[var(--ts-inset)] border border-[var(--ts-border)] font-mono text-[11px] overflow-x-auto text-[var(--ts-ink)]">
                {sampleCurl}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
