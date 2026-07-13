"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { ReactNode } from "react";

/**
 * Data carried by each pipeline stage node. `content` is the per-transaction live
 * snapshot; `prod`/`demo` are the teaching captions contrasting a real production
 * system with what this demo actually does.
 */
export interface StageNodeData {
  index: number;
  title: string;
  prod: string;
  demo: string;
  content: ReactNode;
  /** The one stage that runs live in the browser (Model Scoring). */
  live?: boolean;
  [key: string]: unknown;
}

export type StageNodeType = Node<StageNodeData, "stage">;

export function StageNode({ data }: NodeProps<StageNodeType>) {
  const num = String(data.index).padStart(2, "0");
  return (
    <div
      className={`flex w-[264px] flex-col border-2 border-border-strong ${
        data.live ? "bg-text text-accent-contrast shadow-[var(--hard-shadow)]" : "bg-surface text-text"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-border-strong" />
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-border-strong" />

      {/* header: big stage number + title */}
      <div className="flex items-stretch border-b-2 border-current">
        <div className="display-num grid w-12 place-items-center border-r-2 border-current text-2xl">
          {num}
        </div>
        <div className="flex flex-1 items-center justify-between px-2.5">
          <span className="text-sm font-bold uppercase tracking-tight leading-tight">{data.title}</span>
          {data.live && (
            <span className="ml-2 flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider">
              <span className="inline-block h-1.5 w-1.5 animate-pulse bg-current" />
              live
            </span>
          )}
        </div>
      </div>

      {/* per-transaction content */}
      <div className="px-3 py-2.5 text-sm">{data.content}</div>

      {/* teaching caption */}
      <div
        className={`mt-auto grid gap-1.5 border-t-2 border-current px-3 py-2.5 text-[11px] leading-snug ${
          data.live ? "" : ""
        }`}
      >
        <div>
          <span className="font-mono text-[9px] font-bold uppercase tracking-wider">Prod / </span>
          <span className={data.live ? "opacity-90" : "text-text-muted"}>{data.prod}</span>
        </div>
        <div>
          <span className="font-mono text-[9px] font-bold uppercase tracking-wider">Demo / </span>
          <span className={data.live ? "opacity-90" : "text-text-muted"}>{data.demo}</span>
        </div>
      </div>
    </div>
  );
}
