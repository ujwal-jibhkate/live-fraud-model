/**
 * De-risk spike + parity check (headless, Node.js).
 *
 * Confirms the project's main technical risk: that onnxruntime-web's WASM backend
 * can load `lgbm_fraud_v2.onnx` and execute its `ai.onnx.ml` TreeEnsemble ops,
 * reproducing the offline `score` for every demo transaction.
 *
 * onnxruntime-web runs in Node via the same WASM backend the browser uses, so a
 * green run here is strong evidence the in-browser inference will also work.
 *
 * Run:  node scripts/verify_onnx.mjs
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as ort from "onnxruntime-web";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const MODEL_PATH = join(ROOT, "public/model/lgbm_fraud_v2.onnx");
const DATA_PATH = join(ROOT, "public/data/demo_transactions.json");

// In Node, point the runtime at the wasm shipped in node_modules.
ort.env.wasm.wasmPaths = join(ROOT, "node_modules/onnxruntime-web/dist/");
ort.env.wasm.numThreads = 1;

const TOLERANCE = 1e-4;

async function main() {
  const [modelBytes, dataRaw] = await Promise.all([
    readFile(MODEL_PATH),
    readFile(DATA_PATH, "utf8"),
  ]);
  const data = JSON.parse(dataRaw);

  console.log(`Loaded model: ${(modelBytes.length / 1e6).toFixed(1)} MB`);
  console.log(`Transactions: ${data.transactions.length}`);
  console.log(`n_features:   ${data.meta.n_features}`);

  const session = await ort.InferenceSession.create(modelBytes, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });
  console.log(`Inputs:  ${JSON.stringify(session.inputNames)}`);
  console.log(`Outputs: ${JSON.stringify(session.outputNames)}`);

  const N = data.meta.n_features; // 438
  let maxDiff = 0;
  let failures = 0;

  for (const txn of data.transactions) {
    const fv = txn.feature_vector;
    if (fv.length !== N) {
      console.error(`  txn ${txn.id}: feature_vector length ${fv.length} != ${N}`);
      failures++;
      continue;
    }
    const arr = new Float32Array(N);
    for (let i = 0; i < N; i++) arr[i] = fv[i] === null ? NaN : fv[i];

    const tensor = new ort.Tensor("float32", arr, [1, N]);
    const out = await session.run({ input: tensor });
    const probs = out["probabilities"].data; // [P(legit), P(fraud)]
    const pFraud = probs[1];

    const diff = Math.abs(pFraud - txn.score);
    maxDiff = Math.max(maxDiff, diff);
    const ok = diff < TOLERANCE;
    if (!ok) failures++;
    console.log(
      `  ${ok ? "OK " : "XX "} txn ${txn.id}: onnx=${pFraud.toFixed(4)} expected=${txn.score.toFixed(4)} diff=${diff.toExponential(2)}`,
    );
  }

  console.log(`\nMax abs diff: ${maxDiff.toExponential(3)} (tolerance ${TOLERANCE})`);
  if (failures > 0) {
    console.error(`\nFAILED: ${failures} transaction(s) did not match.`);
    process.exit(1);
  }
  console.log("\nPASS: TreeEnsemble runs in onnxruntime-web and all scores match.");
}

main().catch((err) => {
  console.error("\nSPIKE FAILED:", err);
  process.exit(1);
});
