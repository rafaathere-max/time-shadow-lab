import React, { useState } from 'react';
import {
  formatDuration,
  formatShortTime,
  type CalculatedTaskMetrics,
  type TaskRun,
  type TimeInterval,
  type Workflow,
} from '../shared/timeEngine';

interface TimeAnalysisScreenProps {
  workflows: Workflow[];
  tasks: TaskRun[];
  taskMetrics: Record<string, CalculatedTaskMetrics>;
  initialTaskId?: string | null;
  onGoToMonitor: (workflowId: string) => void;
}

const CATEGORY_COLORS: Record<TimeInterval['category'], { bg: string; label: string }> = {
  ai_execution: { bg: 'var(--ts-chart-ai)', label: 'AI Execution' },
  human_active: { bg: 'var(--ts-chart-human)', label: 'Human Active' },
  rework: { bg: 'var(--ts-chart-rework)', label: 'Correction & Rework' },
  waiting: { bg: 'var(--ts-chart-wait)', label: 'Waiting / Pending' },
};

export const TimeAnalysisScreen: React.FC<TimeAnalysisScreenProps> = ({
  workflows,
  tasks,
  taskMetrics,
  initialTaskId,
  onGoToMonitor,
}) => {
  const [selectedScope, setSelectedScope] = useState<string>(initialTaskId || tasks[0]?.id || 'all');
  const [hoveredInterval, setHoveredInterval] = useState<TimeInterval | null>(null);

  if (tasks.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl text-[var(--ts-ink-strong)]">Time Analysis</h1>
          <p className="text-sm text-[var(--ts-muted)] mt-1">
            Breakdown of AI execution, human effort, waiting, and rework.
          </p>
        </div>
        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-10 text-center max-w-xl mx-auto">
          <h2 className="font-display text-2xl text-[var(--ts-ink-strong)] mb-2">No measured runs available</h2>
          <p className="text-sm text-[var(--ts-muted)] mb-6">
            Run a sample workflow or record live human activity events first. Time Analysis only calculates from
            recorded timestamps.
          </p>
          {workflows[0] && (
            <button
              type="button"
              onClick={() => onGoToMonitor(workflows[0].id)}
              className="px-5 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] hover:bg-[var(--ts-accent-hover)] text-sm font-medium cursor-pointer"
            >
              Open Workflow Monitor
            </button>
          )}
        </div>
      </div>
    );
  }

  const isAggregate = selectedScope === 'all';
  const selectedTask = !isAggregate ? tasks.find((t) => t.id === selectedScope) ?? tasks[0] : null;
  const selectedMetrics = selectedTask ? taskMetrics[selectedTask.id] : null;

  const summary = isAggregate
    ? tasks.reduce(
        (acc, t) => {
          const m = taskMetrics[t.id];
          if (!m) return acc;
          return {
            aiExecutionMs: acc.aiExecutionMs + m.aiExecutionMs,
            humanActiveMs: acc.humanActiveMs + m.humanActiveMs,
            waitingMs: acc.waitingMs + m.waitingMs,
            reworkMs: acc.reworkMs + m.reworkMs,
            totalElapsedMs: acc.totalElapsedMs + m.totalElapsedMs,
            unclassifiedMs: acc.unclassifiedMs + m.unclassifiedMs,
          };
        },
        { aiExecutionMs: 0, humanActiveMs: 0, waitingMs: 0, reworkMs: 0, totalElapsedMs: 0, unclassifiedMs: 0 }
      )
    : selectedMetrics ?? {
        aiExecutionMs: 0,
        humanActiveMs: 0,
        waitingMs: 0,
        reworkMs: 0,
        totalElapsedMs: 0,
        unclassifiedMs: 0,
      };

  const spanStartMs = selectedMetrics?.startTimestamp ? Date.parse(selectedMetrics.startTimestamp) : 0;
  const spanEndMs = selectedMetrics?.endTimestamp ? Date.parse(selectedMetrics.endTimestamp) : 0;
  const spanMs = Math.max(1, spanEndMs - spanStartMs);

  const ratioBase = Math.max(1, summary.totalElapsedMs);

  return (
    <div className="space-y-6">
      {/* Header & Selector */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[var(--ts-ink-strong)]">Time Analysis</h1>
          <p className="text-sm text-[var(--ts-muted)] mt-1">
            Separating AI execution, human active effort, waiting intervals, and rework without double-counting.
          </p>
        </div>
        <select
          aria-label="Filter time analysis scope"
          value={selectedScope}
          onChange={(e) => {
            setSelectedScope(e.target.value);
            setHoveredInterval(null);
          }}
          className="px-3.5 py-2.5 rounded-md bg-[var(--ts-card)] border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] max-w-xs"
        >
          <option value="all">All Recorded Runs (Aggregate)</option>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </div>

      {/* 5 Core Breakdown Cards + Unclassified */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-4">
          <p className="text-xs text-[var(--ts-muted)]">AI Execution</p>
          <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-1.5">
            {formatDuration(summary.aiExecutionMs)}
          </p>
          <p className="text-[11px] text-[var(--ts-muted)] mt-1">
            {Math.round((summary.aiExecutionMs / ratioBase) * 100)}% of elapsed
          </p>
        </div>

        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-4">
          <p className="text-xs text-[var(--ts-muted)]">Human Active</p>
          <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-1.5">
            {formatDuration(summary.humanActiveMs)}
          </p>
          <p className="text-[11px] text-[var(--ts-muted)] mt-1">
            {Math.round((summary.humanActiveMs / ratioBase) * 100)}% of elapsed
          </p>
        </div>

        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-4">
          <p className="text-xs text-[var(--ts-muted)]">Waiting Time</p>
          <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-1.5">
            {formatDuration(summary.waitingMs)}
          </p>
          <p className="text-[11px] text-[var(--ts-muted)] mt-1">
            {Math.round((summary.waitingMs / ratioBase) * 100)}% of elapsed
          </p>
        </div>

        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-4">
          <p className="text-xs text-[var(--ts-accent-text)]">Rework &amp; Edits</p>
          <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ts-accent-text)] mt-1.5">
            {formatDuration(summary.reworkMs)}
          </p>
          <p className="text-[11px] text-[var(--ts-muted)] mt-1">Included in cycle math</p>
        </div>

        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-4">
          <p className="text-xs text-[var(--ts-muted)]">Unclassified</p>
          <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-1.5">
            {summary.unclassifiedMs > 0 ? formatDuration(summary.unclassifiedMs) : '0s'}
          </p>
          <p className="text-[11px] text-[var(--ts-muted)] mt-1">Never guessed as work</p>
        </div>

        <div className="bg-[var(--ts-contrast-bg)] text-[var(--ts-contrast-ink)] border border-[var(--ts-contrast-border)] rounded-lg p-4">
          <p className="text-xs font-semibold text-[var(--ts-contrast-kicker)]">Total Elapsed</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--ts-contrast-ink-strong)] mt-1.5">
            {formatDuration(summary.totalElapsedMs)}
          </p>
          <p className="text-[11px] text-[var(--ts-contrast-muted)] mt-1">Start to completion</p>
        </div>
      </div>

      {/* Chronological Swimlane Event Timeline for a selected run */}
      {!isAggregate && selectedMetrics && (
        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Chronological Activity Swimlanes</h2>
              <p className="text-xs text-[var(--ts-muted)] mt-0.5">
                {formatShortTime(selectedMetrics.startTimestamp)} to {formatShortTime(selectedMetrics.endTimestamp)} ·
                Data completeness: {selectedMetrics.dataCompleteness}
                {selectedMetrics.duplicateEventsIgnored > 0
                  ? ` · ${selectedMetrics.duplicateEventsIgnored} duplicate ignored`
                  : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ts-ink)]">
              {Object.entries(CATEGORY_COLORS).map(([key, val]) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: val.bg }} />
                  {val.label}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {(['ai_execution', 'human_active', 'rework', 'waiting'] as const).map((cat) => {
              const trackIntervals = selectedMetrics.intervals.filter((i) => i.category === cat);
              return (
                <div key={cat} className="grid grid-cols-12 gap-3 items-center">
                  <div className="col-span-4 sm:col-span-3 text-xs font-medium text-[var(--ts-ink)] truncate">
                    {CATEGORY_COLORS[cat].label}
                  </div>
                  <div className="col-span-8 sm:col-span-9 h-7 bg-[var(--ts-inset)] rounded relative overflow-hidden border border-[var(--ts-border)]">
                    {trackIntervals.map((iv, idx) => {
                      const leftPct = Math.max(0, Math.min(100, ((iv.startMs - spanStartMs) / spanMs) * 100));
                      const widthPct = Math.max(1.2, Math.min(100 - leftPct, ((iv.endMs - iv.startMs) / spanMs) * 100));
                      return (
                        <button
                          key={`${cat}_${idx}`}
                          type="button"
                          onMouseEnter={() => setHoveredInterval(iv)}
                          onFocus={() => setHoveredInterval(iv)}
                          onClick={() => setHoveredInterval(iv)}
                          aria-label={`${iv.label}: ${formatDuration(iv.endMs - iv.startMs)}`}
                          className="absolute top-1 bottom-1 rounded-xs transition-opacity hover:opacity-85 cursor-pointer"
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            backgroundColor: CATEGORY_COLORS[cat].bg,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border)] text-xs text-[var(--ts-ink)] flex flex-wrap items-center justify-between gap-2">
            {hoveredInterval ? (
              <>
                <span>
                  <strong className="text-[var(--ts-accent-text)]">{hoveredInterval.label}</strong> ({formatShortTime(new Date(hoveredInterval.startMs).toISOString())}{' '}
                  &rarr; {formatShortTime(new Date(hoveredInterval.endMs).toISOString())})
                </span>
                <span className="font-mono font-semibold tabular-nums text-[var(--ts-ink-strong)]">
                  Duration: {formatDuration(hoveredInterval.endMs - hoveredInterval.startMs)}
                </span>
              </>
            ) : (
              <span className="text-[var(--ts-muted)]">
                Tap or hover any timeline segment above to inspect its exact recorded start and end timestamps.
              </span>
            )}
          </div>
        </div>
      )}

      {/* Comparison Table Across Runs */}
      <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--ts-border)]">
          <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Recorded task runs</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--ts-border)] bg-[var(--ts-panel)] text-xs font-medium text-[var(--ts-muted)]">
                <th className="py-3 px-5">Task Run</th>
                <th className="py-3 px-3 text-right">AI Exec</th>
                <th className="py-3 px-3 text-right">Human</th>
                <th className="py-3 px-3 text-right">Waiting</th>
                <th className="py-3 px-3 text-right">Rework</th>
                <th className="py-3 px-3 text-right">Unclassified</th>
                <th className="py-3 px-5 text-right">Total Elapsed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ts-border)]">
              {tasks.map((t) => {
                const m = taskMetrics[t.id];
                if (!m) return null;
                return (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedScope(t.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedScope === t.id ? 'bg-[var(--ts-accent-soft)]' : 'hover:bg-[var(--ts-hover)]'
                    }`}
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-[var(--ts-ink-strong)]">{t.title}</p>
                      <p className="text-[11px] text-[var(--ts-muted)]">
                        {t.isDemo ? 'Demo run' : 'Live run'} · {m.dataCompleteness} boundaries
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[var(--ts-ink)]">{formatDuration(m.aiExecutionMs)}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[var(--ts-ink)]">{formatDuration(m.humanActiveMs)}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[var(--ts-ink)]">{formatDuration(m.waitingMs)}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[var(--ts-accent-text)]">{formatDuration(m.reworkMs)}</td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[var(--ts-muted)]">
                      {formatDuration(m.unclassifiedMs)}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold tabular-nums text-[var(--ts-ink-strong)]">
                      {formatDuration(m.totalElapsedMs)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
