import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { apiFetch } from '../utils/apiClient';

interface OnboardingFlowProps {
  workspaceId: string;
  initialBusinessName: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  onComplete: (snapshot: unknown) => void;
}

const CATEGORIES = [
  'Digital & Marketing Agency',
  'Solo Entrepreneur / Consulting',
  'E-commerce & Retail Studio',
  'Operations & Back-Office',
  'Other AI-Powered Business',
];

const AI_ACTIVITIES = [
  'Marketing and content',
  'Research and reporting',
  'Customer support',
  'Sales and lead generation',
  'Administration',
  'Other',
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  workspaceId,
  initialBusinessName,
  userId,
  userEmail,
  userName,
  onComplete,
}) => {
  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState(initialBusinessName || '');
  const [businessCategory, setBusinessCategory] = useState(CATEGORIES[0]);
  const [businessSize, setBusinessSize] = useState('');
  const [selectedActivities, setSelectedActivities] = useState<string[]>(['Marketing and content']);
  const [seedSampleData, setSeedSampleData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleActivity = (act: string) => {
    setSelectedActivities((prev) =>
      prev.includes(act) ? prev.filter((a) => a !== act) : [...prev, act]
    );
  };

  const finishOnboarding = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/workspace/${workspaceId}/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: businessName.trim() || initialBusinessName || 'My Workspace',
          businessCategory,
          businessSize,
          aiActivities: selectedActivities,
          seedSampleData,
          userId,
          userEmail,
          userName,
        }),
      });
      let data: { error?: string } | null = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (!res.ok || !data) {
        throw new Error(data?.error || 'Could not save onboarding settings.');
      }
      onComplete(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to finish setup.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--ts-canvas)] text-[var(--ts-ink)] flex flex-col justify-between p-5 sm:p-8">
      <div className="max-w-xl w-full mx-auto flex items-center justify-between pt-2">
        <BrandLogo size="md" />
        <span className="font-mono text-xs text-[var(--ts-accent-text)] tabular-nums">Step {step} of 5</span>
      </div>

      <div className="max-w-xl w-full mx-auto my-8 bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 sm:p-10 shadow-xl">
        {/* Progress bar */}
        <div className="h-1.5 w-full bg-[var(--ts-inset)] rounded mb-8 overflow-hidden">
          <div
            className="h-full bg-[var(--ts-accent)] transition-all duration-200"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-md bg-[var(--ts-accent-soft)] border border-[var(--ts-accent-border)] text-xs text-[var(--ts-ink-strong)]">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <p className="text-xs font-medium text-[var(--ts-accent-text)]">Welcome to Time Shadow</p>
            <h1 className="font-display text-3xl sm:text-4xl text-[var(--ts-ink-strong)]">
              Let&rsquo;s understand how your business uses AI.
            </h1>
            <p className="text-sm sm:text-base text-[var(--ts-ink)]/80 leading-relaxed">
              In a few quick steps, we&rsquo;ll set up your workspace so you can measure where AI execution ends and
              where human effort, waiting, and rework begin.
            </p>
            <div className="pt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={finishOnboarding}
                className="text-xs text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] underline cursor-pointer"
              >
                Skip setup
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer min-h-[44px]"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <p className="text-xs font-medium text-[var(--ts-accent-text)]">Business information</p>
            <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">Tell us about your business.</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1.5">Business name</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Northstar Creative Studio"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70 focus:outline-none focus:border-[var(--ts-focus)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1.5">Business category</label>
                <select
                  value={businessCategory}
                  onChange={(e) => setBusinessCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] focus:outline-none focus:border-[var(--ts-focus)]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1.5">
                  Business size <span className="text-[var(--ts-muted)] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={businessSize}
                  onChange={(e) => setBusinessSize(e.target.value)}
                  placeholder="e.g. Solo founder, or 5–15 team members"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70 focus:outline-none focus:border-[var(--ts-focus)]"
                />
              </div>
            </div>
            <div className="pt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-sm text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer min-h-[44px]"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <p className="text-xs font-medium text-[var(--ts-accent-text)]">AI usage</p>
            <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">
              Which AI-assisted activities does your business run?
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AI_ACTIVITIES.map((act) => {
                const active = selectedActivities.includes(act);
                return (
                  <button
                    key={act}
                    type="button"
                    onClick={() => toggleActivity(act)}
                    className={`p-3 rounded-md border text-left text-sm flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--ts-accent-soft)] border-[var(--ts-accent-border)] text-[var(--ts-ink-strong)] font-medium'
                        : 'bg-[var(--ts-inset)] border-[var(--ts-border)] text-[var(--ts-ink)]/80 hover:border-[var(--ts-border-strong)]'
                    }`}
                  >
                    <span>{act}</span>
                    {active && <Check className="w-4 h-4 text-[var(--ts-accent-text)] shrink-0" />}
                  </button>
                );
              })}
            </div>
            <div className="pt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-sm text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer min-h-[44px]"
              >
                <span>Create workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <p className="text-xs font-medium text-[var(--ts-accent-text)]">Workspace creation</p>
            <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">
              {businessName.trim() || initialBusinessName || 'Your Workspace'}
            </h2>
            <p className="text-sm text-[var(--ts-ink)]/80 leading-relaxed">
              Your demonstration workspace is ready. Would you like to pre-load an illustrative sample workflow
              (Meridian Retail social campaign) so you can explore Time Analysis and Insights immediately?
            </p>
            <label className="flex items-start gap-3 p-4 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border)] cursor-pointer">
              <input
                type="checkbox"
                checked={seedSampleData}
                onChange={(e) => setSeedSampleData(e.target.checked)}
                className="mt-1 accent-[var(--ts-accent)]"
              />
              <span className="text-sm">
                <strong className="block font-medium text-[var(--ts-ink-strong)]">Include illustrative demonstration workflow</strong>
                <span className="text-xs text-[var(--ts-muted)]">
                  Clearly labeled as demo data; you can delete or reset it anytime in Settings.
                </span>
              </span>
            </label>
            <div className="pt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="text-sm text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(5)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer min-h-[44px]"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <p className="text-xs font-medium text-[var(--ts-accent-text)]">How to begin tracking</p>
            <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">Observe events, then interpret.</h2>
            <div className="space-y-3 text-sm text-[var(--ts-ink)]/85 leading-relaxed">
              <p>
                1. Open <strong className="text-[var(--ts-ink-strong)]">Workflows</strong> to create a workflow or launch an interactive sample AI workflow.
              </p>
              <p>
                2. In the <strong className="text-[var(--ts-ink-strong)]">Workflow Monitor</strong>, watch AI execution timestamps arrive alongside live human
                review, correction, and approval controls.
              </p>
              <p>
                3. Visit <strong className="text-[var(--ts-ink-strong)]">Time Analysis</strong> and <strong className="text-[var(--ts-ink-strong)]">Business Insights</strong> to see how elapsed time
                breaks down and what it means for your business.
              </p>
            </div>
            <div className="pt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="text-sm text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={finishOnboarding}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer min-h-[44px] disabled:opacity-60"
              >
                <span>{saving ? 'Opening workspace...' : 'Enter Overview'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="max-w-xl w-full mx-auto text-center text-xs text-[var(--ts-muted)]">
        Measure first. Interpret second.
      </p>
    </div>
  );
};
