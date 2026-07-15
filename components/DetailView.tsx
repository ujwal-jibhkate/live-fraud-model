"use client";

import type { DemoTransaction } from "@/lib/types";
import { ShapBars } from "./ShapBars";
import { formatValue } from "@/lib/format";

/** A framed section with a thick-ruled heading bar. */
function Panel({
  title,
  hint,
  children,
  className = "",
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`frame ${className}`}>
      <div className="flex items-baseline justify-between border-b-2 border-border-strong px-3 py-2">
        <h3 className="heading-label text-[0.95rem]">{title}</h3>
        {hint && <span className="overline">{hint}</span>}
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}

/**
 * Deep-dive spec sheet for the selected transaction: the raw + engineered field
 * snapshot, the real SHAP drivers, and the pre-computed LLM rationale. The score,
 * decision and cost live in the hero ScoreBlock above, so they aren't repeated.
 */
export function DetailView({ txn }: { txn: DemoTransaction }) {
  const fields = Object.entries(txn.display);
  return (
    <div className="flex flex-col gap-5">
      {/* Field snapshot as a bordered spec-sheet grid. */}
      <Panel title="Transaction fields" hint="raw + engineered snapshot" className="p-0">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {fields.map(([k, v], i) => {
            const missing = v === null || v === undefined;
            return (
              <div
                key={k}
                className={`border-border-app px-3 py-2.5 ${
                  i % 4 !== 3 ? "lg:border-r" : ""
                } ${i % 3 !== 2 ? "sm:border-r" : ""} ${i % 2 !== 1 ? "border-r sm:border-r-0" : ""} ${
                  i >= 2 ? "border-t" : ""
                } ${missing ? "hatch" : ""}`}
              >
                <div className="overline mb-1 truncate">{k}</div>
                <div className="truncate font-mono text-sm font-bold text-text" title={formatValue(v)}>
                  {formatValue(v)}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title="Top risk drivers · SHAP" hint="LightGBM pred_contrib · log-odds">
        <ShapBars factors={txn.top_factors} />
      </Panel>

      {txn.llm_explanation && (
        <Panel title="Plain-English rationale" hint="pre-computed offline">
          <div className="mb-2 inline-flex items-center gap-1.5 border border-border-app px-2 py-1 overline">
            <span className="inline-block h-1.5 w-1.5 bg-text-faint" />
            LLM-generated · frozen
          </div>
          {/* Editorial note: thick left rule, larger reading size. */}
          <p className="border-l-2 border-border-strong pl-4 text-[15px] leading-relaxed text-text-muted">
            {txn.llm_explanation}
          </p>
        </Panel>
      )}
    </div>
  );
}
