import { useEffect, useState } from 'react';
import { PublicWebsite } from './components/PublicWebsite';
import { AuthModal } from './components/AuthModal';
import { OnboardingFlow } from './components/OnboardingFlow';
import { DashboardShell, type DashboardTab } from './components/DashboardShell';
import { OverviewScreen } from './components/OverviewScreen';
import { WorkflowsScreen } from './components/WorkflowsScreen';
import { WorkflowMonitorScreen } from './components/WorkflowMonitorScreen';
import { TimeAnalysisScreen } from './components/TimeAnalysisScreen';
import { BusinessInsightsScreen } from './components/BusinessInsightsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { ContextualHelpDrawer, type HelpPageKey } from './components/ContextualHelpDrawer';
import { LegalAndInfoModal, type InfoDocType } from './components/LegalAndInfoModal';
import {
  type BusinessInsight,
  type CalculatedTaskMetrics,
  type HumanActivityInterval,
  type IntegrationSource,
  type Project,
  type TaskRun,
  type UserAccount,
  type Workflow,
  type WorkflowEvent,
  type Workspace,
} from './shared/timeEngine';
import { getStoredSoundPreference, setStoredSoundPreference, soundEngine } from './utils/sound';
import { applyThemeToDocument, getStoredTheme, setStoredTheme, type ThemeMode } from './utils/theme';
import { apiFetch } from './utils/apiClient';

interface WorkspaceSnapshot {
  user: Omit<UserAccount, 'password'>;
  workspace: Workspace | null;
  projects: Project[];
  workflows: Workflow[];
  tasks: TaskRun[];
  events: WorkflowEvent[];
  humanActivities: HumanActivityInterval[];
  integrations: IntegrationSource[];
  taskMetrics: Record<string, CalculatedTaskMetrics>;
  insights: BusinessInsight[];
}

const SESSION_KEY = 'timeshadow_user_id';

function safeGetStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors in restricted iframe/privacy contexts
  }
}

function safeRemoveStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
}

