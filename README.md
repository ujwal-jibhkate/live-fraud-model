# Fraud Model, Live in Your Browser

**Live demo: [live-fraud-model.vercel.app](https://live-fraud-model.vercel.app)**

An interactive, **static** web app that teaches how a production credit-card
fraud-detection system works, using a **real trained model that runs live in your
browser**. It walks a transaction through the same stages a bank or processor runs,
with an honest *"in production vs. in this demo"* note at every step.

- **Live model inference in the browser** via [onnxruntime-web](https://onnxruntime.ai/docs/tutorials/web/) (WebAssembly). No backend, no API calls.
- **Everything else is pre-computed offline** (SHAP attributions, LLM rationales) and shipped as one static JSON file. The app is upfront about this; the honesty *is* the teaching device.
- Deploys to Vercel's free tier as a pure static export. No server, no database, no secrets.

> This front-end **presents** a model built in a separate ML repo
> (`fraud-risk-scoring`). It does not train anything. The two artifacts it consumes
> (`.onnx` model + `.json` demo data) are the source of truth.

---

## The model & data (source of truth)

- **Dataset:** IEEE-CIS fraud detection (from Vesta, a real payment processor).
- **Model:** a tuned **LightGBM** classifier, **438 features**, exported to ONNX.
- **Validation:** **temporal** (train on the past, test on the future), never random. The demo transactions are sampled from the held-out future test split.
- **Metric:** **PR-AUC = 0.5886** on test (not accuracy, since fraud is rare/imbalanced).
- **Decision policy** (from a cost analysis): threshold **0.5**. A false positive costs a flat **$25** of customer friction; a false negative costs the **full transaction amount** (the fraud loss). The demo shows this dollar cost per decision.

### Feature families you'll see
Raw fields (`TransactionAmt`, `ProductCD`, `card4`=network, `card6`=debit/credit,
`P_emaildomain`, `addr1`, `DeviceType`…) and engineered **behavioral/velocity**
features (`amt_ratio` = amount vs the card's prior average, `txn_1h`/`txn_24h` =
trailing transaction counts, `dt_prev_txn` = seconds since the card's last txn,
`is_new_card`, `addr1_missing`). In a real system the behavioral features come from
a low-latency **feature store** kept fresh by streaming aggregations.

---

## What's live vs. what's pre-computed (the honest bit)

| Stage | Live? | What actually happens here |
|---|---|---|
| Transaction Intake | No | Reads one frozen row from the test set. |
| Feature Assembly | No | Reads pre-computed behavioral columns. |
| Missing-Value Handling | No | Counts missing features (`null` + `-1`) in the vector. |
| **Model Scoring** | ✅ **LIVE** | Runs the actual ONNX model in your browser and shows the measured inference latency in ms. |
| Threshold & Cost Decision | No | Applies the cost policy (t=0.5, FP=$25, FN=amount). |
| SHAP Attribution | No | Renders real LightGBM `pred_contrib` values (pre-computed). |
| LLM Explanation | No | Renders a pre-computed rationale (an LLM key can't live in a browser). |

Only the **Model Scoring** node claims real-time inference, because it genuinely is.
Everything else is honest about being frozen. The **what-if slider** re-runs the live
model as you change `TransactionAmt`, so you can watch the real score move.

---

## How live in-browser inference works

The main technical risk was whether onnxruntime-web could execute the model's
`ai.onnx.ml` **TreeEnsemble** ops (what LightGBM exports to) in the browser. It can.
See `scripts/verify_onnx.mjs` for the headless parity spike.

Key implementation details (all in `lib/onnx.ts`):

1. **WASM-only build.** We import `onnxruntime-web/wasm`, not the default entry. The
   default pulls in the WebGPU/JSEP runtime (`ort-wasm-simd-threaded.jsep.*`, ~26 MB);
   the WASM build loads the leaner non-jsep files (~13 MB) that we actually need.
2. **Self-hosted runtime.** The `.wasm`/`.mjs` runtime files are copied into
   `public/ort/` and `ort.env.wasm.wasmPaths` points there, so nothing is fetched from a
   CDN, and the bundler never has to process the 13 MB binary.
3. **Single-threaded** (`ort.env.wasm.numThreads = 1`). This avoids needing
   cross-origin-isolation headers (COOP/COEP) for SharedArrayBuffer, which are awkward
   on static hosting. One tree-ensemble score is a few ms single-threaded.
4. **Client-only.** onnxruntime-web touches browser APIs, so `lib/onnx.ts` loads it
   with `await import('onnxruntime-web/wasm')` inside browser-only code paths. During
   the static export prerender, `data` is still `null` (it's fetched at runtime), so
   React Flow and the inference code never run without a DOM.

### Building the input vector (the one gotcha)
`feature_vector` in the JSON is a length-438 array where `null` marks a **missing
numeric**. Map `null → NaN` before building the `Float32Array` (LightGBM handles NaN
natively); leave `-1` as-is (it's the sentinel for a missing/unseen categorical). Feed
it as tensor **`input`** with dims `[1, 438]`; read **`probabilities[0][1]`** for
P(fraud). The live score reproduces the offline `score` to < 1e-4 (asserted in dev and
in `scripts/verify_onnx.mjs`).

---

## Architecture

```
app/
  layout.tsx          Root layout, fonts, no-flash theme script, metadata
  page.tsx            Client orchestrator: state, live scoring, layout
  globals.css         Tailwind v4 + design tokens (light/dark), risk colors
components/
  pipeline/PipelineFlow.tsx   React Flow graph, the 7-stage teaching centerpiece
  nodes/StageNode.tsx         Custom node w/ "in production / in this demo" caption
  TransactionSelector.tsx     The ~13 cases w/ outcome badges (flags the costly FN)
  DetailView.tsx              Gauge, decision + cost, fields, SHAP, LLM
  ScoreGauge.tsx  ShapBars.tsx  OutcomeBadge.tsx  WhatIfSlider.tsx  ThemeToggle.tsx
lib/
  onnx.ts             Live ONNX inference (client-only, WASM)
  useInference.ts     React hook wrapping onnx.ts (status, latency, re-score)
  useDataset.ts       Fetches the static demo JSON at runtime
  types.ts            Types matching the JSON schema exactly
  domain.ts           Outcome labels/colors, missing-value stats, risk-color rule
  format.ts           Currency / percent / duration formatting
public/
  model/lgbm_fraud_v2.onnx        the trained model (~7.7 MB)
  data/demo_transactions.json     pre-computed demo data (~109 KB)
  ort/ort-wasm-simd-threaded.*    self-hosted onnxruntime-web WASM runtime
scripts/
  verify_onnx.mjs     Headless parity spike (run with `npm run verify`)
```

### A note on the risk-color convention
In the SHAP chart, a factor that **raises** fraud risk is **red** (danger) and one
that **lowers** it is **green** (safe). Color is never the only signal; direction is
always also shown as text and signed numbers, and the same red/green mapping is reused
consistently for decisions and outcomes. To flip the convention, change `riskColor()`
in `lib/domain.ts` (one place).

---

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export to ./out
npm run verify     # headless: confirm live ONNX scores == offline scores
npm run lint
```

`npm run build` produces a fully static `./out` you can host anywhere. On Vercel, just
import the repo and it detects Next.js and serves the static export. No env vars, no
functions.

## Regenerating the demo data

The generator scripts live in the ML repo (`fraud-risk-scoring`), not here. To refresh
the demo, regenerate `demo_transactions.json` and re-export `lgbm_fraud_v2.onnx` there,
then copy the two files into `public/data/` and `public/model/` respectively and run
`npm run verify` to confirm parity. Nothing else in this repo needs to change; the JSON
schema is the contract (see `lib/types.ts`).

---

## Tech stack

Next.js (App Router, TypeScript, static export) · Tailwind CSS v4 ·
`@xyflow/react` (React Flow) · `onnxruntime-web` (WASM). Portfolio / educational demo.
