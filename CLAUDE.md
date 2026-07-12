@AGENTS.md

# Project: Fraud Model, Live in Your Browser

A **static, client-side** Next.js app (App Router, TS, Tailwind v4, static export)
that teaches how a production card-fraud system works, using a **real LightGBM model
running live in the browser** via `onnxruntime-web` (WASM). See `README.md` for the
full architecture. This front-end only *presents* a model trained in a separate repo
(`fraud-risk-scoring`); it never trains anything.

## Non-negotiable principles
- **Static & free:** no server, no runtime API calls, no secrets. `output: 'export'`,
  deployable to Vercel's free tier as-is.
- **Honesty:** only the "Model Scoring" stage is live (it genuinely runs ONNX). SHAP +
  LLM text are pre-computed offline and shipped in the static JSON. Never imply
  real-time scoring anywhere else. Keep the "pre-computed" framing visible.
- **Ground truth = the two artifacts.** If the UI ever disagrees with them, trust the
  files and adapt:
  - `public/model/lgbm_fraud_v2.onnx`: input tensor `input` `[None,438]` float32;
    outputs `label` + `probabilities` `[N,2]`; **P(fraud) = probabilities[:,1]**.
    Uses `ai.onnx.ml` TreeEnsemble ops (confirmed to run in onnxruntime-web).
  - `public/data/demo_transactions.json`: schema mirrored exactly in `lib/types.ts`.
- **No fabricated ML facts.** Metrics/features come only from the artifacts + prompt:
  PR-AUC 0.5886, threshold 0.5, FP=$25, FN=full amount, 438 features, IEEE-CIS temporal
  holdout, ~13 demo transactions.
- **Learning codebase:** comment non-obvious code, prefer clarity over cleverness.

## Key implementation gotchas (already solved, don't regress)
- **Input encoding:** `feature_vector[i] === null` → `NaN` (missing numeric); leave
  `-1` as-is (missing categorical). Then `Float32Array`, tensor `input` dims `[1,438]`,
  read `probabilities[0][1]`. Must equal the txn's `score` to < 1e-4.
- **Use the WASM-only ORT build:** `import('onnxruntime-web/wasm')` in `lib/onnx.ts`.
  The default entry loads the JSEP/WebGPU runtime (`ort-wasm-simd-threaded.jsep.*`,
  ~26 MB) which we did NOT copy → 404. The `/wasm` build loads the non-jsep files we
  ship in `public/ort/`.
- **Self-host the runtime:** `ort.env.wasm.wasmPaths = '/ort/'`,
  `ort.env.wasm.numThreads = 1` (single-threaded → no COOP/COEP headers needed).
- **Next 16 uses Turbopack by default.** `next.config.ts` has `turbopack: {}` (a
  `webpack` config there causes a hard build error). Don't add a `webpack` key.
- **Client-only:** onnxruntime-web / React Flow must never run during the export
  prerender. `page.tsx` gates them behind `!data` (data is fetched at runtime → null on
  the server). No separate `mounted` flag needed.
- **Lint:** the new `react-hooks` rules forbid synchronous `setState` in effects and
  refs-during-render. Prefer deriving during render or lazy `useState` initializers.

## Commands
- `npm run dev` / `npm run build` (→ `./out`) / `npm run lint`
- `npm run verify`: headless parity spike (`scripts/verify_onnx.mjs`) loads the model
  in Node via onnxruntime-web and asserts every demo txn reproduces its offline score.
  Run this whenever the `.onnx` or `.json` artifact changes.

## Regenerating data
Generator scripts stay in the ML repo. Copy refreshed `lgbm_fraud_v2.onnx` →
`public/model/` and `demo_transactions.json` → `public/data/`, then `npm run verify`.
