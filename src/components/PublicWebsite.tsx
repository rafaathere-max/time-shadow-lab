import React, { useState } from 'react';
import { ArrowRight, HelpCircle, Menu, Moon, Sun, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { InfoDocType } from './LegalAndInfoModal';
import type { ThemeMode } from '../utils/theme';

interface PublicWebsiteProps {
  theme: ThemeMode;
  demoLoading?: boolean;
  onToggleTheme: () => void;
  onOpenAuth: (mode: 'signin' | 'signup') => void;
  onQuickDemo: () => void;
  onOpenHelp: () => void;
  onOpenDoc: (doc: InfoDocType) => void;
}

const SIX_DECISIONS = [
  {
    index: '01',
    title: 'Whether to keep using an AI workflow',
    body: 'Compare actual AI execution against human review time, reliability, and repeated rework before committing to a process.',
  },
  {
    index: '02',
    title: 'Whether to replace or modify a workflow',
    body: 'Pinpoint inefficient stages, repeated correction cycles, and handoff bottlenecks where deliverables stall.',
  },
  {
    index: '03',
    title: 'Whether to assign a person to a task',
    body: 'See the real human effort and review frequency required so team schedules reflect actual operational work.',
  },
  {
    index: '04',
    title: 'Whether to automate another part of the business',
    body: 'Identify repetitive manual coordination or pre-check activities consuming significant human hours.',
  },
  {
    index: '05',
    title: 'Whether a client project is profitable',
    body: 'Pair measured human delivery time with project revenue, labour rates, and AI usage costs supplied by you.',
  },
  {
    index: '06',
    title: 'Whether an AI subscription is justified',
    body: 'Weigh recurring tool spending against measurable workflow runs and the human oversight required to finish them.',
  },
];

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  theme,
  demoLoading = false,
  onToggleTheme,
  onOpenAuth,
  onQuickDemo,
  onOpenHelp,
  onOpenDoc,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewView, setPreviewView] = useState<'shadow' | 'agent'>('shadow');

  const scrollTo = (id: string) => {
    setMobileNavOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[var(--ts-canvas)] text-[var(--ts-ink)] transition-colors duration-200">
      {/* Top Navigation Bar — 3-zone contract */}
      <header className="sticky top-0 z-30 bg-[var(--ts-header)] backdrop-blur-sm border-b border-[var(--ts-border)]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0 focus-visible:outline-none">
            <BrandLogo size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--ts-ink)]/80">
            <button
              type="button"
              onClick={() => scrollTo('product')}
              className="hover:text-[var(--ts-ink-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Product
            </button>
            <button
              type="button"
              onClick={() => scrollTo('how-it-works')}
              className="hover:text-[var(--ts-ink-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              How it works
            </button>
            <button
              type="button"
              onClick={() => scrollTo('why-time-shadow')}
              className="hover:text-[var(--ts-ink-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Why Time Shadow
            </button>
            <button
              type="button"
              onClick={() => scrollTo('impact')}
              className="hover:text-[var(--ts-ink-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Impact
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="hover:text-[var(--ts-ink-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-md text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] hover:bg-[var(--ts-hover)] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[var(--ts-accent-text)]" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="Help for this page"
              className="p-2 rounded-md text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] hover:bg-[var(--ts-hover)] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] hover:bg-[var(--ts-accent-hover)] transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              Get started
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-md text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="md:hidden border-t border-[var(--ts-border)] bg-[var(--ts-panel)] px-5 py-4 space-y-2">
            {[
              ['Product', 'product'],
              ['How it works', 'how-it-works'],
              ['Why Time Shadow', 'why-time-shadow'],
              ['Impact', 'impact'],
            ].map(([label, target]) => (
              <button
                key={target}
                type="button"
                onClick={() => scrollTo(target)}
                className="block w-full text-left py-2.5 text-sm font-medium text-[var(--ts-ink)]"
              >
                {label}
              </button>
            ))}
            <div className="pt-2 flex flex-col gap-2 border-t border-[var(--ts-border)]">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenAuth('signin');
                }}
                className="w-full py-2.5 text-sm font-medium border border-[var(--ts-border-strong)] rounded-md text-[var(--ts-ink)]"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenAuth('signup');
                }}
                className="w-full py-2.5 text-sm font-medium bg-[var(--ts-accent)] text-[var(--ts-accent-on)] rounded-md"
              >
                Get started
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-[var(--ts-accent-text)] mb-4">
                Time Intelligence for AI-Powered Businesses · Measure first. Interpret second.
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[52px] leading-[1.08] tracking-tight text-[var(--ts-ink-strong)] mb-6 max-w-xl">
                Your AI gets work done. But where does your business time go?
              </h1>
              <p className="text-base sm:text-lg leading-relaxed text-[var(--ts-ink)]/85 mb-8 max-w-xl">
                Time Shadow helps you understand the actual time and operational effort behind your AI-powered
                workflows. Measure execution, human involvement, delays and rework. Turn those measurements into
                clearer business decisions.
              </p>
              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  disabled={demoLoading}
                  onClick={onQuickDemo}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] hover:bg-[var(--ts-accent-hover)] transition-colors whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer disabled:opacity-70"
                >
                  <span>{demoLoading ? 'Opening prototype...' : 'Get started'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTo('how-it-works')}
                  className="inline-flex items-center justify-center px-5 py-3 text-sm font-medium rounded-md border border-[var(--ts-border-strong)] text-[var(--ts-ink)] hover:bg-[var(--ts-hover)] transition-colors whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
                >
                  Explore how it works
                </button>
              </div>
              <p className="mt-4 text-xs text-[var(--ts-muted)]">
                Explore the interactive Northstar Creative Studio prototype immediately or create your own demo workspace.
              </p>
            </div>

            {/* Refined Product Preview Visual */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 sm:p-7 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--ts-border)]">
                  <div>
                    <p className="text-xs text-[var(--ts-accent-text)]">Illustrative Workflow Observation · Demo Scenario</p>
                    <h2 className="font-display text-xl text-[var(--ts-ink-strong)] mt-0.5">
                      AI Campaign Production — Meridian Retail
                    </h2>
                  </div>
                  <div className="inline-flex items-center p-0.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border)]">
                    <button
                      type="button"
                      onClick={() => setPreviewView('agent')}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                        previewView === 'agent'
                          ? 'bg-[var(--ts-secondary-btn-bg)] text-[var(--ts-secondary-btn-on)]'
                          : 'text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)]'
                      }`}
                    >
                      Agent log only
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewView('shadow')}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                        previewView === 'shadow'
                          ? 'bg-[var(--ts-secondary-btn-bg)] text-[var(--ts-secondary-btn-on)]'
                          : 'text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)]'
                      }`}
                    >
                      Full Time Shadow
                    </button>
                  </div>
                </div>

                {previewView === 'agent' ? (
                  <div className="py-8 space-y-5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm text-[var(--ts-muted)]">Reported AI Agent Runtime</span>
                      <span className="font-mono text-3xl font-medium tabular-nums text-[var(--ts-ink-strong)]">54s</span>
                    </div>
                    <div className="h-4 w-full bg-[var(--ts-inset)] rounded overflow-hidden border border-[var(--ts-border)]">
                      <div className="h-full bg-[var(--ts-chart-ai)]" style={{ width: '5.3%' }} />
                    </div>
                    <p className="text-sm text-[var(--ts-ink)]/85 leading-relaxed">
                      Looking only at model runtime makes this workflow appear finished in under a minute. Switch to{' '}
                      <strong className="font-medium text-[var(--ts-ink-strong)]">Full Time Shadow</strong> to inspect the remaining
                      16 minutes of review, waiting, and revision.
                    </p>
                  </div>
                ) : (
                  <div className="pt-5 space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-[var(--ts-border)]">
                      <div>
                        <p className="text-xs text-[var(--ts-muted)]">Total Elapsed</p>
                        <p className="font-mono text-xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-0.5">17m 04s</p>
                      </div>
                      <div>
                        <p className="text-xs text-[var(--ts-muted)]">AI Execution</p>
                        <p className="font-mono text-xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-0.5">54s</p>
                      </div>
                      <div>
                        <p className="text-xs text-[var(--ts-muted)]">Human Effort</p>
                        <p className="font-mono text-xl font-medium tabular-nums text-[var(--ts-ink-strong)] mt-0.5">10m 52s</p>
                      </div>
                      <div>
                        <p className="text-xs text-[var(--ts-muted)]">Wait &amp; Rework</p>
                        <p className="font-mono text-xl font-medium tabular-nums text-[var(--ts-accent-text)] mt-0.5">7m 26s</p>
                      </div>
                    </div>

                    {/* Horizontal proportional timeline */}
                    <div>
                      <div className="flex items-center justify-between text-xs text-[var(--ts-muted)] mb-2">
                        <span>Measured operational breakdown (09:00:00 — 09:17:04)</span>
                        <span className="font-mono tabular-nums">13 events</span>
                      </div>
                      <div className="h-7 w-full rounded bg-[var(--ts-inset)] flex overflow-hidden border border-[var(--ts-border)]">
                        <div className="bg-[var(--ts-chart-ai)]" style={{ width: '5.3%' }} title="AI Execution: 54s" />
                        <div className="bg-[var(--ts-chart-human)]" style={{ width: '52.5%' }} title="Human Review: 8m 58s" />
                        <div className="bg-[var(--ts-chart-rework)]" style={{ width: '13.3%' }} title="Corrections & Re-run: 2m 16s" />
                        <div className="bg-[var(--ts-chart-wait)]" style={{ width: '28.9%' }} title="Waiting & Handoffs: 4m 56s" />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[var(--ts-ink)]/85">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--ts-chart-ai)] inline-block" /> AI Execution
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--ts-chart-human)] inline-block" /> Human Review
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--ts-chart-rework)] inline-block" /> Rework Cycle
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--ts-chart-wait)] inline-block" /> Waiting
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded bg-[var(--ts-powder-surface)] border border-[var(--ts-border)] text-xs leading-relaxed text-[var(--ts-ink)]">
                      <strong className="font-semibold text-[var(--ts-accent-text)]">Evidence summary:</strong> Human review and
                      revision consumed 12.1× more time than AI generation in this illustrative run.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Problem Section */}
        <section id="product" className="border-t border-[var(--ts-border)] bg-[var(--ts-panel)]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[var(--ts-accent-text)] mb-2">The operational blind spot</p>
                <h2 className="font-display text-3xl sm:text-4xl text-[var(--ts-ink-strong)] leading-tight">
                  AI execution time isn&rsquo;t the whole story.
                </h2>
                <p className="mt-4 text-sm sm:text-base text-[var(--ts-ink)]/80 leading-relaxed">
                  Knowing how fast an AI model generates a draft does not show what it actually cost your team to
                  deliver the finished outcome.
                </p>
              </div>

              <div className="lg:col-span-7 space-y-6">
                {/* Visual Comparison */}
                <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 space-y-5">
                  <div>
                    <div className="flex justify-between text-xs font-medium text-[var(--ts-ink)] mb-1.5">
                      <span>AI Agent Runtime (What tools usually report)</span>
                      <span className="font-mono tabular-nums">0m 54s</span>
                    </div>
                    <div className="h-3.5 w-full bg-[var(--ts-inset)] rounded border border-[var(--ts-border)]">
                      <div className="h-full bg-[var(--ts-chart-ai)] rounded" style={{ width: '5.5%' }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-medium text-[var(--ts-ink)] mb-1.5">
                      <span>Total Workflow Time (What your business actually experiences)</span>
                      <span className="font-mono tabular-nums">17m 04s</span>
                    </div>
                    <div className="h-3.5 w-full bg-[var(--ts-inset)] rounded flex overflow-hidden border border-[var(--ts-border)]">
                      <div className="h-full bg-[var(--ts-chart-ai)]" style={{ width: '5.5%' }} />
                      <div className="h-full bg-[var(--ts-chart-human)]" style={{ width: '64%' }} />
                      <div className="h-full bg-[var(--ts-chart-rework)]" style={{ width: '30.5%' }} />
                    </div>
                  </div>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm text-[var(--ts-ink)]/90 pt-2">
                  <li className="border-t border-[var(--ts-border)] pt-3">An AI agent can complete a draft in seconds.</li>
                  <li className="border-t border-[var(--ts-border)] pt-3">Human review frequently takes much longer.</li>
                  <li className="border-t border-[var(--ts-border)] pt-3">Corrections trigger repeated prompt and edit cycles.</li>
                  <li className="border-t border-[var(--ts-border)] pt-3">Waiting and handoffs silently delay final delivery.</li>
                  <li className="border-t border-[var(--ts-border)] pt-3 sm:col-span-2">
                    AI subscription fees do not automatically translate into business value without operational visibility.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-[var(--ts-border)] bg-[var(--ts-canvas)]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[var(--ts-accent-text)] mb-2">How it works</p>
              <h2 className="font-display text-3xl sm:text-4xl text-[var(--ts-ink-strong)]">
                Measure first. Interpret second.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  num: '01 — Measure',
                  title: 'Capture workflow events and timestamps',
                  desc: 'Time Shadow records independent event timestamps as tasks start, AI executes, humans review, corrections occur, and approvals complete.',
                },
                {
                  num: '02 — Understand',
                  title: 'Analyse execution, human effort, delays and rework',
                  desc: 'Our calculation engine separates active AI runtime, deduplicated human work, pending handoff gaps, and repeated revision cycles.',
                },
                {
                  num: '03 — Make informed decisions',
                  title: 'See where time goes and what deserves attention',
                  desc: 'Review plain-language observations backed strictly by measured evidence so you decide what to keep, refine, or staff.',
                },
              ].map((step) => (
                <div key={step.num} className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 flex flex-col justify-between">
                  <div>
                    <p className="font-mono text-xs font-medium text-[var(--ts-accent-text)] mb-3">{step.num}</p>
                    <h3 className="font-display text-xl text-[var(--ts-ink-strong)] mb-2.5">{step.title}</h3>
                    <p className="text-sm text-[var(--ts-ink)]/80 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* What Time Shadow Helps You Understand — Six Business Decisions */}
        <section className="border-t border-[var(--ts-border)] bg-[var(--ts-panel)]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[var(--ts-accent-text)] mb-2">What Time Shadow helps you understand</p>
              <h2 className="font-display text-3xl sm:text-4xl text-[var(--ts-ink-strong)]">
                Six practical decisions grounded in operational evidence.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[var(--ts-ink)]/80">
                Time Shadow presents measured facts and structured context—leaving final business judgment in your hands.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
              {SIX_DECISIONS.map((item) => (
                <div key={item.index} className="border-t border-[var(--ts-border-strong)] pt-5">
                  <p className="font-mono text-xs font-medium text-[var(--ts-accent-text)] mb-2">{item.index}</p>
                  <h3 className="font-display text-xl text-[var(--ts-ink-strong)] mb-2">{item.title}</h3>
                  <p className="text-sm text-[var(--ts-ink)]/80 leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why Time Shadow? */}
        <section id="why-time-shadow" className="border-t border-[var(--ts-border)] bg-[var(--ts-canvas)]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-4">
                <p className="text-xs font-medium text-[var(--ts-accent-text)] mb-2">Why Time Shadow</p>
                <h2 className="font-display text-3xl sm:text-4xl text-[var(--ts-ink-strong)]">
                  Built for clarity, not telemetry noise.
                </h2>
              </div>
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {[
                  ['Independent time measurement', 'Records actual event timestamps instead of asking AI agents to estimate their own duration.'],
                  ['Human effort visibility', 'Tracks reviews, corrections, and approvals separately from automated execution.'],
                  ['Workflow-level analysis', 'Follows an entire operational deliverable from initial start to final sign-off.'],
                  ['Evidence-based insights', 'Highlights only patterns backed by recorded workflow runs and explicit calculations.'],
                  ['Business-oriented interpretation', 'Designed for agency and business owners without requiring engineering knowledge.'],
                  ['Understanding before optimisation', 'Reveals where time is truly spent before you rewrite prompts or change tools.'],
                ].map(([title, desc]) => (
                  <div key={title} className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-5">
                    <h3 className="font-sans text-base font-semibold text-[var(--ts-ink-strong)] mb-1.5">{title}</h3>
                    <p className="text-sm text-[var(--ts-ink)]/80 leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Impact Section — Theme-aware high-contrast band */}
        <section id="impact" className="border-t border-[var(--ts-border)] bg-[var(--ts-contrast-bg)] text-[var(--ts-contrast-ink)]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6">
                <p className="text-xs font-semibold text-[var(--ts-contrast-kicker)] mb-2">Intended impact</p>
                <h2 className="font-display text-3xl sm:text-4xl text-[var(--ts-contrast-ink-strong)] mb-4">
                  Make invisible work visible.
                </h2>
                <p className="text-sm sm:text-base text-[var(--ts-contrast-ink)]/85 leading-relaxed mb-7">
                  When the true time behind AI-assisted work becomes observable, teams gain realistic expectations,
                  clearer project costing, and calmer operational decisions.
                </p>
                <button
                  type="button"
                  disabled={demoLoading}
                  onClick={onQuickDemo}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] hover:bg-[var(--ts-accent-hover)] transition-colors cursor-pointer min-h-[44px] disabled:opacity-70"
                >
                  <span>{demoLoading ? 'Opening prototype...' : 'Explore the live prototype'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  'Better visibility into operational time',
                  'More informed AI adoption decisions',
                  'Better understanding of human involvement',
                  'More transparent project costing',
                  'Identification of potential inefficiencies',
                  'More thoughtful allocation of business resources',
                ].map((point) => (
                  <div
                    key={point}
                    className="p-4 rounded-md border border-[var(--ts-contrast-border)] bg-[var(--ts-contrast-card)] text-sm font-medium text-[var(--ts-contrast-ink-strong)]"
                  >
                    {point}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Complete Professional Footer */}
      <footer className="border-t border-[var(--ts-border)] bg-[var(--ts-footer)] text-[var(--ts-ink)]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[var(--ts-border)]">
            <div className="md:col-span-4 space-y-3">
              <BrandLogo size="md" />
              <p className="text-sm text-[var(--ts-ink)]/80 leading-relaxed max-w-xs">
                Time Intelligence for AI-powered businesses. See where your business time goes by measuring execution,
                human effort, waiting, and rework.
              </p>
              <p className="text-xs text-[var(--ts-muted)]">
                Demo contact: <button type="button" onClick={() => onOpenDoc('contact')} className="underline hover:text-[var(--ts-ink-strong)] cursor-pointer">hello@timeshadow.example</button>
              </p>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-sm">
              <h3 className="font-semibold text-xs tracking-wide text-[var(--ts-muted)] mb-3">Product</h3>
              <button type="button" onClick={() => scrollTo('top')} className="block text-left hover:underline cursor-pointer">Overview</button>
              <button type="button" onClick={() => scrollTo('how-it-works')} className="block text-left hover:underline cursor-pointer">How it works</button>
              <button type="button" onClick={onQuickDemo} className="block text-left hover:underline cursor-pointer">Features</button>
              <button type="button" onClick={onQuickDemo} className="block text-left hover:underline cursor-pointer">Business insights</button>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-sm">
              <h3 className="font-semibold text-xs tracking-wide text-[var(--ts-muted)] mb-3">Company</h3>
              <button type="button" onClick={() => onOpenDoc('about')} className="block text-left hover:underline cursor-pointer">About Time Shadow</button>
              <button type="button" onClick={() => onOpenDoc('mission')} className="block text-left hover:underline cursor-pointer">Our mission</button>
              <button type="button" onClick={() => scrollTo('impact')} className="block text-left hover:underline cursor-pointer">Impact</button>
              <button type="button" onClick={() => scrollTo('why-time-shadow')} className="block text-left hover:underline cursor-pointer">Why us</button>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-sm">
              <h3 className="font-semibold text-xs tracking-wide text-[var(--ts-muted)] mb-3">Resources</h3>
              <button type="button" onClick={() => onOpenDoc('help-centre')} className="block text-left hover:underline cursor-pointer">Help centre</button>
              <button type="button" onClick={() => onOpenDoc('faq')} className="block text-left hover:underline cursor-pointer">Frequently asked questions</button>
              <button type="button" onClick={() => onOpenDoc('contact')} className="block text-left hover:underline cursor-pointer">Contact</button>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-sm">
              <h3 className="font-semibold text-xs tracking-wide text-[var(--ts-muted)] mb-3">Legal</h3>
              <button type="button" onClick={() => onOpenDoc('privacy')} className="block text-left hover:underline cursor-pointer">Privacy policy</button>
              <button type="button" onClick={() => onOpenDoc('terms')} className="block text-left hover:underline cursor-pointer">Terms of service</button>
              <button type="button" onClick={() => onOpenDoc('cookies')} className="block text-left hover:underline cursor-pointer">Cookie policy</button>
              <button type="button" onClick={() => onOpenDoc('data-handling')} className="block text-left hover:underline cursor-pointer">Data handling</button>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--ts-muted)]">
            <p>&copy; 2026 Time Shadow Prototype. Demonstration environment — sample records are illustrative.</p>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => onOpenDoc('about')} className="hover:text-[var(--ts-ink-strong)] cursor-pointer">
                LinkedIn (Prototype)
              </button>
              <button type="button" onClick={() => onOpenDoc('about')} className="hover:text-[var(--ts-ink-strong)] cursor-pointer">
                X (Prototype)
              </button>
              <button type="button" onClick={() => onOpenDoc('data-handling')} className="hover:text-[var(--ts-ink-strong)] cursor-pointer">
                Architecture
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
