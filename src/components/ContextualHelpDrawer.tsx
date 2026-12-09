import React from 'react';
import { X, HelpCircle } from 'lucide-react';

export type HelpPageKey =
  | 'public'
  | 'overview'
  | 'workflows'
  | 'monitor'
  | 'analysis'
  | 'insights'
  | 'settings';

interface HelpContent {
  title: string;
  whatIsPage: string;
  whatCanIDo: string;
  whatInfoMeans: string;
  whyUseful: string;
  whatNext: string;
}

const HELP_CONTENT: Record<HelpPageKey, HelpContent> = {
  public: {
    title: 'About Time Shadow',
    whatIsPage:
      'This is the public introduction to Time Shadow—a Time Intelligence Layer for AI-powered businesses.',
    whatCanIDo:
      'Explore how Time Shadow separates AI execution time from total operational effort, switch between Light and Dark themes, or sign in to explore the interactive prototype workspace.',
    whatInfoMeans:
      'All examples shown on the landing page are illustrative scenarios demonstrating how fast AI generation often casts a much longer operational shadow of review, waiting, and rework.',
    whyUseful:
      'Understanding the full lifecycle of AI-assisted work helps business owners avoid mistaking quick model execution for overall operational efficiency.',
    whatNext:
      'Click "Get started" to enter the sample workspace (Northstar Creative Studio) or create your own demo workspace.',
  },
  overview: {
    title: 'Overview Guide',
    whatIsPage:
      'This page gives you a calm summary of the time consumed across your tracked AI workflows.',
    whatCanIDo:
      'Review your three headline totals—Total Tracked Time, Tracked Workflows, and Human Effort Recorded—inspect recent activity, or start tracking a workflow.',
    whatInfoMeans:
      'Numbers are calculated directly from recorded workflow events and human activity intervals, never estimated by an AI model.',
    whyUseful:
      'It answers "Where is my business time going?" in under ten seconds without forcing you to read complex charts.',
    whatNext:
      'Select a recent workflow to watch its event timeline, or click "Track a workflow" to run an interactive demonstration.',
  },
  workflows: {
    title: 'Workflows Guide',
    whatIsPage:
      'This page lists every AI-assisted workflow you are observing across your client and internal projects.',
    whatCanIDo:
      'Create a new workflow, review connected event sources, or open any workflow in the live Workflow Monitor.',
    whatInfoMeans:
      'Tracking status shows whether a workflow is Waiting, Recording, Paused, Completed, or Connection unavailable. Measured time reflects the elapsed time across recorded runs.',
    whyUseful:
      'Organising workflows by client project lets you connect operational time directly to business deliverables.',
    whatNext:
      'Click "Open monitor" on AI Campaign Production to run the interactive demo workflow or log live human review steps.',
  },
  monitor: {
    title: 'Workflow Monitor Guide',
    whatIsPage:
      'This screen observes a workflow in real time as lifecycle events arrive with independent timestamps.',
    whatCanIDo:
      'Run the interactive 10-step sample AI workflow, record your own human review/correction/approval timestamps live, or send a custom event to the collector endpoint.',
    whatInfoMeans:
      'Each event stores both the source timestamp (when the step happened) and the receipt timestamp (when Time Shadow recorded it). Simulated runs are clearly labeled "Demo workflow".',
    whyUseful:
      'It proves Time Shadow measures actual timestamps independently rather than asking an AI agent to guess how long it worked.',
    whatNext:
      'Start a new run or click "Run Sample Simulation", watch events appear on the timeline, then inspect the breakdown in Time Analysis.',
  },
  analysis: {
    title: 'Time Analysis Guide',
    whatIsPage:
      'This page separates AI execution, human active effort, waiting time, and rework so you can see how total elapsed duration accumulated.',
    whatCanIDo:
      'Switch between individual task runs or aggregate totals, inspect the chronological swimlane timeline, and review unclassified gaps.',
    whatInfoMeans:
      'Overlapping intervals are merged so human and AI work are never double-counted. Total elapsed time is always end-to-start, never a naive sum of sub-activities.',
    whyUseful:
      'Separating execution from human review and handoff delays reveals the true bottleneck in a workflow.',
    whatNext:
      'Check whether Human Active Time or Waiting Time exceeds AI Execution Time, then visit Business Insights to see what that suggests.',
  },
  insights: {
    title: 'Business Insights Guide',
    whatIsPage:
      'This page translates measured workflow durations—and optional project financial inputs—into plain-language observations across six business decision areas.',
    whatCanIDo:
      'Review evidence-grounded insights, enter project revenue, hourly labour rates, and AI subscription costs, or request a grounded Gemini interpretation of your recorded evidence.',
    whatInfoMeans:
      'Recommendations are strictly tied to recorded measurements. When revenue or rate inputs are missing, Time Shadow refuses to guess profitability.',
    whyUseful:
      'It turns raw timestamps into practical guidance on whether to keep, modify, staff, or price an AI-assisted process.',
    whatNext:
      'Adjust the Project Economics inputs for Holiday Social Campaign to see how measured human effort affects project delivery cost.',
  },
  settings: {
    title: 'Settings & Trust Guide',
    whatIsPage:
      'This page manages your business profile, visual theme, sound feedback, connected event sources, and data privacy controls.',
    whatCanIDo:
      'Switch between Light and Dark modes, toggle tactile & workflow sounds, connect or disconnect supported event sources, export CSV or workspace JSON, reset demo data, or permanently delete recorded workflow data.',
    whatInfoMeans:
      'Time Shadow stores only operational timestamps and minimal metadata—never full client documents or private AI chat transcripts.',
    whyUseful:
      'You stay in complete control of what is observed, how the workspace looks and sounds, and when prototype data is erased.',
    whatNext:
      'Try switching between Light and Dark mode, inspect the Event Collector API status, or review our Privacy & Data Handling documentation.',
  },
};

