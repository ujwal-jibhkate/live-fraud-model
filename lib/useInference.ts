"use client";

/**
 * React hook wrapping the live ONNX inference module.
 *
 * Because it lives in a `'use client'` module and only ever calls into
 * onnxruntime-web from inside effects/handlers (which run in the browser only),
 * the heavy runtime is never touched during SSR or static export. lib/onnx.ts
 * itself uses `await import('onnxruntime-web')`, so the bundle is split and the
 * runtime is fetched lazily on first score.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { FeatureVector } from "./types";
import { runInference, getSession } from "./onnx";

export type InferenceStatus = "idle" | "loading-model" | "scoring" | "ready" | "error";

export interface InferenceState {
  status: InferenceStatus;
  /** Last P(fraud) produced by the live model. */
  score: number | null;
  /** Measured session.run() latency in ms. */
  latencyMs: number | null;
  error: string | null;
}

export function useInference() {
  // Start in "loading-model": the session warms up on mount, so this is the
  // true initial state (avoids a synchronous setState inside the warm-up effect).
  const [state, setState] = useState<InferenceState>({
    status: "loading-model",
    score: null,
    latencyMs: null,
    error: null,
  });

  // Whether the model session has finished loading at least once.
  const modelReady = useRef(false);
  // Guards against out-of-order updates when the user clicks quickly.
  const runId = useRef(0);

  // Warm up the session on mount so the first real score is fast.
  useEffect(() => {
    let cancelled = false;
    getSession()
      .then(() => {
        if (cancelled) return;
        modelReady.current = true;
        // Only flip to "idle" if nothing has scored yet; a running/finished
        // score owns the status from here on.
        setState((s) => (s.status === "loading-model" ? { ...s, status: "idle" } : s));
      })
      .catch((err) => {
        if (cancelled) return;
        setState({ status: "error", score: null, latencyMs: null, error: String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Run the model on a feature vector (or a pre-built Float32Array). */
  const run = useCallback(async (input: FeatureVector | Float32Array) => {
    const id = ++runId.current;
    setState((s) => ({
      ...s,
      status: modelReady.current ? "scoring" : "loading-model",
      error: null,
    }));
    try {
      const result = await runInference(input);
      if (id !== runId.current) return null; // a newer request superseded this one
      modelReady.current = true;
      setState({
        status: "ready",
        score: result.score,
        latencyMs: result.latencyMs,
        error: null,
      });
      return result;
    } catch (err) {
      if (id !== runId.current) return null;
      setState({ status: "error", score: null, latencyMs: null, error: String(err) });
      return null;
    }
  }, []);

  return { ...state, run };
}
