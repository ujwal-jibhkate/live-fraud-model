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
import { formatPct } from "@/lib/format";

export default function Page() {
  // Data loads via fetch (browser only), so during the static-export prerender
  // `data` is null and we render the skeleton, so React Flow and ONNX therefore
  // never run without a DOM. No separate mount flag is needed.
  const { data, error } = useDataset();
  const inference = useInference();

  // null = no explicit user choice yet; we then fall back to a sensible default.
  const [selectedIdState, setSelectedIdState] = useState<number | null>(null);
  // null = using the transaction's real amount; a number = what-if override.
  const [whatIfAmt, setWhatIfAmt] = useState<number | null>(null);

  // Default to the expensive false negative, the lesson we most want to land.
  const defaultId = useMemo(() => {
    if (!data) return null;
    const worstFn = data.transactions
      .filter((t) => t.outcome === "false_negative")
      .sort((a, b) => b.cost_of_decision.dollars - a.cost_of_decision.dollars)[0];
    return worstFn?.id ?? data.transactions[0].id;
  }, [data]);

  // Effective selection = the user's pick, else the computed default.
  const selectedId = selectedIdState ?? defaultId;

  const txn = useMemo(
    () => data?.transactions.find((t) => t.id === selectedId) ?? null,
    [data, selectedId],
  );

  // Reset the what-if override whenever the selected transaction changes. This is
  // React's endorsed "adjust state during render on a value change" pattern,
  // cheaper and less flicker-prone than doing it in an effect.
  const [prevSelectedId, setPrevSelectedId] = useState(selectedId);
  if (selectedId !== prevSelectedId) {
    setPrevSelectedId(selectedId);
    setWhatIfAmt(null);
  }

  const threshold = data?.meta.decision_threshold ?? 0.5;
  const amtIndex = useMemo(
    () => data?.feature_names.indexOf("TransactionAmt") ?? 0,
    [data],
  );

  // Base model input for the selected transaction (null→NaN already handled).
  const baseInput = useMemo(
    () => (txn ? toFloat32Input(txn.feature_vector) : null),
    [txn],
  );

  // The vector we actually score: base, with TransactionAmt overridden if the
  // what-if slider is active. Cloned so we never mutate the base array.
  const effectiveInput = useMemo(() => {
    if (!baseInput) return null;
    if (whatIfAmt === null) return baseInput;
    const clone = baseInput.slice();
    clone[amtIndex] = whatIfAmt;
    return clone;
  }, [baseInput, whatIfAmt, amtIndex]);

  // Re-score whenever the effective input changes (new txn or slider move).
  useEffect(() => {
    if (effectiveInput) inference.run(effectiveInput);
    // inference.run is stable (useCallback); intentionally not in deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveInput]);

  // Dev-only parity guard: the live ONNX score must reproduce the offline score.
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
        console.warn(
          `[parity] txn ${txn.id}: live=${inference.score} vs offline=${txn.score} (diff ${diff})`,
        );
      }
    }
  }, [txn, whatIfAmt, inference.status, inference.score]);

  const whatIf = whatIfAmt !== null;
  const currentAmt = whatIfAmt ?? txn?.amount ?? 0;
  // Prefer the freshly measured live score; fall back to the stored one until
  // the first run completes (keeps the UI from flashing an empty gauge).
  const liveScore =
    inference.status === "ready" && inference.score != null
      ? inference.score
      : (txn?.score ?? 0);

  return (
    <div className="mx-auto flex min-h-screen max-w-[1400px] flex-col px-4 py-6 sm:px-6 lg:px-8">
      <Header meta={data?.meta} />

      {error && (
        <div className="mt-6 rounded-lg border border-border-app bg-surface p-4 text-sm text-fn">
          Failed to load demo data: {error}
        </div>
      )}

      {!data || !txn ? (
        <LoadingSkeleton />
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
          {/* Transaction selector */}
          <aside className="lg:sticky lg:top-6 lg:self-start">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-faint">
              Transactions · held-out test set
            </h2>
            <p className="mb-3 text-[11px] leading-relaxed text-text-muted">
              {data.transactions.length} cases from the temporal holdout. The hard ones
              (false positives, and the costly false negatives) are the point.
            </p>
            <TransactionSelector
              transactions={data.transactions}
              selectedId={txn.id}
              threshold={threshold}
              onSelect={setSelectedIdState}
            />
          </aside>

          {/* Main column */}
          <main className="flex min-w-0 flex-col gap-6">
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-text">The fraud-detection pipeline</h2>
                <span className="text-[11px] text-text-faint">scroll / drag to pan</span>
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

            {/* What-if sits directly under the pipeline and above the detail, so the
                live score readouts it drives (pipeline node + gauge) stay in view. */}
            <section>
              <WhatIfSlider
                value={currentAmt}
                original={txn.amount}
                min={1}
                max={Math.max(500, Math.ceil(txn.amount * 3))}
                modified={whatIf}
                onChange={(v) => setWhatIfAmt(v)}
                onReset={() => setWhatIfAmt(null)}
              />
            </section>

            <section>
              <h2 className="mb-3 text-sm font-semibold text-text">
                Transaction #{txn.id} detail
              </h2>
              <DetailView txn={txn} threshold={threshold} liveScore={liveScore} whatIf={whatIf} />
            </section>
          </main>
        </div>
      )}

      <Footer prAuc={data?.meta.test_pr_auc} />
    </div>
  );
}

