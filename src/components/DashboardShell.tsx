import React from 'react';
import {
  LayoutGrid,
  GitBranch,
  Activity,
  Clock3,
  Lightbulb,
  Settings as SettingsIcon,
  HelpCircle,
  Volume2,
  VolumeX,
  LogOut,
  Sun,
  Moon,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { UserAccount, Workspace } from '../shared/timeEngine';
import type { ThemeMode } from '../utils/theme';

export type DashboardTab = 'overview' | 'workflows' | 'monitor' | 'analysis' | 'insights' | 'settings';

interface DashboardShellProps {
  activeTab: DashboardTab;
  user: Omit<UserAccount, 'password'>;
  workspace: Workspace;
  soundEnabled: boolean;
  theme: ThemeMode;
  onSelectTab: (tab: DashboardTab) => void;
  onToggleSound: () => void;
  onToggleTheme: () => void;
  onOpenHelp: () => void;
  onSignOut: () => void;
  onGoPublic: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: DashboardTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'workflows', label: 'Workflows', icon: GitBranch },
  { id: 'monitor', label: 'Monitor', icon: Activity },
  { id: 'analysis', label: 'Time Analysis', icon: Clock3 },
  { id: 'insights', label: 'Business Insights', icon: Lightbulb },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export const DashboardShell: React.FC<DashboardShellProps> = ({
  activeTab,
  user,
  workspace,
  soundEnabled,
  theme,
  onSelectTab,
  onToggleSound,
  onToggleTheme,
  onOpenHelp,
  onSignOut,
  onGoPublic,
  children,
}) => {
  return (
    <div className="min-h-screen bg-[var(--ts-canvas)] text-[var(--ts-ink)] flex flex-col md:flex-row transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:justify-between bg-[var(--ts-panel)] border-r border-[var(--ts-border)] p-5 sticky top-0 h-screen">
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onGoPublic}
              className="text-left cursor-pointer focus-visible:outline-none"
              title="Return to public overview"
            >
              <BrandLogo size="md" />
            </button>
          </div>

          <div className="pb-4 border-b border-[var(--ts-border)]">
            <p className="text-[11px] text-[var(--ts-accent-text)] font-medium">
              {workspace.isDemoEnvironment ? 'Demo Workspace' : 'Workspace'}
            </p>
            <p className="text-sm font-semibold text-[var(--ts-ink-strong)] truncate mt-0.5">{workspace.name}</p>
          </div>

          <nav className="space-y-1" aria-label="Dashboard navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--ts-accent)] text-[var(--ts-accent-on)] font-medium'
                      : 'text-[var(--ts-ink)]/85 hover:bg-[var(--ts-hover)] hover:text-[var(--ts-ink-strong)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[var(--ts-border)] space-y-2">
          <div className="px-2 py-1">
            <p className="text-xs font-medium text-[var(--ts-ink-strong)] truncate">{user.name}</p>
            <p className="text-[11px] text-[var(--ts-muted)] truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-[var(--ts-ink)]/85 hover:bg-[var(--ts-hover)] hover:text-[var(--ts-ink-strong)] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 border-b border-[var(--ts-border)] bg-[var(--ts-header)] backdrop-blur-sm px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={onGoPublic} className="md:hidden shrink-0 cursor-pointer">
              <BrandLogo size="sm" showWordmark={false} />
            </button>
            <span className="text-xs sm:text-sm font-medium text-[var(--ts-ink)] truncate">
              {workspace.name}
              {workspace.isDemoEnvironment ? ' · Demo Environment' : ''}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--ts-border)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-[var(--ts-accent-text)]" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[var(--ts-accent-text)]" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound feedback' : 'Enable sound feedback'}
              title={soundEnabled ? 'Sound feedback on' : 'Sound feedback off'}
              className="p-2 rounded-md text-[var(--ts-ink)]/85 hover:bg-[var(--ts-hover)] min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-[var(--ts-accent-text)]" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              aria-label="Open settings"
              className={`md:hidden p-2 rounded-md min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[var(--ts-accent)] text-[var(--ts-accent-on)]'
                  : 'text-[var(--ts-ink)]/85 hover:bg-[var(--ts-hover)]'
              }`}
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="Open contextual help for this page"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] min-h-[40px] cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Help</span>
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 pb-24 md:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile dashboard navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--ts-panel)] border-t border-[var(--ts-border)] grid grid-cols-5 h-16"
      >
        {(
          [
            ['overview', 'Overview', LayoutGrid],
            ['workflows', 'Workflows', GitBranch],
            ['monitor', 'Monitor', Activity],
            ['analysis', 'Analysis', Clock3],
            ['insights', 'Insights', Lightbulb],
          ] as Array<[DashboardTab, string, React.ComponentType<{ className?: string }>]>
        ).map(([id, label, Icon]) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium min-h-[44px] ${
                active ? 'text-[var(--ts-accent-on)] bg-[var(--ts-accent)]' : 'text-[var(--ts-muted)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
