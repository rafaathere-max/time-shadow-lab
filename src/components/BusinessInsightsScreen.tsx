import React, { useState } from 'react';
import { Sparkles, Check } from 'lucide-react';
import { type BusinessInsight, type Project } from '../shared/timeEngine';
import { apiFetch } from '../utils/apiClient';

interface BusinessInsightsScreenProps {
  workspaceId: string;
  projects: Project[];
  insights: BusinessInsight[];
  onSnapshotUpdate: (snapshot: unknown) => void;
}

interface AiInterpretationResult {
  interpretedAt: string;
  interpretation: {
    executiveSummary?: string;
    keyFindings?: Array<{ title: string; observation: string; recommendation: string }>;
    dataLimitations?: string;
  };
}

export const BusinessInsightsScreen: React.FC<BusinessInsightsScreenProps> = ({
  workspaceId,
  projects,
  insights,
  onSnapshotUpdate,
}) => {
  const primaryProject = projects[0];
  const [selectedProjectId, setSelectedProjectId] = useState(primaryProject?.id ?? '');
  const activeProj = projects.find((p) => p.id === selectedProjectId) ?? primaryProject;

  const [revenue, setRevenue] = useState(String(activeProj?.estimatedRevenue ?? ''));
  const [hourlyRate, setHourlyRate] = useState(String(activeProj?.hourlyLabourRate ?? ''));
  const [aiSubCost, setAiSubCost] = useState(String(activeProj?.monthlyAiSubscriptionCost ?? ''));
  const [savingEcon, setSavingEcon] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiInterpretationResult | null>(null);

  React.useEffect(() => {
    if (activeProj) {
      setRevenue(activeProj.estimatedRevenue !== undefined ? String(activeProj.estimatedRevenue) : '');
      setHourlyRate(activeProj.hourlyLabourRate !== undefined ? String(activeProj.hourlyLabourRate) : '');
      setAiSubCost(
        activeProj.monthlyAiSubscriptionCost !== undefined ? String(activeProj.monthlyAiSubscriptionCost) : ''
      );
    }
  }, [activeProj?.id]);

  const handleSaveEconomics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProj) return;
    setSavingEcon(true);
    setSavedNotice(false);
    try {
      const res = await apiFetch(`/api/projects/${activeProj.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estimatedRevenue: revenue === '' ? 0 : Number(revenue),
          hourlyLabourRate: hourlyRate === '' ? 0 : Number(hourlyRate),
          monthlyAiSubscriptionCost: aiSubCost === '' ? 0 : Number(aiSubCost),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        onSnapshotUpdate(data);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2200);
      }
    } finally {
      setSavingEcon(false);
    }
  };

  const handleAiInterpret = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiFetch('/api/insights/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate AI interpretation.');
      }
      setAiResult(data);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to interpret data.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[var(--ts-ink-strong)]">Business Insights</h1>
          <p className="text-sm text-[var(--ts-muted)] mt-1">
            Evidence-based observations across six business decision areas. Time Shadow informs decisions; you decide.
          </p>
        </div>
        <button
          type="button"
          disabled={aiLoading || insights.length === 0}
          onClick={handleAiInterpret}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] transition-colors whitespace-nowrap shrink-0 min-h-[44px] disabled:opacity-50 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>{aiLoading ? 'Interpreting evidence...' : 'Interpret measured evidence'}</span>
        </button>
      </div>

      {/* Optional AI Interpretation Output */}
      {aiError && (
        <div className="p-4 rounded-lg bg-[var(--ts-accent-soft)] border border-[var(--ts-accent-border)] text-xs text-[var(--ts-ink-strong)]">
          <strong>AI Interpretation unavailable:</strong> {aiError}
        </div>
      )}

      {aiResult && (
        <div className="bg-[var(--ts-contrast-bg)] text-[var(--ts-contrast-ink)] border border-[var(--ts-contrast-border)] rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl text-[var(--ts-contrast-ink-strong)]">AI Interpretation of Recorded Evidence</h2>
            <span className="text-xs text-[var(--ts-contrast-muted)]">
              Grounded strictly in server-measured timestamps · {new Date(aiResult.interpretedAt).toLocaleTimeString()}
            </span>
          </div>
          {aiResult.interpretation.executiveSummary && (
            <p className="text-sm text-[var(--ts-contrast-ink)] leading-relaxed">{aiResult.interpretation.executiveSummary}</p>
          )}
          {aiResult.interpretation.keyFindings && aiResult.interpretation.keyFindings.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {aiResult.interpretation.keyFindings.map((f, i) => (
                <div key={i} className="p-4 rounded-md bg-[var(--ts-contrast-card)] border border-[var(--ts-contrast-border)] text-xs space-y-1.5">
                  <p className="font-semibold text-sm text-[var(--ts-contrast-ink-strong)]">{f.title}</p>
                  <p className="text-[var(--ts-contrast-ink)]/90">{f.observation}</p>
                  <p className="text-[var(--ts-contrast-kicker)]">
                    <strong>Next step:</strong> {f.recommendation}
                  </p>
                </div>
              ))}
            </div>
          )}
          {aiResult.interpretation.dataLimitations && (
            <p className="text-xs text-[var(--ts-contrast-muted)] pt-2 border-t border-[var(--ts-contrast-border)]">
              Note: {aiResult.interpretation.dataLimitations}
            </p>
          )}
        </div>
      )}

      {/* Insight Cards */}
      {insights.length === 0 ? (
        <div className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-10 text-center">
          <h2 className="font-display text-2xl text-[var(--ts-ink-strong)] mb-2">Insufficient recorded data</h2>
          <p className="text-sm text-[var(--ts-muted)]">
            Time Shadow never generates recommendations without supporting measurements. Run a sample or live workflow
            first.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {insights.map((ins) => (
            <article
              key={ins.id}
              className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--ts-accent-text)] font-medium">{ins.decisionTitle}</span>
                  <span className="text-[var(--ts-muted)]">
                    {ins.hasSufficientData ? 'Evidence recorded' : 'Needs financial inputs'}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-xl text-[var(--ts-ink-strong)] leading-snug">{ins.observed}</h2>
                </div>

                <div className="p-3.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border)] space-y-1">
                  <p className="text-[11px] font-semibold text-[var(--ts-muted)]">Supporting measurements</p>
                  <ul className="space-y-1 text-xs font-mono text-[var(--ts-ink)]">
                    {ins.supportingMeasurements.map((m, idx) => (
                      <li key={idx}>· {m}</li>
                    ))}
                  </ul>
                </div>

                <div className="text-xs leading-relaxed text-[var(--ts-ink)]/90 space-y-2">
                  <p>
                    <strong className="text-[var(--ts-ink-strong)]">Why it matters:</strong> {ins.whyItMatters}
                  </p>
                  <p>
                    <strong className="text-[var(--ts-ink-strong)]">Possible next step:</strong> {ins.possibleNextStep}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Project Economics & Subscription Inputs (Decisions 5 & 6) */}
      {activeProj && (
        <form
          onSubmit={handleSaveEconomics}
          className="bg-[var(--ts-card)] border border-[var(--ts-border)] rounded-lg p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl text-[var(--ts-ink-strong)]">Project Economics &amp; AI Cost Inputs</h2>
              <p className="text-xs text-[var(--ts-muted)] mt-0.5">
                Time data alone cannot establish profitability. Supply illustrative or actual figures below.
              </p>
            </div>
            <select
              aria-label="Select project for financial inputs"
              value={activeProj.id}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-xs font-medium text-[var(--ts-ink)]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.clientName})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Project Revenue ($)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={revenue}
                onChange={(e) => setRevenue(e.target.value)}
                placeholder="e.g. 2400"
                className="w-full px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] font-mono tabular-nums focus:outline-none focus:border-[var(--ts-focus)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Human Hourly Rate ($/hr)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                placeholder="e.g. 65"
                className="w-full px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] font-mono tabular-nums focus:outline-none focus:border-[var(--ts-focus)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Monthly AI Subscription ($)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={aiSubCost}
                onChange={(e) => setAiSubCost(e.target.value)}
                placeholder="e.g. 80"
                className="w-full px-3 py-2 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] font-mono tabular-nums focus:outline-none focus:border-[var(--ts-focus)]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-[var(--ts-muted)]">
              {savedNotice ? (
                <span className="inline-flex items-center gap-1 text-[var(--ts-accent-text)] font-medium">
                  <Check className="w-3.5 h-3.5" /> Inputs saved and insights recalculated
                </span>
              ) : (
                'Demo figures are clearly labeled as illustrative.'
              )}
            </span>
            <button
              type="submit"
              disabled={savingEcon}
              className="px-4 py-2 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-xs font-medium hover:bg-[var(--ts-accent-hover)] cursor-pointer"
            >
              {savingEcon ? 'Updating...' : 'Recalculate insights'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