function Header({ meta }: { meta?: { test_pr_auc: number; decision_threshold: number; model: string } }) {
  return (
    <header>
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-border-app bg-surface px-2.5 py-1 text-[11px] font-medium text-text-muted">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-allow" />
            Live ONNX inference · runs entirely in your browser
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
            How a card-fraud model actually decides
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            A real tuned <span className="font-medium text-text">LightGBM</span> model
            (438 features, IEEE-CIS data) scoring transactions from a temporal holdout,
            walked through the same stages a bank or processor runs, with an honest
            &ldquo;in production vs. in this demo&rdquo; note at every step.
          </p>
        </div>
        <ThemeToggle />
      </div>

      {/* Honesty banner + headline metrics */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Metric label="Model scoring" value="LIVE in browser" accent />
        <Metric label="SHAP + LLM" value="pre-computed offline" />
        {meta && <Metric label="Test PR-AUC" value={meta.test_pr_auc.toFixed(4)} />}
        {meta && <Metric label="Threshold" value={formatPct(meta.decision_threshold, 0)} />}
        <Metric label="FP cost" value="$25 friction" />
        <Metric label="FN cost" value="full amount" />
      </div>
    </header>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div
      className={`rounded-lg border px-3 py-1.5 ${
        accent ? "border-accent/40 bg-accent/10" : "border-border-app bg-surface"
      }`}
    >
      <div className="text-[10px] uppercase tracking-wide text-text-faint">{label}</div>
      <div className={`text-xs font-semibold ${accent ? "text-accent" : "text-text"}`}>{value}</div>
    </div>
  );
}

function Footer({ prAuc }: { prAuc?: number }) {
  return (
    <footer className="mt-10 border-t border-border-app pt-5 text-[11px] leading-relaxed text-text-faint">
      <p>
        The model runs live via onnxruntime-web (WASM). Everything else (SHAP
        attributions and LLM rationales) is pre-computed offline and shipped as a
        static JSON file; no runtime API calls, no backend.
        {prAuc != null && (
          <> Headline metric is PR-AUC ({prAuc.toFixed(4)}), not accuracy, because fraud is rare.</>
        )}{" "}
        Data: IEEE-CIS (Vesta) temporal holdout. Portfolio / educational demo.
      </p>
    </footer>
  );
}

function LoadingSkeleton() {
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
      <div className="hidden h-[500px] animate-pulse rounded-xl bg-surface-2 lg:block" />
      <div className="flex flex-col gap-6">
        <div className="h-[440px] animate-pulse rounded-2xl bg-surface-2" />
        <div className="h-64 animate-pulse rounded-2xl bg-surface-2" />
      </div>
    </div>
  );
}
