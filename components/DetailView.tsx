"use client";

import type { DemoTransaction } from "@/lib/types";
import { ScoreGauge } from "./ScoreGauge";
import { ShapBars } from "./ShapBars";
import { OutcomeBadge } from "./OutcomeBadge";
import { formatUSD, formatValue, formatPct } from "@/lib/format";
import { COST_LABEL } from "@/lib/domain";

/** A labeled key/value chip for the display-field grid. */
function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border-app bg-surface-2 px-3 py-2">
      <div className="truncate font-mono text-[10px] uppercase tracking-wide text-text-faint">
        {label}
      </div>
      <div className="truncate text-sm font-medium text-text" title={value}>
        {value}
      </div>
    </div>
  );
}

function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h3 className="text-sm font-semibold text-text">{children}</h3>
      {hint && <span className="text-[11px] text-text-faint">{hint}</span>}
    </div>
  );
}

/**
 * Deep-dive panel for the selected transaction. Shows the LIVE model score in the
 * gauge (which reflects the what-if slider when active), the cost policy outcome,
 * the raw field snapshot, real SHAP drivers, and the pre-computed LLM rationale.
 */
export function DetailView({
  txn,
  threshold,
  liveScore,
  whatIf,
}: {
  txn: DemoTransaction;
  threshold: number;
  liveScore: number;
  whatIf: boolean;
}) {
  const decision = liveScore >= threshold ? "BLOCK" : "ALLOW";
  const decisionColor = decision === "BLOCK" ? "var(--block)" : "var(--allow)";

  return (
    <div className="flex flex-col gap-5">
      {/* Score + decision + cost */}
      <div className="grid gap-5 md:grid-cols-[auto_1fr]">
        <div className="flex items-center justify-center rounded-xl border border-border-app bg-surface p-4">
          <ScoreGauge score={liveScore} threshold={threshold} />
        </div>

        <div className="grid content-start gap-3">
          {/* Decision */}
          <div className="rounded-xl border border-border-app bg-surface p-4">
            <SectionTitle hint={`threshold ${formatPct(threshold, 0)}`}>Decision</SectionTitle>
            <div className="flex items-center gap-3">
              <span
                className="rounded-lg px-3 py-1.5 text-lg font-bold"
                style={{
                  color: decisionColor,
                  backgroundColor: `color-mix(in srgb, ${decisionColor} 14%, transparent)`,
                }}
              >
                {decision}
              </span>
              <span className="text-sm text-text-muted">
                {formatPct(liveScore)} {decision === "BLOCK" ? "≥" : "<"} {formatPct(threshold, 0)}
              </span>
            </div>
          </div>

          {/* Cost of decision */}
          <div className="rounded-xl border border-border-app bg-surface p-4">
            <SectionTitle hint="cost-analysis policy">Cost of this decision</SectionTitle>
            {whatIf ? (
              <p className="text-sm text-text-muted">
                Hypothetical amount. The dollar cost depends on the true outcome, which
                only exists for the real recorded transaction.
              </p>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <OutcomeBadge outcome={txn.outcome} size="md" />
                  <span className="text-sm text-text-muted">
                    {COST_LABEL[txn.cost_of_decision.type]}
                  </span>
                </div>
                <span
                  className="font-mono text-xl font-bold tabular-nums"
                  style={{
                    color:
                      txn.cost_of_decision.dollars > 0 ? "var(--risk-up)" : "var(--allow)",
                  }}
                >
                  {formatUSD(txn.cost_of_decision.dollars)}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Display fields */}
      <div className="rounded-xl border border-border-app bg-surface p-4">
        <SectionTitle hint="raw + engineered snapshot">Transaction fields</SectionTitle>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {Object.entries(txn.display).map(([k, v]) => (
            <Field key={k} label={k} value={formatValue(v)} />
          ))}
        </div>
      </div>

      {/* SHAP */}
      <div className="rounded-xl border border-border-app bg-surface p-4">
        <SectionTitle hint="LightGBM pred_contrib · log-odds">
          Top risk drivers (SHAP)
        </SectionTitle>
        <ShapBars factors={txn.top_factors} />
      </div>

      {/* LLM explanation */}
      {txn.llm_explanation && (
        <div className="rounded-xl border border-border-app bg-surface p-4">
          <SectionTitle hint="pre-computed offline">Plain-English rationale</SectionTitle>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-md bg-surface-2 px-2 py-1 text-[11px] text-text-muted">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-text-faint" />
            LLM-generated · frozen (an API key can&apos;t live in a browser)
          </div>
          <p className="text-sm leading-relaxed text-text-muted">{txn.llm_explanation}</p>
        </div>
      )}
    </div>
  );
}
