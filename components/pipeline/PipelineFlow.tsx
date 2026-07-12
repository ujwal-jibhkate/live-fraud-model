"use client";

import { useMemo } from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  type Edge,
} from "@xyflow/react";
import { StageNode, type StageNodeType } from "@/components/nodes/StageNode";
import type { DemoTransaction } from "@/lib/types";
import type { InferenceStatus } from "@/lib/useInference";
import { missingStats, riskColor } from "@/lib/domain";
import { formatPct, formatUSD, formatValue, formatDuration } from "@/lib/format";

const nodeTypes = { stage: StageNode };

const NODE_W = 260;
const GAP = 72;

/** Compact key/value row used inside stage nodes. */
function KV({ k, v, mono = true }: { k: string; v: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5">
      <span className="truncate font-mono text-[11px] text-text-faint">{k}</span>
      <span className={`truncate text-right text-[12px] font-medium text-text ${mono ? "font-mono tabular-nums" : ""}`}>
        {v}
      </span>
    </div>
  );
}

/**
 * The sequential fraud-detection pipeline rendered with React Flow. Each node is
 * a real production stage; selecting a transaction flows its data through them.
 * Content updates live, and Stage 4 (Model Scoring) reflects the actual ONNX run.
 */
export function PipelineFlow({
  txn,
  threshold,
  liveScore,
  latencyMs,
  status,
  whatIf,
}: {
  txn: DemoTransaction;
  threshold: number;
  liveScore: number;
  latencyMs: number | null;
  status: InferenceStatus;
  whatIf: boolean;
}) {
  const { nodes, edges } = useMemo(() => {
    const d = txn.display;
    const miss = missingStats(txn.feature_vector);
    const decision = liveScore >= threshold ? "BLOCK" : "ALLOW";
    const decisionColor = decision === "BLOCK" ? "var(--block)" : "var(--allow)";

    // Per-stage live content. Keep each compact; the deep detail lives below.
    const stageContent: React.ReactNode[] = [
      // 1. Transaction Intake: raw fields
      <div key="c1">
        <KV k="TransactionAmt" v={formatUSD(txn.amount)} />
        <KV k="ProductCD" v={formatValue(d.ProductCD)} mono={false} />
        <KV k="card4 / card6" v={`${formatValue(d.card4)} · ${formatValue(d.card6)}`} mono={false} />
        <KV k="P_emaildomain" v={formatValue(d.P_emaildomain)} mono={false} />
        <KV k="addr1" v={formatValue(d.addr1)} />
      </div>,

      // 2. Feature Assembly: behavioral/velocity
      <div key="c2">
        <KV k="amt_ratio" v={typeof d.amt_ratio === "number" ? `${d.amt_ratio.toFixed(1)}×` : "N/A"} />
        <KV k="txn_1h / 24h" v={`${formatValue(d.txn_1h)} / ${formatValue(d.txn_24h)}`} />
        <KV
          k="dt_prev_txn"
          v={typeof d.dt_prev_txn === "number" ? formatDuration(d.dt_prev_txn) : "N/A"}
        />
        <KV k="is_new_card" v={d.is_new_card === 1 ? "yes" : "no"} />
      </div>,

      // 3. Missing-Value Handling
      <div key="c3">
        <div className="mb-1.5 flex items-baseline gap-1.5">
          <span className="font-mono text-2xl font-bold text-text tabular-nums">{miss.missing}</span>
          <span className="text-xs text-text-muted">/ {miss.total} features missing</span>
        </div>
        <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-border-app">
          <div className="h-full rounded-full bg-accent" style={{ width: `${miss.pct * 100}%` }} />
        </div>
        <KV k="null (numeric→NaN)" v={miss.nullCount} />
        <KV k="-1 (categorical)" v={miss.sentinelCount} />
      </div>,

      // 4. Model Scoring (LIVE)
      <div key="c4">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-3xl font-bold tabular-nums" style={{ color: decisionColor }}>
            {formatPct(liveScore)}
          </span>
          <span className="text-xs text-text-muted">P(fraud)</span>
        </div>
        <div className="mt-1.5 text-[11px] text-text-muted">
          {status === "scoring" || status === "loading-model" ? (
            <span className="text-accent">running…</span>
          ) : latencyMs != null ? (
            <>
              inference: <span className="font-mono font-semibold text-text">{latencyMs.toFixed(1)} ms</span>
            </>
          ) : (
            <span className="text-text-faint">warming up…</span>
          )}
        </div>
        <div className="mt-1 text-[10px] text-text-faint">onnxruntime-web · WASM · 438→2</div>
      </div>,

      // 5. Threshold & Cost Decision
      <div key="c5">
        <div className="mb-2 flex items-center gap-2">
          <span
            className="rounded-md px-2 py-0.5 text-sm font-bold"
            style={{
              color: decisionColor,
              backgroundColor: `color-mix(in srgb, ${decisionColor} 14%, transparent)`,
            }}
          >
            {decision}
          </span>
          <span className="font-mono text-[11px] text-text-muted">
            {formatPct(liveScore)} {decision === "BLOCK" ? "≥" : "<"} {formatPct(threshold, 0)}
          </span>
        </div>
        {whatIf ? (
          <div className="text-[11px] text-text-faint">cost is hypothetical for edited amounts</div>
        ) : (
          <KV
            k="cost of decision"
            v={
              <span style={{ color: txn.cost_of_decision.dollars > 0 ? "var(--risk-up)" : "var(--allow)" }}>
                {formatUSD(txn.cost_of_decision.dollars)}
              </span>
            }
          />
        )}
      </div>,

      // 6. SHAP Attribution: top 3
      <div key="c6" className="flex flex-col gap-1">
        {txn.top_factors.slice(0, 3).map((f) => (
          <div key={f.feature} className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[11px] text-text-faint">{f.feature}</span>
            <span
              className="font-mono text-[11px] font-semibold tabular-nums"
              style={{ color: riskColor(f.direction) }}
            >
              {f.contribution > 0 ? "+" : ""}
              {f.contribution.toFixed(2)}
            </span>
          </div>
        ))}
        <div className="mt-0.5 text-[10px] text-text-faint">top 3 of {txn.top_factors.length} drivers →</div>
      </div>,

      // 7. LLM Explanation
      <div key="c7">
        {txn.llm_explanation ? (
          <p className="line-clamp-5 text-[11px] leading-snug text-text-muted">{txn.llm_explanation}</p>
        ) : (
          <p className="text-[11px] text-text-faint">No explanation for this transaction.</p>
        )}
      </div>,
    ];

    const defs = [
      {
        title: "Transaction Intake",
        icon: "①",
        prod: "The auth request travels merchant → acquirer → card network → issuer.",
        demo: "One frozen row from the held-out temporal test set.",
      },
      {
        title: "Feature Assembly",
        icon: "②",
        prod: "A sub-millisecond feature-store lookup keyed by card id, kept fresh by streaming aggregations.",
        demo: "Pre-computed behavioral columns read straight from the row.",
      },
      {
        title: "Missing-Value Handling",
        icon: "③",
        prod: "Vendor calls time out → graceful degradation; missingness is itself a signal.",
        demo: "LightGBM's native NaN handling; -1 sentinel for categoricals.",
      },
      {
        title: "Model Scoring",
        icon: "④",
        prod: "The issuer/processor model scores inside a <100 ms auth budget.",
        demo: "The ACTUAL model, running live in your browser right now.",
        live: true,
      },
      {
        title: "Threshold & Cost Decision",
        icon: "⑤",
        prod: "The operating point is chosen on cost, not accuracy.",
        demo: "Cost-analysis policy: t=0.5, FP=$25, FN=amount.",
      },
      {
        title: "SHAP Attribution",
        icon: "⑥",
        prod: "Explainability drives analyst review and regulatory adverse-action notices.",
        demo: "LightGBM pred_contrib (real SHAP values).",
      },
      {
        title: "LLM Explanation",
        icon: "⑦",
        prod: "Assists analysts and customer communications.",
        demo: "Pre-computed offline (an LLM key can't live in a browser).",
      },
    ];

    const nodes: StageNodeType[] = defs.map((def, i) => ({
      id: `stage-${i + 1}`,
      type: "stage",
      position: { x: i * (NODE_W + GAP), y: 0 },
      data: {
        index: i + 1,
        title: def.title,
        icon: def.icon,
        prod: def.prod,
        demo: def.demo,
        live: def.live,
        content: stageContent[i],
      },
      draggable: false,
      selectable: false,
    }));

    const scoring = status === "scoring" || status === "loading-model";
    const edges: Edge[] = defs.slice(1).map((_, i) => ({
      id: `e-${i + 1}`,
      source: `stage-${i + 1}`,
      target: `stage-${i + 2}`,
      animated: scoring,
      style: { stroke: "var(--border-strong)", strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "var(--border-strong)" },
    }));

    return { nodes, edges };
  }, [txn, threshold, liveScore, latencyMs, status, whatIf]);

  return (
    <div className="h-[460px] w-full overflow-hidden rounded-2xl border border-border-app bg-bg">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        // Keep nodes at a readable size and let the user pan across the pipeline
        // (fitView would shrink all 7 stages until the captions are illegible).
        defaultViewport={{ x: 28, y: 24, zoom: 0.82 }}
        minZoom={0.3}
        maxZoom={1.5}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false}
        nodesConnectable={false}
        panOnScroll
        zoomOnDoubleClick={false}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="var(--border)" />
        <Controls showInteractive={false} className="!border-border-app" />
      </ReactFlow>
    </div>
  );
}