interface ContextualHelpDrawerProps {
  open: boolean;
  page: HelpPageKey;
  onClose: () => void;
}

export const ContextualHelpDrawer: React.FC<ContextualHelpDrawerProps> = ({ open, page, onClose }) => {
  if (!open) return null;
  const content = HELP_CONTENT[page];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="help-drawer-title">
      <div
        className="fixed inset-0 bg-[var(--ts-backdrop)] backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md bg-[var(--ts-panel)] text-[var(--ts-ink)] border-l border-[var(--ts-border-strong)] h-full overflow-y-auto p-6 sm:p-8 flex flex-col justify-between shadow-2xl">
        <div>
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--ts-border)]">
            <div className="flex items-center gap-2.5">
              <HelpCircle className="w-5 h-5 text-[var(--ts-accent-text)] shrink-0" />
              <h2 id="help-drawer-title" className="font-display text-2xl text-[var(--ts-ink-strong)]">
                {content.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close help panel"
              className="p-2 rounded-md text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] hover:bg-[var(--ts-hover)] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-6 space-y-6 text-sm leading-relaxed">
            <section>
              <h3 className="font-sans text-xs font-semibold tracking-wide text-[var(--ts-accent-text)] mb-1.5">
                1. What is this page?
              </h3>
              <p className="text-[var(--ts-ink)]">{content.whatIsPage}</p>
            </section>

            <section>
              <h3 className="font-sans text-xs font-semibold tracking-wide text-[var(--ts-accent-text)] mb-1.5">
                2. What can I do here?
              </h3>
              <p className="text-[var(--ts-ink)]">{content.whatCanIDo}</p>
            </section>

            <section>
              <h3 className="font-sans text-xs font-semibold tracking-wide text-[var(--ts-accent-text)] mb-1.5">
                3. What does the information mean?
              </h3>
              <p className="text-[var(--ts-ink)]">{content.whatInfoMeans}</p>
            </section>

            <section>
              <h3 className="font-sans text-xs font-semibold tracking-wide text-[var(--ts-accent-text)] mb-1.5">
                4. Why is it useful?
              </h3>
              <p className="text-[var(--ts-ink)]">{content.whyUseful}</p>
            </section>

            <section className="p-4 rounded-lg bg-[var(--ts-contrast-bg)] text-[var(--ts-contrast-ink)] border border-[var(--ts-contrast-border)]">
              <h3 className="font-sans text-xs font-semibold tracking-wide text-[var(--ts-contrast-kicker)] mb-1.5">
                5. What should I do next?
              </h3>
              <p className="text-[var(--ts-contrast-ink-strong)] font-medium">{content.whatNext}</p>
            </section>
          </div>
        </div>

        <div className="pt-6 mt-8 border-t border-[var(--ts-border)] flex items-center justify-between text-xs text-[var(--ts-muted)]">
          <span>Measure first. Interpret second.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] font-medium hover:bg-[var(--ts-accent-hover)] transition-colors cursor-pointer"
          >
            Got it
          </button>
        </div>
      </aside>
    </div>
  );
};
