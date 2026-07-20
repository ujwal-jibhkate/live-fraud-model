"use client";

import { useEffect, useMemo, useState } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import { useDataset } from "@/lib/useDataset";
import { useInference } from "@/lib/useInference";
import { toFloat32Input } from "@/lib/onnx";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TransactionSelector } from "@/components/TransactionSelector";
import { PipelineFlow } from "@/components/pipeline/PipelineFlow";
import { DetailView } from "@/components/DetailView";
import { WhatIfSlider } from "@/components/WhatIfSlider";
import { ScoreBlock } from "@/components/ScoreBlock";
import { formatPct } from "@/lib/format";
import type { DemoMeta } from "@/lib/types";

export default function Page() {
  // Data loads via fetch (browser only), so during the static-export prerender
  // `data` is null and we render the skeleton; React Flow and ONNX never run
  // without a DOM. No separate mount flag needed.
  const { data, error } = useDataset();
  const inference = useInference();

  const [selectedIdState, setSelectedIdState] = useState<number | null>(null);
  const [whatIfAmt, setWhatIfAmt] = useState<number | null>(null);

  // Default to the expensive false negative, the lesson we most want to land.
  const defaultId = useMemo(() => {
    if (!data) return null;
    const worstFn = data.transactions
      .filter((t) => t.outcome === "false_negative")
      .sort((a, b) => b.cost_of_decision.dollars - a.cost_of_decision.dollars)[0];
    return worstFn?.id ?? data.transactions[0].id;
  }, [data]);

  const selectedId = selectedIdState ?? defaultId;

  const txn = useMemo(
    () => data?.transactions.find((t) => t.id === selectedId) ?? null,
    [data, selectedId],
  );

  const threshold = data?.meta.decision_threshold ?? 0.5;
  const amtIndex = useMemo(() => data?.feature_names.indexOf("TransactionAmt") ?? 0, [data]);

  const baseInput = useMemo(() => (txn ? toFloat32Input(txn.feature_vector) : null), [txn]);

  const effectiveInput = useMemo(() => {
    if (!baseInput) return null;
    if (whatIfAmt === null) return baseInput;
    const clone = baseInput.slice();
    clone[amtIndex] = whatIfAmt;
    return clone;
  }, [baseInput, whatIfAmt, amtIndex]);

  // Reset the what-if override when the selected transaction changes (render-phase
  // adjust-on-value-change pattern, cheaper than an effect).
  const [prevSelectedId, setPrevSelectedId] = useState(selectedId);
  if (selectedId !== prevSelectedId) {
    setPrevSelectedId(selectedId);
    setWhatIfAmt(null);
  }

  // Re-score whenever the effective input changes (new txn or slider move).
  useEffect(() => {
    if (effectiveInput) inference.run(effectiveInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveInput]);

  // Dev-only parity guard: live ONNX score must reproduce the offline score.
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" &&
      txn &&
      whatIfAmt === null &&
      inference.status === "ready" &&
      inference.score != null
    ) {
      const diff = Math.abs(inference.score - txn.score);
      if (diff > 1e-3) {
        console.warn(`[parity] txn ${txn.id}: live=${inference.score} vs offline=${txn.score} (diff ${diff})`);
      }
    }
  }, [txn, whatIfAmt, inference.status, inference.score]);

  const whatIf = whatIfAmt !== null;
  const currentAmt = whatIfAmt ?? txn?.amount ?? 0;
  const liveScore =
    inference.status === "ready" && inference.score != null ? inference.score : (txn?.score ?? 0);

  return (
    <div className="mx-auto min-h-screen max-w-[1500px] border-border-strong sm:border-x-2">
      <Masthead meta={data?.meta} />

      {error && (
        <div className="border-b-2 border-border-strong px-4 py-4 text-sm text-fn">
          Failed to load demo data: {error}
        </div>
      )}

      {!data || !txn ? (
        <LoadingSkeleton />
      ) : (
        <div className="grid lg:grid-cols-[320px_1fr]">
          {/* Ledger */}
          <aside className="border-b-2 border-border-strong p-3 lg:border-b-0 lg:border-r-2">
            <div className="lg:sticky lg:top-3">
              <div className="mb-1.5 flex items-baseline justify-between">
                <h2 className="heading-label">Pick a transaction ▼</h2>
                <span className="overline">{data.transactions.length} cases</span>
              </div>
              <p className="mb-3 text-sm leading-relaxed text-text-muted">
                Click any row to run it through the pipeline. Hard cases on purpose: false
                positives, and the costly false negatives. Scroll for all {data.transactions.length}.
              </p>
              {/* Internal scroll so the scrollbar itself signals "more below". */}
              <div className="lg:max-h-[calc(100vh-9.5rem)] lg:overflow-y-auto">
                <TransactionSelector
                  transactions={data.transactions}
                  selectedId={txn.id}
                  threshold={threshold}
                  onSelect={setSelectedIdState}
                />
              </div>
            </div>
          </aside>

          {/* Main */}
          <main className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
            <ScoreBlock
              txn={txn}
              threshold={threshold}
              liveScore={liveScore}
              latencyMs={inference.latencyMs}
              status={inference.status}
              whatIf={whatIf}
              amount={currentAmt}
            />

            <WhatIfSlider
              value={currentAmt}
              original={txn.amount}
              min={1}
              max={Math.max(500, Math.ceil(txn.amount * 3))}
              modified={whatIf}
              onChange={(v) => setWhatIfAmt(v)}
              onReset={() => setWhatIfAmt(null)}
            />

            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="heading-label">The pipeline · 01 → 07</h2>
                <span className="overline">scroll / drag to pan</span>
              </div>
              <ReactFlowProvider>
                <PipelineFlow
                  txn={txn}
                  threshold={threshold}
                  liveScore={liveScore}
                  latencyMs={inference.latencyMs}
                  status={inference.status}
                  whatIf={whatIf}
                />
              </ReactFlowProvider>
            </section>

            <section>
              <h2 className="heading-label mb-2">Transaction #{txn.id} · detail</h2>
              <DetailView txn={txn} />
            </section>
          </main>
        </div>
      )}

      <Footer prAuc={data?.meta.test_pr_auc} />
    </div>
  );
}

