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

const NODE_W = 264;
const GAP = 64;

/** Compact key/value row used inside stage nodes (monospace, hairline-divided). */
function KV({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-current/20 py-1 first:border-t-0">
      <span className="font-mono text-[11px] uppercase tracking-wide opacity-60">{k}</span>
      <span className="font-mono text-[12px] font-bold tabular-nums">{v}</span>
    </div>
  );
}

/**
 * The sequential fraud-detection pipeline rendered with React Flow, styled
 * brutalist: sharp bordered node cards, big stage numerals, straight 2px edges on
 * a grid canvas. Selecting a transaction flows its data through the stages; stage
 * 04 (Model Scoring) reflects the actual live ONNX run.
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
    const isBlock = liveScore >= threshold;
    const decisionColor = isBlock ? "var(--block)" : "var(--allow)";

    const stageContent: React.ReactNode[] = [
      // 1. Transaction Intake
      <div key="c1">
        <KV k="Amount" v={formatUSD(txn.amount)} />
        <KV k="ProductCD" v={formatValue(d.ProductCD)} />
        <KV k="card4/6" v={`${formatValue(d.card4)}·${formatValue(d.card6)}`} />
        <KV k="P_email" v={formatValue(d.P_emaildomain)} />
        <KV k="addr1" v={formatValue(d.addr1)} />
      </div>,

      // 2. Feature Assembly
      <div key="c2">
        <KV k="amt_ratio" v={typeof d.amt_ratio === "number" ? `${d.amt_ratio.toFixed(1)}×` : "N/A"} />
        <KV k="txn 1h/24h" v={`${formatValue(d.txn_1h)}/${formatValue(d.txn_24h)}`} />
        <KV k="dt_prev" v={typeof d.dt_prev_txn === "number" ? formatDuration(d.dt_prev_txn) : "N/A"} />
        <KV k="new_card" v={d.is_new_card === 1 ? "yes" : "no"} />
      </div>,

      // 3. Missing-Value Handling
      <div key="c3">
        <div className="mb-1.5 flex items-baseline gap-1.5">
          <span className="display-num text-3xl">{miss.missing}</span>
          <span className="font-mono text-[11px] opacity-60">/ {miss.total} missing</span>
        </div>
        <div className="mb-2 h-2.5 w-full border border-current">
          <div className="h-full bg-current" style={{ width: `${miss.pct * 100}%` }} />
        </div>
        <KV k="null→NaN" v={miss.nullCount} />
        <KV k="-1 cat" v={miss.sentinelCount} />
      </div>,

      // 4. Model Scoring (LIVE): inverted node, so use currentColor + risk hue
      <div key="c4">
        <div className="display-num text-4xl" style={{ color: isBlock ? "var(--risk-up)" : "var(--risk-down)" }}>
          {formatPct(liveScore)}
        </div>
        <div className="mt-1 font-mono text-[11px] uppercase tracking-wide opacity-80">
          {status === "scoring" || status === "loading-model"
            ? "running…"
            : latencyMs != null
              ? `${latencyMs.toFixed(1)} ms`
              : "warming up…"}
        </div>
        <div className="mt-0.5 font-mono text-[10px] opacity-50">onnxruntime-web · 438→2</div>
      </div>,

      // 5. Threshold & Cost Decision
      <div key="c5">
        <div className="mb-2 flex items-center gap-2">
          <span
            className="border px-2 py-0.5 text-sm font-black uppercase"
            style={{ color: decisionColor, borderColor: decisionColor }}
          >
            {isBlock ? "Block" : "Allow"}
          </span>
        </div>
        <KV k={isBlock ? "≥ threshold" : "< threshold"} v={formatPct(threshold, 0)} />
        {whatIf ? (
          <KV k="cost" v="hypothetical" />
        ) : (
          <KV
            k="cost"
            v={
              <span style={{ color: txn.cost_of_decision.dollars > 0 ? "var(--risk-up)" : "var(--risk-down)" }}>
                {formatUSD(txn.cost_of_decision.dollars)}
              </span>
            }
          />
        )}
      </div>,

      // 6. SHAP Attribution
      <div key="c6">
        {txn.top_factors.slice(0, 3).map((f) => (
          <KV
            key={f.feature}
            k={f.feature}
            v={
              <span style={{ color: riskColor(f.direction) }}>
                {f.contribution > 0 ? "+" : ""}
                {f.contribution.toFixed(2)}
              </span>
            }
          />
        ))}
        <div className="mt-1 font-mono text-[10px] opacity-50">top 3 of {txn.top_factors.length} →</div>
      </div>,

      // 7. LLM Explanation
      <div key="c7">
        {txn.llm_explanation ? (
          <p className="line-clamp-6 text-[11px] leading-snug opacity-80">{txn.llm_explanation}</p>
        ) : (
          <p className="text-[11px] opacity-50">No explanation for this transaction.</p>
        )}
      </div>,
    ];

    const defs = [
      {
        title: "Intake",
        prod: "Auth request travels merchant → acquirer → card network → issuer.",
        demo: "One frozen row from the held-out temporal test set.",
      },
      {
        title: "Feature Assembly",
        prod: "Sub-millisecond feature-store lookup keyed by card id, kept fresh by streaming aggregations.",
        demo: "Pre-computed behavioral columns read straight from the row.",
      },
      {
        title: "Missing Values",
        prod: "Vendor calls time out → graceful degradation; missingness is itself a signal.",
        demo: "LightGBM native NaN handling; -1 sentinel for categoricals.",
      },
      {
        title: "Model Scoring",
        prod: "Issuer/processor model scores inside a <100 ms auth budget.",
        demo: "The ACTUAL model, running live in your browser right now.",
        live: true,
      },
      {
        title: "Threshold + Cost",
        prod: "The operating point is chosen on cost, not accuracy.",
        demo: "Cost-analysis policy: t=0.5, FP=$25, FN=amount.",
      },
      {
        title: "SHAP Attribution",
        prod: "Explainability drives analyst review and regulatory adverse-action notices.",
        demo: "LightGBM pred_contrib (real SHAP values).",
      },
      {
        title: "LLM Explanation",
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
      type: "straight",
      animated: scoring,
      style: { stroke: "var(--border-strong)", strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "var(--border-strong)", width: 18, height: 18 },
    }));

    return { nodes, edges };
  }, [txn, threshold, liveScore, latencyMs, status, whatIf]);

  return (
    <div className="frame h-[470px] w-full overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        defaultViewport={{ x: 24, y: 26, zoom: 0.82 }}
        minZoom={0.3}
        maxZoom={1.5}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false}
        nodesConnectable={false}
        panOnScroll
        zoomOnDoubleClick={false}
      >
        <Background variant={BackgroundVariant.Cross} gap={28} size={5} color="var(--border)" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
