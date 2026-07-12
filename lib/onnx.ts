/**
 * Live in-browser ONNX inference for the LightGBM fraud model.
 *
 * This module is CLIENT-ONLY. onnxruntime-web touches browser APIs (WebAssembly,
 * fetch, workers), so it must never be imported during SSR. Consumers import it
 * lazily from a `'use client'` component that is `dynamic(..., { ssr: false })`.
 *
 * Why WASM single-threaded:
 *  - The WASM backend is the one that supports the `ai.onnx.ml` TreeEnsemble ops
 *    that LightGBM exports to (WebGL/WebGPU do not).
 *  - Single-threaded (numThreads = 1) avoids needing cross-origin-isolation
 *    headers (COOP/COEP) that SharedArrayBuffer/threads require; those are
 *    awkward on Vercel's static hosting. One tree-ensemble scoring is fast
 *    enough single-threaded (a few ms).
 */
import type { FeatureVector } from "./types";

// Type-only import keeps this out of any accidental server bundle; the real
// module is loaded lazily inside `getSession()`.
import type * as OrtNS from "onnxruntime-web";

const MODEL_URL = "/model/lgbm_fraud_v2.onnx";
const EXPECTED_FEATURES = 438;

/** The model's single input tensor name (see the .onnx graph). */
const INPUT_NAME = "input";
/** Output tensor carrying [N, 2] class probabilities; column 1 is P(fraud). */
const PROBABILITIES_NAME = "probabilities";

let ortModule: typeof OrtNS | null = null;
let sessionPromise: Promise<OrtNS.InferenceSession> | null = null;

/**
 * Lazily import onnxruntime-web and configure its WASM runtime exactly once.
 * Must run in the browser.
 */
async function loadOrt(): Promise<typeof OrtNS> {
  if (ortModule) return ortModule;
  // Use the WASM-ONLY build (`/wasm` subpath). The default build pulls in the
  // WebGPU/JSEP runtime, which loads `ort-wasm-simd-threaded.jsep.{mjs,wasm}`
  // (~26 MB). We only need CPU/WASM, whose build loads the leaner non-jsep
  // `ort-wasm-simd-threaded.{mjs,wasm}` (~13 MB), the exact files in /public/ort.
  const ort = await import("onnxruntime-web/wasm");

  // Serve the .wasm/.mjs runtime from our own /public/ort so nothing is fetched
  // from a CDN and the bundler never has to process the 13 MB wasm binary.
  ort.env.wasm.wasmPaths = "/ort/";
  // Single-threaded: no SharedArrayBuffer, no COOP/COEP headers needed.
  ort.env.wasm.numThreads = 1;

  ortModule = ort;
  return ort;
}

/**
 * Create (or reuse) the inference session. The model is ~7.7 MB and is fetched
 * once, then cached for the lifetime of the page.
 */
export function getSession(): Promise<OrtNS.InferenceSession> {
  if (sessionPromise) return sessionPromise;
  sessionPromise = (async () => {
    const ort = await loadOrt();
    return ort.InferenceSession.create(MODEL_URL, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
  })();
  return sessionPromise;
}

export interface InferenceResult {
  /** P(fraud) = probabilities[0][1]. */
  score: number;
  /** Wall-clock time of the session.run() call, in milliseconds. */
  latencyMs: number;
}

/**
 * Convert the JSON `feature_vector` into the Float32Array the model expects.
 *
 * Encoding rule (already applied offline):
 *  - `null`  = missing NUMERIC   -> becomes NaN (LightGBM handles NaN natively).
 *  - `-1`    = missing CATEGORICAL -> left as -1.0 (the model's sentinel code).
 *  - any other number -> passthrough.
 */
export function toFloat32Input(featureVector: FeatureVector): Float32Array {
  if (featureVector.length !== EXPECTED_FEATURES) {
    throw new Error(
      `feature_vector length ${featureVector.length} != expected ${EXPECTED_FEATURES}`,
    );
  }
  const arr = new Float32Array(EXPECTED_FEATURES);
  for (let i = 0; i < EXPECTED_FEATURES; i++) {
    const v = featureVector[i];
    arr[i] = v === null ? NaN : v;
  }
  return arr;
}

/**
 * Run the model on one transaction's feature vector and return P(fraud) plus the
 * measured inference latency. `input` may be a raw FeatureVector (from JSON) or a
 * pre-built Float32Array (e.g. from the what-if slider, already mutated).
 */
export async function runInference(
  input: FeatureVector | Float32Array,
): Promise<InferenceResult> {
  const ort = await loadOrt();
  const session = await getSession();

  const data =
    input instanceof Float32Array ? input : toFloat32Input(input);
  const tensor = new ort.Tensor("float32", data, [1, EXPECTED_FEATURES]);

  const t0 = performance.now();
  const outputs = await session.run({ [INPUT_NAME]: tensor });
  const latencyMs = performance.now() - t0;

  const probs = outputs[PROBABILITIES_NAME];
  if (!probs) {
    throw new Error(
      `Model output '${PROBABILITIES_NAME}' not found. Got: ${Object.keys(outputs).join(", ")}`,
    );
  }
  // probabilities has shape [1, 2] laid out row-major: [P(legit), P(fraud)].
  const probData = probs.data as Float32Array;
  const score = probData[1];

  return { score, latencyMs };
}

export { EXPECTED_FEATURES };