function Masthead({ meta }: { meta?: DemoMeta }) {
  return (
    <header className="border-b-2 border-border-strong">
      {/* top bar */}
      <div className="flex items-center justify-between border-b border-border-app px-4 py-2">
        <span className="flex items-center gap-2 overline">
          <span className="inline-block h-2 w-2 bg-allow" />
          Live ONNX inference · runs entirely in your browser
        </span>
        <ThemeToggle />
      </div>

      {/* headline */}
      <div className="px-4 py-6 sm:px-6">
        <h1
          className="display-num max-w-4xl uppercase text-text"
          style={{ fontSize: "clamp(2.2rem, 6.5vw, 5rem)", lineHeight: 0.92 }}
        >
          How a card-fraud model decides
        </h1>
        <p className="mt-4 max-w-2xl border-l-2 border-border-strong pl-4 text-sm leading-relaxed text-text-muted">
          A real tuned <span className="font-bold text-text">LightGBM</span> model (438 features,
          IEEE-CIS data) scoring transactions from a temporal holdout, walked through the same stages
          a bank or processor runs, with an honest &ldquo;in production vs. in this demo&rdquo; note
          at every step.
        </p>
      </div>

      {/* metrics strip */}
      <div className="grid grid-cols-2 border-t-2 border-border-strong sm:grid-cols-3 lg:grid-cols-6">
        <Metric label="Model scoring" value="LIVE" strong />
        <Metric label="SHAP + LLM" value="offline" divide />
        <Metric label="Test PR-AUC" value={meta ? meta.test_pr_auc.toFixed(4) : "N/A"} divide />
        <Metric
          label="Threshold"
          value={meta ? formatPct(meta.decision_threshold, 0) : "50%"}
          divide
        />
        <Metric label="FP cost" value="$25" divide />
        <Metric label="FN cost" value="amount" divide />
      </div>
    </header>
  );
}

function Metric({
  label,
  value,
  strong,
  divide,
}: {
  label: string;
  value: string;
  strong?: boolean;
  divide?: boolean;
}) {
  return (
    <div
      className={`px-4 py-3 ${divide ? "border-l border-border-app" : ""} ${
        strong ? "bg-text text-accent-contrast" : ""
      }`}
    >
      <div className={`overline mb-1.5 ${strong ? "!text-accent-contrast opacity-90" : ""}`}>
        {label}
      </div>
      <div className="display-num text-lg uppercase">{value}</div>
    </div>
  );
}

function Footer({ prAuc }: { prAuc?: number }) {
  return (
    <footer className="border-t-2 border-border-strong px-4 py-5 text-xs leading-relaxed text-text-muted sm:px-6">
      <p className="max-w-4xl">
        The model runs live via onnxruntime-web (WASM). Everything else (SHAP attributions and LLM
        rationales) is pre-computed offline and shipped as a static JSON file; no runtime API calls,
        no backend.
        {prAuc != null && (
          <> Headline metric is PR-AUC ({prAuc.toFixed(4)}), not accuracy, because fraud is rare.</>
        )}{" "}
        Data: IEEE-CIS (Vesta) temporal holdout. Portfolio / educational demo.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-border-app pt-4 overline">
        <span>© 2026 Ujwal Jibhkate</span>
        <span aria-hidden className="text-border-strong">·</span>
        <a href="mailto:ujwaljibhkate@gmail.com" className="transition-colors hover:text-text hover:underline">
          Email
        </a>
        <span aria-hidden className="text-border-strong">·</span>
        <a
          href="https://www.linkedin.com/in/ujwal-jibhkate"
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors hover:text-text hover:underline"
        >
          LinkedIn
        </a>
        <span aria-hidden className="text-border-strong">·</span>
        <a
          href="https://github.com/ujwal-jibhkate"
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors hover:text-text hover:underline"
        >
          GitHub
        </a>
        <span aria-hidden className="text-border-strong">·</span>
        <a
          href="https://ujwal-jibhkate.github.io/"
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors hover:text-text hover:underline"
        >
          Colophon
        </a>
      </div>
    </footer>
  );
}

function LoadingSkeleton() {
  return (
    <div className="grid lg:grid-cols-[320px_1fr]">
      <div className="hidden h-[520px] border-r-2 border-border-strong lg:block" />
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <div className="h-64 animate-pulse border-2 border-border-app bg-surface-2" />
        <div className="h-[470px] animate-pulse border-2 border-border-app bg-surface-2" />
      </div>
    </div>
  );
}
