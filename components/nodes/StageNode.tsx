"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { ReactNode } from "react";

/**
 * Data carried by each pipeline stage node. `content` is the per-transaction
 * live snapshot for the stage; `prod`/`demo` are the teaching captions that
 * contrast a real production system with what this demo actually does.
 */
export interface StageNodeData {
  index: number;
  title: string;
  icon: ReactNode;
  prod: string;
  demo: string;
  content: ReactNode;
  /** The one stage that runs live in the browser (Model Scoring). */
  live?: boolean;
  [key: string]: unknown; // satisfy React Flow's Record constraint
}

export type StageNodeType = Node<StageNodeData, "stage">;

export function StageNode({ data }: NodeProps<StageNodeType>) {
  return (
    <div
      className={`flex w-[260px] flex-col rounded-xl border bg-surface shadow-[var(--shadow)] transition-colors ${
        data.live ? "border-accent" : "border-border-app"
      }`}
    >
      {/* Incoming/outgoing connection points (visually subtle). */}
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-border-strong" />
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-border-strong" />

      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-border-app px-3.5 py-2.5">
        <span
          className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-sm ${
            data.live ? "bg-accent text-accent-contrast" : "bg-surface-2 text-text-muted"
          }`}
        >
          {data.icon}
        </span>
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wide text-text-faint">
            Stage {data.index}
          </div>
          <div className="truncate text-sm font-semibold text-text">{data.title}</div>
        </div>
        {data.live && (
          <span className="ml-auto flex items-center gap-1 rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-accent">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
            Live
          </span>
        )}
      </div>

      {/* Per-transaction content */}
      <div className="px-3.5 py-3 text-sm">{data.content}</div>

      {/* Teaching caption: production vs this demo */}
      <div className="mt-auto grid gap-1.5 border-t border-border-app px-3.5 py-2.5 text-[11px] leading-snug">
        <div>
          <span className="font-semibold text-text">In production: </span>
          <span className="text-text-muted">{data.prod}</span>
        </div>
        <div>
          <span className="font-semibold text-accent">In this demo: </span>
          <span className="text-text-muted">{data.demo}</span>
        </div>
      </div>
    </div>
  );
}
