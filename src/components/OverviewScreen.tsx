import React from 'react';
import { ArrowRight } from 'lucide-react';
import {
  formatDuration,
  type BusinessInsight,
  type CalculatedTaskMetrics,
  type Project,
  type TaskRun,
  type UserAccount,
  type Workflow,
} from '../shared/timeEngine';

interface OverviewScreenProps {
  user: Omit<UserAccount, 'password'>;
  workflows: Workflow[];
  projects: Project[];
  tasks: TaskRun[];
  taskMetrics: Record<string, CalculatedTaskMetrics>;
  insights: BusinessInsight[];
  onNavigate: (tab: 'workflows' | 'monitor' | 'analysis' | 'insights', workflowId?: string) => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export const OverviewScreen: React.FC<OverviewScreenProps> = ({
  user,
  workflows,
  projects,
  tasks,
  taskMetrics,
  insights,
  onNavigate,
}) => {
  const allMetrics = tasks.map((t) => taskMetrics[t.id]).filter(Boolean);
  const totalTrackedMs = allMetrics.reduce((s, m) => s + m.totalElapsedMs, 0);
  const totalHumanMs = allMetrics.reduce((s, m) => s + m.humanActiveMs, 0);
  const totalAiMs = allMetrics.reduce((s, m) => s + m.aiExecutionMs, 0);
  const totalWaitingMs = allMetrics.reduce((s, m) => s + m.waitingMs, 0);
  const totalReworkMs = allMetrics.reduce((s, m) => s + m.reworkMs, 0);

  const distTotal = Math.max(1, totalAiMs + totalHumanMs + totalWaitingMs);
  const aiPct = Math.round((totalAiMs / distTotal) * 100);
  const humanPct = Math.round((totalHumanMs / distTotal) * 100);
  const waitPct = Math.max(0, 100 - aiPct - humanPct);

  const primaryInsight = insights[0];

  const getWorkflowDuration = (workflowId: string) => {
    const wfTasks = tasks.filter((t) => t.workflowId === workflowId);
    return wfTasks.reduce((s, t) => s + (taskMetrics[t.id]?.totalElapsedMs ?? 0), 0);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-[var(--ts-ink-strong)]">
            {getGreeting()}, {user.name.split(' ')[0]}
          </h1>
          <p className="text-sm sm:text-base text-[var(--ts-muted)] mt-1">
            Here&rsquo;s an overview of your tracked AI workflows.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('workflows')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] transition-colors whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
        >
          <span>Track a workflow</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Three Primary Metric Cards Only */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-5 sm:p-6">
          <p className="text-xs font-medium text-[var(--ts-muted)]">Total tracked time</p>
          <p className="font-mono text-3xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-2">
            {formatDuration(totalTrackedMs)}
          </p>
          <p className="text-xs text-[var(--ts-muted)] mt-2">
            Across {tasks.length} recorded run{tasks.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-5 sm:p-6">
          <p className="text-xs font-medium text-[var(--ts-muted)]">Tracked workflows</p>
          <p className="font-mono text-3xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-2">
            {workflows.length}
          </p>
          <p className="text-xs text-[var(--ts-muted)] mt-2">
            {workflows.filter((w) => w.status === 'recording').length} actively recording
          </p>
        </div>

        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-5 sm:p-6">
          <p className="text-xs font-medium text-[var(--ts-muted)]">Human effort recorded</p>
          <p className="font-mono text-3xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-2">
            {formatDuration(totalHumanMs)}
          </p>
          <p className="text-xs text-[var(--ts-muted)] mt-2">
            Review, corrections &amp; approvals
          </p>
        </div>
      </div>

      {/* Below: Time Distribution + One Useful Business Insight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Where time went</h2>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="text-xs font-medium text-[var(--ts-accent-text)] underline hover:text-[var(--ts-ink-strong)] cursor-pointer"
            >
              Open Time Analysis
            </button>
          </div>

          {tasks.length === 0 ? (
            <p className="text-sm text-[var(--ts-muted)] py-4">
              No workflow runs recorded yet. Click &ldquo;Track a workflow&rdquo; to observe your first run.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="h-5 w-full rounded bg-[var(--ts-inset)] flex overflow-hidden border border-[var(--ts-border)]">
                <div className="bg-[var(--ts-chart-ai)]" style={{ width: `${aiPct}%` }} title={`AI Execution: ${formatDuration(totalAiMs)}`} />
                <div className="bg-[var(--ts-chart-human)]" style={{ width: `${humanPct}%` }} title={`Human Active: ${formatDuration(totalHumanMs)}`} />
                <div className="bg-[var(--ts-chart-wait)]" style={{ width: `${waitPct}%` }} title={`Waiting: ${formatDuration(totalWaitingMs)}`} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 text-xs">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[var(--ts-muted)]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[var(--ts-chart-ai)]" /> AI Execution
                  </span>
                  <p className="font-mono text-sm font-medium tabular-nums text-[var(--ts-ink-strong)] mt-1">
                    {formatDuration(totalAiMs)}
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[var(--ts-muted)]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[var(--ts-chart-human)]" /> Human Effort
                  </span>
                  <p className="font-mono text-sm font-medium tabular-nums text-[var(--ts-ink-strong)] mt-1">
                    {formatDuration(totalHumanMs)}
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[var(--ts-muted)]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[var(--ts-chart-wait)]" /> Waiting
                  </span>
                  <p className="font-mono text-sm font-medium tabular-nums text-[var(--ts-ink-strong)] mt-1">
                    {formatDuration(totalWaitingMs)}
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[var(--ts-accent-text)]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[var(--ts-chart-rework)]" /> Rework Cycles
                  </span>
                  <p className="font-mono text-sm font-medium tabular-nums text-[var(--ts-accent-text)] mt-1">
                    {formatDuration(totalReworkMs)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* One Useful Business Insight — High-contrast Spotlight */}
        <div className="lg:col-span-5 bg-[var(--ts-contrast-bg)] text-[var(--ts-contrast-ink)] border border-[var(--ts-contrast-border)] rounded-lg p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--ts-contrast-kicker)] mb-1.5">Evidence-grounded observation</p>
            <h2 className="font-display text-xl text-[var(--ts-contrast-ink-strong)] mb-3">
              {primaryInsight ? primaryInsight.decisionTitle : 'Insights await recorded events'}
            </h2>
            <p className="text-sm text-[var(--ts-contrast-ink)]/90 leading-relaxed">
              {primaryInsight
                ? primaryInsight.observed
                : 'Run a sample AI workflow or record live human review steps to surface observations grounded in measured durations.'}
            </p>
          </div>
          <div className="pt-4 mt-4 border-t border-[var(--ts-contrast-border)] flex items-center justify-between">
            <span className="text-xs text-[var(--ts-contrast-muted)]">Based on recorded timestamps</span>
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="text-xs font-semibold text-[var(--ts-contrast-kicker)] underline hover:text-[var(--ts-contrast-ink-strong)] cursor-pointer"
            >
              View insights
            </button>
          </div>
        </div>
      </div>

      {/* Recent Workflow Activity */}
      <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--ts-border)] flex items-center justify-between gap-4">
          <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Recent workflow activity</h2>
          <button
            type="button"
            onClick={() => onNavigate('workflows')}
            className="text-xs font-medium text-[var(--ts-accent-text)] underline hover:text-[var(--ts-ink-strong)] cursor-pointer"
          >
            All workflows
          </button>
        </div>

        {workflows.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-[var(--ts-muted)] mb-4">Your workspace has no workflows yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('workflows')}
              className="px-4 py-2 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer"
            >
              Create or run a sample workflow
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--ts-border)]">
            {workflows.map((wf) => {
              const proj = projects.find((p) => p.id === wf.projectId);
              const measured = getWorkflowDuration(wf.id);
              return (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => onNavigate('monitor', wf.id)}
                  className="w-full px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-[var(--ts-hover)] transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--ts-ink-strong)]">{wf.name}</p>
                    <p className="text-xs text-[var(--ts-muted)] mt-0.5">
                      {proj ? `${proj.name} · ${proj.clientName}` : 'Unassigned project'} · {wf.sourceLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-5 text-xs shrink-0">
                    <span className="capitalize text-[var(--ts-accent-text)]">{wf.status.replace('_', ' ')}</span>
                    <span className="font-mono text-sm font-medium tabular-nums text-[var(--ts-ink-strong)]">
                      {formatDuration(measured)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
