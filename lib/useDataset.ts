"use client";

/**
 * Loads the pre-computed demo dataset from /public at runtime.
 *
 * We fetch (rather than import) the JSON so it stays a plain static asset that
 * can be regenerated in the ML repo and dropped in without a rebuild, and so the
 * "these numbers are pre-computed, served as a static file" story stays literal.
 */
import { useEffect, useState } from "react";
import type { DemoDataset } from "./types";

const DATA_URL = "/data/demo_transactions.json";

export function useDataset() {
  const [data, setData] = useState<DemoDataset | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(DATA_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to load dataset: HTTP ${r.status}`);
        return r.json();
      })
      .then((json: DemoDataset) => {
        if (!cancelled) setData(json);
      })
      .catch((err) => {
        if (!cancelled) setError(String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, error };
}
