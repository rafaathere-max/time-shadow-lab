import React, { useState } from 'react';
import { Volume2, VolumeX, Download, RotateCcw, Trash2, LogOut, Sun, Moon } from 'lucide-react';
import {
  type CalculatedTaskMetrics,
  type IntegrationSource,
  type Project,
  type TaskRun,
  type UserAccount,
  type Workflow,
  type Workspace,
} from '../shared/timeEngine';
import { soundEngine, setStoredSoundPreference } from '../utils/sound';
import type { ThemeMode } from '../utils/theme';
import type { InfoDocType } from './LegalAndInfoModal';
import { apiFetch } from '../utils/apiClient';

interface SettingsScreenProps {
  user: Omit<UserAccount, 'password'>;
  workspace: Workspace;
  projects: Project[];
  workflows: Workflow[];
  tasks: TaskRun[];
  taskMetrics: Record<string, CalculatedTaskMetrics>;
  integrations: IntegrationSource[];
  fullSnapshot: unknown;
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  onSnapshotUpdate: (snapshot: unknown) => void;
  onSignOut: () => void;
  onOpenDoc: (doc: InfoDocType) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  user,
  workspace,
  projects,
  workflows,
  tasks,
  taskMetrics,
  integrations,
  fullSnapshot,
  theme,
  onSetTheme,
  onSnapshotUpdate,
  onSignOut,
  onOpenDoc,
}) => {
  const [name, setName] = useState(user.name);
  const [soundEnabled, setSoundEnabled] = useState(user.preferences.soundEnabled);
  const [notificationsEnabled, setNotificationsEnabled] = useState(user.preferences.notificationsEnabled);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const savePreferences = async (patch: {
    name?: string;
    soundEnabled?: boolean;
    notificationsEnabled?: boolean;
    theme?: ThemeMode;
  }) => {
    const res = await apiFetch(`/api/user/${user.id}/preferences`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok) {
      onSnapshotUpdate(data);
      setStatusMsg('Preferences saved.');
      setTimeout(() => setStatusMsg(null), 2000);
    }
  };

  const handleToggleSound = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setStoredSoundPreference(next);
    await savePreferences({ soundEnabled: next });
    if (next) soundEngine.statusNotice();
  };

  const handleSelectTheme = (nextTheme: ThemeMode) => {
    if (nextTheme === theme) return;
    onSetTheme(nextTheme);
    soundEngine.statusNotice();
    setStatusMsg(`${nextTheme === 'light' ? 'Light' : 'Dark'} Mode active and saved.`);
    setTimeout(() => setStatusMsg(null), 2200);
  };

  const handleToggleIntegration = async (id: string) => {
    const res = await apiFetch(`/api/integrations/${id}/toggle`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      onSnapshotUpdate(data);
      soundEngine.statusNotice();
    }
  };

  const handleResetDemo = async () => {
    const res = await apiFetch(`/api/workspace/${workspace.id}/reset-demo`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      onSnapshotUpdate(data);
      soundEngine.statusNotice();
      setStatusMsg('Demonstration workspace restored to clean baseline.');
      setTimeout(() => setStatusMsg(null), 2500);
    }
  };

  const handleDeleteAllData = async () => {
    const res = await apiFetch(`/api/workspace/${workspace.id}/data`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
      onSnapshotUpdate(data);
      setConfirmDelete(false);
      setStatusMsg('All recorded workflows and event timestamps have been deleted.');
      setTimeout(() => setStatusMsg(null), 3000);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(fullSnapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timeshadow-${workspace.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: string | number) => {
      const str = String(val);
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const headers = [
      'Project',
      'Client',
      'Workflow',
      'Task Run',
      'Run Type',
      'Status',
      'AI Execution (s)',
      'Human Active (s)',
      'Waiting (s)',
      'Rework (s)',
      'Unclassified (s)',
      'Total Elapsed (s)',
      'Data Completeness',
      'Hourly Rate ($)',
      'Estimated Labour Cost ($)',
      'Project Revenue ($)',
    ];

    const rows = tasks.map((task) => {
      const wf = workflows.find((w) => w.id === task.workflowId);
      const proj = projects.find((p) => p.id === wf?.projectId);
      const m = taskMetrics[task.id];
      const humanHours = (m?.humanActiveMs ?? 0) / 3600000;
      const rate = proj?.hourlyLabourRate ?? 0;
      const labourCost = rate > 0 ? (humanHours * rate).toFixed(2) : '';

      return [
        proj?.name ?? 'Unassigned',
        proj?.clientName ?? 'Internal',
        wf?.name ?? task.workflowId,
        task.title,
        task.isDemo ? 'Demo' : 'Live',
        task.status,
        Math.round((m?.aiExecutionMs ?? 0) / 1000),
        Math.round((m?.humanActiveMs ?? 0) / 1000),
        Math.round((m?.waitingMs ?? 0) / 1000),
        Math.round((m?.reworkMs ?? 0) / 1000),
        Math.round((m?.unclassifiedMs ?? 0) / 1000),
        Math.round((m?.totalElapsedMs ?? 0) / 1000),
        m?.dataCompleteness ?? 'unavailable',
        rate > 0 ? rate.toFixed(2) : '',
        labourCost,
        proj?.estimatedRevenue !== undefined && proj.estimatedRevenue > 0 ? proj.estimatedRevenue.toFixed(2) : '',
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timeshadow-report-${workspace.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[var(--ts-ink-strong)]">Settings</h1>
          <p className="text-sm text-[var(--ts-muted)] mt-1">
            Manage your workspace profile, visual theme, sound feedback, connected sources, and data privacy controls.
          </p>
        </div>
        {statusMsg && <span className="text-xs font-medium text-[var(--ts-accent-text)]">{statusMsg}</span>}
      </div>

      {/* Appearance & Visual Theme */}
      <section className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Appearance &amp; Theme</h2>
            <p className="text-xs text-[var(--ts-muted)] mt-0.5">
              Switch anytime between the classic warm beige &amp; burgundy Light Mode and the deep navy &amp; cognac Dark Mode.
            </p>
          </div>
          <div className="inline-flex rounded-md border border-[var(--ts-border-strong)] bg-[var(--ts-inset)] p-1 shrink-0" role="group" aria-label="Select visual theme">
            <button
              type="button"
              onClick={() => handleSelectTheme('light')}
              aria-pressed={theme === 'light'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-[var(--ts-accent)] text-[var(--ts-accent-on)]'
                  : 'text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light Mode</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[var(--ts-accent)] text-[var(--ts-accent-on)]'
                  : 'text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark Mode</span>
            </button>
          </div>
        </div>
      </section>

      {/* Business & Workspace Details */}
      <section className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 space-y-4">
        <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Business profile &amp; workspace</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs text-[var(--ts-muted)]">Workspace name</p>
            <p className="font-medium text-[var(--ts-ink-strong)] mt-0.5">{workspace.name}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--ts-muted)]">Environment</p>
            <p className="font-medium text-[var(--ts-ink-strong)] mt-0.5">
              {workspace.isDemoEnvironment ? 'Demonstration environment' : 'Active workspace'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--ts-muted)]">Category</p>
            <p className="font-medium text-[var(--ts-ink-strong)] mt-0.5">{workspace.businessCategory}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--ts-muted)]">Account email</p>
            <p className="font-mono text-xs text-[var(--ts-accent-text)] mt-1">{user.email}</p>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--ts-border)] flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Display name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] focus:outline-none focus:border-[var(--ts-focus)]"
            />
          </div>
          <button
            type="button"
            onClick={() => savePreferences({ name })}
            className="px-4 py-2 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] hover:bg-[var(--ts-accent-hover)] text-xs font-medium cursor-pointer min-h-[40px]"
          >
            Update profile
          </button>
        </div>
      </section>

      {/* Sound & Notification Preferences */}
      <section className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 space-y-4">
        <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Sound &amp; notification preferences</h2>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--ts-border)]">
          <div>
            <p className="text-sm font-medium text-[var(--ts-ink-strong)]">Audible tactile &amp; workflow sound feedback</p>
            <p className="text-xs text-[var(--ts-muted)] mt-0.5">
              Plays crisp tactile taps on touch/press and warm harmonic tones when workflows start, events arrive, or runs complete.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setStoredSoundPreference(true);
                soundEngine.workflowComplete();
                if (!soundEnabled) setStoredSoundPreference(false);
              }}
              className="px-3 py-1.5 rounded-md border border-[var(--ts-border-strong)] text-xs text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] cursor-pointer"
            >
              Test tone
            </button>
            <button
              type="button"
              onClick={handleToggleSound}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer ${
                soundEnabled
                  ? 'bg-[var(--ts-accent)] text-[var(--ts-accent-on)]'
                  : 'bg-[var(--ts-inset)] text-[var(--ts-muted)] border border-[var(--ts-border-strong)]'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
            </button>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-[var(--ts-ink-strong)]">Workflow completion notices</p>
            <p className="text-xs text-[var(--ts-muted)]">Show in-app confirmation when a tracked run finishes.</p>
          </div>
          <input
            type="checkbox"
            checked={notificationsEnabled}
            onChange={(e) => {
              setNotificationsEnabled(e.target.checked);
              savePreferences({ notificationsEnabled: e.target.checked });
            }}
            className="w-4 h-4 accent-[var(--ts-accent)]"
          />
        </label>
      </section>

      {/* Connected Integrations */}
      <section className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 space-y-4">
        <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Connected event sources</h2>
        <div className="divide-y divide-[var(--ts-border)]">
          {integrations.map((intg) => (
            <div key={intg.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[var(--ts-ink-strong)]">{intg.label}</p>
                <p className="text-xs text-[var(--ts-muted)]">{intg.permissions}</p>
              </div>
              {intg.status === 'planned' ? (
                <span className="text-xs text-[var(--ts-muted)] shrink-0">Planned (not connected)</span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleToggleIntegration(intg.id)}
                  className="px-3.5 py-1.5 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] cursor-pointer shrink-0"
                >
                  {intg.status === 'connected' ? 'Disconnect' : 'Reconnect'}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Privacy & Data Controls */}
      <section className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 space-y-4">
        <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Privacy &amp; data controls</h2>
        <p className="text-xs text-[var(--ts-muted)] leading-relaxed">
          Time Shadow stores operational timestamps and minimal task labels—never full conversations or confidential
          client documents.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] cursor-pointer min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV time report</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] cursor-pointer min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export workspace JSON</span>
          </button>

          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] cursor-pointer min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset sample demo data</span>
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[var(--ts-accent-border)] text-xs font-medium text-[var(--ts-accent-text)] hover:bg-[var(--ts-accent)] hover:text-[var(--ts-accent-on)] transition-colors cursor-pointer min-h-[40px]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete recorded workflow data</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 p-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-accent-border)]">
              <span className="text-xs font-medium px-1 text-[var(--ts-ink)]">Delete all runs &amp; events?</span>
              <button
                type="button"
                onClick={handleDeleteAllData}
                className="px-3 py-1.5 rounded bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-xs font-medium cursor-pointer"
              >
                Confirm delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1.5 text-xs text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[var(--ts-border)] flex flex-wrap gap-5 text-xs text-[var(--ts-muted)]">
          <button type="button" onClick={() => onOpenDoc('privacy')} className="underline hover:text-[var(--ts-ink-strong)] cursor-pointer">
            Privacy policy
          </button>
          <button type="button" onClick={() => onOpenDoc('terms')} className="underline hover:text-[var(--ts-ink-strong)] cursor-pointer">
            Terms of service
          </button>
          <button type="button" onClick={() => onOpenDoc('cookies')} className="underline hover:text-[var(--ts-ink-strong)] cursor-pointer">
            Cookie policy
          </button>
          <button type="button" onClick={() => onOpenDoc('data-handling')} className="underline hover:text-[var(--ts-ink-strong)] cursor-pointer">
            Data handling
          </button>
        </div>
      </section>

      {/* Sign out */}
      <div className="flex items-center justify-between pt-2">
        <span className="text-xs text-[var(--ts-muted)]">Signed in as {user.email}</span>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] cursor-pointer min-h-[42px]"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
};
