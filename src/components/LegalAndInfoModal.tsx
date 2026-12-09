import React from 'react';
import { X } from 'lucide-react';

export type InfoDocType =
  | 'privacy'
  | 'terms'
  | 'cookies'
  | 'data-handling'
  | 'about'
  | 'mission'
  | 'help-centre'
  | 'faq'
  | 'contact';

interface LegalAndInfoModalProps {
  doc: InfoDocType | null;
  onClose: () => void;
  onSwitchDoc: (doc: InfoDocType) => void;
}

export const LegalAndInfoModal: React.FC<LegalAndInfoModalProps> = ({ doc, onClose, onSwitchDoc }) => {
  if (!doc) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-[var(--ts-backdrop)] backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-3xl max-h-[88vh] bg-[var(--ts-panel)] text-[var(--ts-ink)] border border-[var(--ts-border-strong)] rounded-lg shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[var(--ts-border)] bg-[var(--ts-inset)]">
          <div className="flex items-center gap-2 overflow-x-auto">
            {(
              [
                ['privacy', 'Privacy Policy'],
                ['terms', 'Terms of Service'],
                ['cookies', 'Cookie Policy'],
                ['data-handling', 'Data Handling'],
                ['about', 'About'],
                ['faq', 'FAQ'],
                ['contact', 'Contact'],
              ] as Array<[InfoDocType, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onSwitchDoc(key)}
                className={`text-xs font-medium px-2.5 py-1.5 rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  doc === key || (doc === 'mission' && key === 'about') || (doc === 'help-centre' && key === 'faq')
                    ? 'bg-[var(--ts-accent)] text-[var(--ts-accent-on)]'
                    : 'text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] hover:bg-[var(--ts-hover)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document"
            className="p-2 rounded-md text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] hover:bg-[var(--ts-hover)] min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 overflow-y-auto space-y-5 text-sm leading-relaxed text-[var(--ts-ink)]">
          {doc === 'privacy' && (
            <>
              <div className="pb-3 border-b border-[var(--ts-border)]">
                <p className="text-xs text-[var(--ts-accent-text)] mb-1">Prototype Draft — Requires legal review before commercial launch</p>
                <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">Privacy Policy</h2>
              </div>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">1. Information collected</h3>
                <p className="text-[var(--ts-ink)]/90">Time Shadow is built around data minimisation. In this prototype, we store only your workspace profile (business name, category, optional team size), demo account name/email, project financial parameters you choose to enter, and workflow lifecycle timestamps.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">2. Workflow event data</h3>
                <p className="text-[var(--ts-ink)]/90">Workflow events record event identifiers, event types (such as execution_started or review_completed), source timestamps, server receipt timestamps, and short operational labels. Time Shadow does not collect or store full client conversations, prompt transcripts, or private business documents.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">3. Account information</h3>
                <p className="text-[var(--ts-ink)]/90">The prototype includes a fictional sample account (demo@timeshadow.example) and allows creating local prototype accounts without sending verification emails. Do not enter sensitive production passwords.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">4. How collected information is used</h3>
                <p className="text-[var(--ts-ink)]/90">Recorded timestamps are processed deterministically by our calculation engine to compute AI execution duration, human active effort, waiting intervals, rework cycles, and total elapsed time.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">5. Data storage</h3>
                <p className="text-[var(--ts-ink)]/90">In this MVP prototype, workspace records are persisted locally on the application server in a workspace JSON store and session identifiers are stored in browser localStorage. Future commercial releases are intended to use encrypted cloud database storage with tenant isolation.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">6. Third-party integrations</h3>
                <p className="text-[var(--ts-ink)]/90">No external third-party SaaS platforms (such as Zapier, Make, or n8n) are connected by default. Only the local Demo Workflow Simulator, Human Activity Tracker, and REST Event Collector endpoint are active in this prototype.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">7. AI-assisted analysis</h3>
                <p className="text-[var(--ts-ink)]/90">When you request AI interpretation on the Business Insights screen, only aggregated numeric duration summaries and project financial figures are sent server-side to Gemini to generate plain-language commentary. AI models are never asked to invent missing measurements.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">8. Data retention</h3>
                <p className="text-[var(--ts-ink)]/90">Prototype records remain in the local demonstration store until you reset the workspace or delete your workflow data.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">9. User rights and deletion</h3>
                <p className="text-[var(--ts-ink)]/90">You can export your workspace records, disconnect event sources, reset to sample data, or permanently delete all recorded workflow and event data at any time from Settings.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">10. Security practices</h3>
                <p className="text-[var(--ts-ink)]/90">Server-side endpoints validate event payloads and keep API credentials strictly on the server. Because this is an uncertified hackathon prototype, no regulatory compliance (such as SOC 2 or GDPR certification) is claimed.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">11. Contact information</h3>
                <p className="text-[var(--ts-ink)]/90">Demo contact address (not a monitored commercial inbox): hello@timeshadow.example</p>
              </section>
            </>
          )}

          {doc === 'terms' && (
            <>
              <div className="pb-3 border-b border-[var(--ts-border)]">
                <p className="text-xs text-[var(--ts-accent-text)] mb-1">Prototype Draft — Requires legal review before commercial launch</p>
                <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">Terms of Service</h2>
              </div>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">1. Product purpose</h3>
                <p className="text-[var(--ts-ink)]/90">Time Shadow provides visibility into operational time across AI-assisted workflows. It does not manage workflows, execute external business actions, or provide financial or legal advice.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">2. Demo limitations</h3>
                <p className="text-[var(--ts-ink)]/90">This application is a functional MVP prototype. Sample company data (Northstar Creative Studio / Meridian Retail) is illustrative and fictional.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">3. User responsibilities</h3>
                <p className="text-[var(--ts-ink)]/90">You remain responsible for all operational, staffing, pricing, and software purchasing decisions made using measurements displayed by Time Shadow.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">4. Data accuracy limitations</h3>
                <p className="text-[var(--ts-ink)]/90">Time calculations depend on accurate event timestamps and human activity logging. Unrecorded manual tasks or missing boundary events appear as unclassified time rather than inferred labour.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">5. Third-party integration limitations</h3>
                <p className="text-[var(--ts-ink)]/90">Planned external connectors are displayed for architectural clarity only and are not active in this prototype.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">6. Intellectual property</h3>
                <p className="text-[var(--ts-ink)]/90">The Time Shadow name, interface design, and calculation engine are presented for prototype evaluation.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">7. Liability limitations</h3>
                <p className="text-[var(--ts-ink)]/90">Provided &ldquo;as is&rdquo; for demonstration without warranties of commercial availability, guaranteed savings, or profitability.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">8. Contact details</h3>
                <p className="text-[var(--ts-ink)]/90">Demo contact address: hello@timeshadow.example</p>
              </section>
            </>
          )}

          {doc === 'cookies' && (
            <>
              <div className="pb-3 border-b border-[var(--ts-border)]">
                <p className="text-xs text-[var(--ts-accent-text)] mb-1">Prototype Draft — Essential storage disclosure</p>
                <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">Cookie &amp; Local Storage Policy</h2>
              </div>
              <p className="text-[var(--ts-ink)]/90">Time Shadow does not use third-party advertising trackers or marketing analytics cookies in this prototype.</p>
              <section>
                <h3 className="font-semibold text-[var(--ts-ink-strong)] mb-1">Essential browser storage used</h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[var(--ts-ink)]/90">
                  <li><strong className="text-[var(--ts-ink-strong)]">timeshadow_user_id</strong> (localStorage): Keeps you signed into your active demo or prototype workspace across page refreshes.</li>
                  <li><strong className="text-[var(--ts-ink-strong)]">timeshadow_theme</strong> (localStorage): Remembers your preferred Light Mode or Dark Mode visual theme.</li>
                  <li><strong className="text-[var(--ts-ink-strong)]">timeshadow_sound_enabled</strong> (localStorage): Remembers whether subtle Web Audio interaction tones are switched on or off.</li>
                </ul>
              </section>
              <p className="text-[var(--ts-ink)]/90">You can clear these entries at any time by signing out or clearing browser site data.</p>
            </>
          )}

          {doc === 'data-handling' && (
            <>
              <div className="pb-3 border-b border-[var(--ts-border)]">
                <p className="text-xs text-[var(--ts-accent-text)] mb-1">Architecture &amp; Measurement Integrity</p>
                <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">Data Handling Principles</h2>
              </div>
              <p className="text-[var(--ts-ink)]/90">Time Shadow enforces a strict boundary between observation and interpretation:</p>
              <ul className="list-disc pl-5 space-y-2 text-[var(--ts-ink)]/90">
                <li><strong className="text-[var(--ts-ink-strong)]">Metadata over content:</strong> Events store timestamps and short stage labels rather than full client deliverables or chat logs.</li>
                <li><strong className="text-[var(--ts-ink-strong)]">Independent receipt timestamps:</strong> Every event arriving at <code className="font-mono text-xs bg-[var(--ts-inset)] px-1.5 py-0.5 rounded text-[var(--ts-accent-text)]">/api/events</code> receives a server-side <code className="font-mono text-xs bg-[var(--ts-inset)] px-1.5 py-0.5 rounded text-[var(--ts-accent-text)]">received_timestamp</code> alongside any <code className="font-mono text-xs bg-[var(--ts-inset)] px-1.5 py-0.5 rounded text-[var(--ts-accent-text)]">source_timestamp</code>.</li>
                <li><strong className="text-[var(--ts-ink-strong)]">No silent fabrication:</strong> Missing boundaries or unclosed intervals are reported explicitly as partial or unclassified time.</li>
                <li><strong className="text-[var(--ts-ink-strong)]">One-click deletion:</strong> Workspace owners can delete all recorded runs and events directly in Settings.</li>
              </ul>
            </>
          )}

          {(doc === 'about' || doc === 'mission') && (
            <>
              <div className="pb-3 border-b border-[var(--ts-border)]">
                <p className="text-xs text-[var(--ts-accent-text)] mb-1">Product Identity</p>
                <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">About Time Shadow &amp; Our Mission</h2>
              </div>
              <p className="text-[var(--ts-ink)]/90">Businesses adopt AI tools expecting immediate speed. Yet knowing an AI model finished in 30 seconds hides what actually happened across the workday: waiting for review, correcting brand tone, re-running prompts, and coordinating final sign-off.</p>
              <p className="text-[var(--ts-ink)]/90">Our mission is simple: <strong className="text-[var(--ts-ink-strong)]">Measure first. Interpret second.</strong> Time Shadow makes the operational shadow behind AI-assisted work visible so non-technical business owners can decide where AI genuinely helps and where human effort or workflow redesign is needed.</p>
            </>
          )}

          {(doc === 'help-centre' || doc === 'faq') && (
            <>
              <div className="pb-3 border-b border-[var(--ts-border)]">
                <p className="text-xs text-[var(--ts-accent-text)] mb-1">Help Centre</p>
                <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">Frequently Asked Questions</h2>
              </div>
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold text-[var(--ts-ink-strong)]">Does Time Shadow ask the AI how long a task took?</h3>
                  <p className="text-[var(--ts-ink)]/85">No. Time Shadow independently records event timestamps as stages begin and complete. AI is only used optionally on the Business Insights page to help explain already-measured numbers.</p>
                </div>
                <div>
                  <h3 className="font-semibold text-[var(--ts-ink-strong)]">Why does total elapsed time differ from the sum of AI and human time?</h3>
                  <p className="text-[var(--ts-ink)]/85">Activities can overlap, and workflows often spend time waiting between handoffs. Time Shadow merges overlapping intervals before summing active effort and measures elapsed time strictly from task start to completion.</p>
                </div>
                <div>
                  <h3 className="font-semibold text-[var(--ts-ink-strong)]">Are external tools like Zapier or Make already connected?</h3>
                  <p className="text-[var(--ts-ink)]/85">Not in this prototype. You can explore the interactive Demo Workflow Simulator, record live human effort directly in the Workflow Monitor, or send real JSON events to the prototype Event Collector endpoint.</p>
                </div>
                <div>
                  <h3 className="font-semibold text-[var(--ts-ink-strong)]">How can I test the product quickly?</h3>
                  <p className="text-[var(--ts-ink)]/85">Click &ldquo;Get started&rdquo; and use the one-click sample account (demo@timeshadow.example / ShadowDemo123) to enter the Northstar Creative Studio demonstration workspace.</p>
                </div>
              </div>
            </>
          )}

          {doc === 'contact' && (
            <>
              <div className="pb-3 border-b border-[var(--ts-border)]">
                <p className="text-xs text-[var(--ts-accent-text)] mb-1">Prototype Notice</p>
                <h2 className="font-display text-3xl text-[var(--ts-ink-strong)]">Contact Information</h2>
              </div>
              <p className="text-[var(--ts-ink)]/90">For prototype demonstrations and documentation inquiries, our illustrative contact address is:</p>
              <div className="p-4 rounded-lg bg-[var(--ts-inset)] border border-[var(--ts-border)] font-mono text-sm text-[var(--ts-accent-text)]">
                hello@timeshadow.example
              </div>
              <p className="text-xs text-[var(--ts-muted)]">Note: This is a clearly labeled demonstration placeholder address, not a live monitored customer support inbox.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
