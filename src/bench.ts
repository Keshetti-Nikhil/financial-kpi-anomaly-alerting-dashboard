import { DETECTORS } from './detectors.js';
import { generate } from './generate.js';
import {
  type Confusion,
  alertRate,
  confusion,
  f1,
  falsePositiveRate,
  precision,
  recall,
} from './metrics.js';
import type { DataSpec, DetectorName, DetectorResult, Summary } from './types.js';

const WARMUP = 28; // points before any rolling detector can fire; excluded from scoring

/** Run every detector over the generated series and pool the confusion metrics. */
export function runBench(spec: DataSpec): Summary {
  const series = generate(spec);
  let points = 0;
  let anomalies = 0;
  for (const s of series) {
    points += s.values.length;
    for (const l of s.labels) if (l) anomalies++;
  }

  const names = Object.keys(DETECTORS) as DetectorName[];
  const results: DetectorResult[] = names.map((name) => {
    const fn = DETECTORS[name];
    const c: Confusion = { tp: 0, fp: 0, fn: 0, tn: 0 };
    for (const s of series) {
      const alerts = fn(s.values);
      // score only past the warmup so detectors are compared on equal footing.
      confusion(alerts.slice(WARMUP), s.labels.slice(WARMUP), c);
    }
    return {
      detector: name,
      precision: precision(c),
      recall: recall(c),
      f1: f1(c),
      falsePositiveRate: falsePositiveRate(c),
      alertRate: alertRate(c),
      alerts: c.tp + c.fp,
    };
  });

  return {
    points,
    nSeries: spec.nSeries,
    anomalyRate: anomalies / points,
    results,
  };
}

export type { DataSpec, Summary } from './types.js';