export default function App() {
  const [view, setView] = useState<'public' | 'dashboard'>('public');
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
  const [selectedAnalysisTaskId, setSelectedAnalysisTaskId] = useState<string | null>(null);

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [demoLoading, setDemoLoading] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [activeDoc, setActiveDoc] = useState<InfoDocType | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(getStoredSoundPreference());
  const [theme, setTheme] = useState<ThemeMode>(getStoredTheme());
  const [restoringSession, setRestoringSession] = useState(true);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    const savedUserId = safeGetStorage(SESSION_KEY);
    if (!savedUserId) {
      setRestoringSession(false);
      return;
    }
    apiFetch(`/api/workspace/${savedUserId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WorkspaceSnapshot | null) => {
        if (data && data.user) {
          setSnapshot(data);
          setSoundEnabled(data.user.preferences.soundEnabled);
          setStoredSoundPreference(data.user.preferences.soundEnabled);
          // Respect explicit localStorage choice first; fall back to stored user preference if local key absent
          const hasLocalTheme = Boolean(safeGetStorage('timeshadow_theme'));
          if (!hasLocalTheme && (data.user.preferences.theme === 'light' || data.user.preferences.theme === 'dark')) {
            setTheme(data.user.preferences.theme);
            setStoredTheme(data.user.preferences.theme);
          }
          setView('dashboard');
        } else {
          safeRemoveStorage(SESSION_KEY);
        }
      })
      .catch(() => {})
      .finally(() => setRestoringSession(false));
  }, []);

  // Restrained tactile click on interactive button/control taps when sound is enabled
  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest('button, a, [role="button"], select');
      if (interactive && !(interactive as HTMLButtonElement).disabled) {
        soundEngine.touchTap();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  const applySnapshot = (raw: unknown, enterDashboard = false) => {
    const next = raw as WorkspaceSnapshot;
    if (!next || !next.user) return;
    setSnapshot(next);
    safeSetStorage(SESSION_KEY, next.user.id);
    const soundPref = next.user.preferences?.soundEnabled ?? true;
    setSoundEnabled(soundPref);
    setStoredSoundPreference(soundPref);
    if (!selectedWorkflowId && Array.isArray(next.workflows) && next.workflows.length > 0) {
      setSelectedWorkflowId(next.workflows[0].id);
    }
    if (enterDashboard) {
      setView('dashboard');
      setAuthOpen(false);
    }
  };

  const handleSetTheme = async (next: ThemeMode) => {
    setTheme(next);
    setStoredTheme(next);
    if (snapshot?.user) {
      try {
        const res = await apiFetch(`/api/user/${snapshot.user.id}/preferences`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ theme: next }),
        });
        if (res.ok) {
          const updated = await res.json();
          setSnapshot(updated);
        }
      } catch {
        // Keep local theme choice even if offline
      }
    }
  };

  const handleToggleTheme = () => {
    handleSetTheme(theme === 'dark' ? 'light' : 'dark');
  };

  const handleQuickDemo = async () => {
    if (demoLoading) return;
    if (snapshot?.user && snapshot?.workspace) {
      setView('dashboard');
      return;
    }
    setDemoLoading(true);
    try {
      const res = await apiFetch('/api/auth/demo', {
        method: 'POST',
      });
      let data: unknown = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (res.ok && data && (data as WorkspaceSnapshot).user && (data as WorkspaceSnapshot).workspace) {
        applySnapshot(data, true);
        soundEngine.statusNotice();
      } else {
        setAuthMode('signup');
        setAuthOpen(true);
      }
    } catch {
      setAuthMode('signup');
      setAuthOpen(true);
    } finally {
      setDemoLoading(false);
    }
  };

  const handleSignOut = () => {
    safeRemoveStorage(SESSION_KEY);
    setSnapshot(null);
    setView('public');
    setActiveTab('overview');
  };

  const handleToggleSound = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setStoredSoundPreference(next);
    if (next) soundEngine.statusNotice();
    if (snapshot?.user) {
      try {
        const res = await apiFetch(`/api/user/${snapshot.user.id}/preferences`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ soundEnabled: next }),
        });
        if (res.ok) {
          const updated = await res.json();
          setSnapshot(updated);
        }
      } catch {
        // Ignore network error for local sound toggle
      }
    }
  };

  const activeHelpKey: HelpPageKey = view === 'public' ? 'public' : activeTab;

  if (restoringSession) {
    return (
      <div className="min-h-screen bg-[var(--ts-canvas)] text-[var(--ts-ink)] flex items-center justify-center">
        <p className="font-display text-xl">Loading Time Shadow...</p>
      </div>
    );
  }

  // Show Onboarding if authenticated user has not completed onboarding yet
  if (view === 'dashboard' && snapshot?.user && snapshot.workspace && !snapshot.user.onboardingCompleted) {
    return (
      <OnboardingFlow
        workspaceId={snapshot.workspace.id}
        initialBusinessName={snapshot.workspace.name}
        userId={snapshot.user.id}
        userEmail={snapshot.user.email}
        userName={snapshot.user.name}
        onComplete={(updated) => applySnapshot(updated, true)}
      />
    );
  }

  return (
    <>
      {view === 'public' || !snapshot?.user || !snapshot.workspace ? (
        <PublicWebsite
          theme={theme}
          demoLoading={demoLoading}
          onToggleTheme={handleToggleTheme}
          onOpenAuth={(mode) => {
            setAuthMode(mode);
            setAuthOpen(true);
          }}
          onQuickDemo={handleQuickDemo}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenDoc={(doc) => setActiveDoc(doc)}
        />
      ) : (
        <DashboardShell
          activeTab={activeTab}
          user={snapshot.user}
          workspace={snapshot.workspace}
          soundEnabled={soundEnabled}
          theme={theme}
          onSelectTab={(tab) => setActiveTab(tab)}
          onToggleSound={handleToggleSound}
          onToggleTheme={handleToggleTheme}
          onOpenHelp={() => setHelpOpen(true)}
          onSignOut={handleSignOut}
          onGoPublic={() => setView('public')}
        >
          {activeTab === 'overview' && (
            <OverviewScreen
              user={snapshot.user}
              workflows={snapshot.workflows}
              projects={snapshot.projects}
              tasks={snapshot.tasks}
              taskMetrics={snapshot.taskMetrics}
              insights={snapshot.insights}
              onNavigate={(tab, wfId) => {
                if (wfId) setSelectedWorkflowId(wfId);
                setActiveTab(tab);
              }}
            />
          )}

          {activeTab === 'workflows' && (
            <WorkflowsScreen
              workspaceId={snapshot.workspace.id}
              workflows={snapshot.workflows}
              projects={snapshot.projects}
              tasks={snapshot.tasks}
              taskMetrics={snapshot.taskMetrics}
              integrations={snapshot.integrations}
              onOpenMonitor={(wfId) => {
                setSelectedWorkflowId(wfId);
                setActiveTab('monitor');
              }}
              onSnapshotUpdate={(next) => applySnapshot(next)}
            />
          )}

          {activeTab === 'monitor' && (
            <WorkflowMonitorScreen
              workflows={snapshot.workflows}
              projects={snapshot.projects}
              tasks={snapshot.tasks}
              humanActivities={snapshot.humanActivities}
              taskMetrics={snapshot.taskMetrics}
              selectedWorkflowId={selectedWorkflowId}
              onSelectWorkflow={(wfId) => setSelectedWorkflowId(wfId)}
              onSnapshotUpdate={(next) => applySnapshot(next)}
              onOpenAnalysis={(taskId) => {
                if (taskId) setSelectedAnalysisTaskId(taskId);
                setActiveTab('analysis');
              }}
            />
          )}

          {activeTab === 'analysis' && (
            <TimeAnalysisScreen
              workflows={snapshot.workflows}
              tasks={snapshot.tasks}
              taskMetrics={snapshot.taskMetrics}
              initialTaskId={selectedAnalysisTaskId}
              onGoToMonitor={(wfId) => {
                setSelectedWorkflowId(wfId);
                setActiveTab('monitor');
              }}
            />
          )}

          {activeTab === 'insights' && (
            <BusinessInsightsScreen
              workspaceId={snapshot.workspace.id}
              projects={snapshot.projects}
              insights={snapshot.insights}
              onSnapshotUpdate={(next) => applySnapshot(next)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsScreen
              user={snapshot.user}
              workspace={snapshot.workspace}
              projects={snapshot.projects}
              workflows={snapshot.workflows}
              tasks={snapshot.tasks}
              taskMetrics={snapshot.taskMetrics}
              integrations={snapshot.integrations}
              fullSnapshot={snapshot}
              theme={theme}
              onSetTheme={handleSetTheme}
              onSnapshotUpdate={(next) => applySnapshot(next)}
              onSignOut={handleSignOut}
              onOpenDoc={(doc) => setActiveDoc(doc)}
            />
          )}
        </DashboardShell>
      )}

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={(data) => applySnapshot(data, true)}
      />

      <ContextualHelpDrawer
        open={helpOpen}
        page={activeHelpKey}
        onClose={() => setHelpOpen(false)}
      />

      <LegalAndInfoModal
        doc={activeDoc}
        onClose={() => setActiveDoc(null)}
        onSwitchDoc={(doc) => setActiveDoc(doc)}
      />
    </>
  );
}
