/**
 * Types for the pre-computed demo dataset (`public/data/demo_transactions.json`).
 *
 * These mirror the JSON schema produced OFFLINE by the ML repo's generator.
 * The JSON is the source of truth: if these types ever disagree with the file,
 * the file wins and these types should be corrected.
 */

/** Model-level metadata describing how the demo was produced. */
export interface DemoMeta {
  model: string;
  n_features: number;
  /** Decision threshold on P(fraud). score >= threshold => BLOCK. */
  decision_threshold: number;
  /** Flat dollar cost of a false positive (customer friction). */
  fp_cost_usd: number;
  /** PR-AUC on the temporal holdout test split (our headline metric). */
  test_pr_auc: number;
  source: string;
  note: string;
}

/** The four confusion-matrix outcomes, using ground-truth `label` vs `decision`. */
export type Outcome =
  | "true_positive"
  | "false_positive"
  | "false_negative"
  | "true_negative";

export type Decision = "BLOCK" | "ALLOW";

/**
 * The dollar cost incurred by a decision, per the cost-analysis policy:
 *  - fraud_loss: we ALLOWed a fraud (false negative) -> lose the full amount.
 *  - friction:   we BLOCKed a legit txn (false positive) -> flat FP cost.
 *  - none:       correct decision (true positive / true negative) -> $0.
 */
export interface CostOfDecision {
  type: "fraud_loss" | "friction" | "none";
  dollars: number;
}

/**
 * One SHAP driver (LightGBM `pred_contrib`) in log-odds space.
 * `direction` is derived from the sign of `contribution`.
 */
export interface TopFactor {
  feature: string;
  /**
   * The raw feature value for this transaction. Usually numeric (a code or
   * number), but can be a string for raw categoricals (e.g. "gmail.com").
   */
  value: number | string;
  /** Signed SHAP contribution in log-odds. Positive raises P(fraud). */
  contribution: number;
  direction: "raises" | "lowers";
}

/**
 * A human-readable snapshot of selected fields for the UI card.
 * Any field may be null, meaning the value was missing for this transaction.
 */
export type DisplayFields = Record<string, string | number | null>;

/**
 * The length-438 model input vector, already encoded:
 *  - numbers are ready-to-use floats,
 *  - `null` marks a MISSING NUMERIC (must be mapped to NaN before inference),
 *  - `-1` marks a missing/unseen CATEGORICAL (left as-is).
 */
export type FeatureVector = Array<number | null>;

export interface DemoTransaction {
  id: number;
  /** Ground-truth isFraud label (0 or 1). */
  label: 0 | 1;
  /** P(fraud) from the offline model run. */
  score: number;
  /** P(fraud) reproduced by ONNX offline (equal to `score` by construction). */
  onnx_score: number;
  decision: Decision;
  outcome: Outcome;
  amount: number;
  cost_of_decision: CostOfDecision;
  display: DisplayFields;
  top_factors: TopFactor[];
  feature_vector: FeatureVector;
  /** Pre-computed plain-English rationale; may be null. */
  llm_explanation: string | null;
}

export interface DemoDataset {
  meta: DemoMeta;
  /** 438 feature names in exact model input order. */
  feature_names: string[];
  transactions: DemoTransaction[];
}
