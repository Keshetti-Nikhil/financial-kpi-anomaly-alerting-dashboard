/** A single KPI time series with ground-truth anomaly labels. */
export interface Series {
  /** observed metric value at each daily point */
  values: number[];
  /** true if this point is an injected anomaly (spike, dip, or level shift) */
  labels: boolean[];
}

export interface DataSpec {
  nSeries: number;
  length: number;
  anomalyFrac: number;
  seed: number;
}

export const DEFAULT_SPEC: DataSpec = {
  nSeries: 160,
  length: 5000,
  anomalyFrac: 0.01,
  seed: 60413,
};

export type DetectorName =
  | 'static_threshold'
  | 'rolling_zscore'
  | 'rolling_robust_mad'
  | 'seasonal_robust';

/** Per-detector evaluation over the whole dataset. */
export interface DetectorResult {
  detector: DetectorName;
  precision: number;
  recall: number;
  f1: number;
  /** alerts on truly-normal points / all normal points -- the alert-fatigue metric */
  falsePositiveRate: number;
  /** total alerts raised / total points */
  alertRate: number;
  alerts: number;
}

export interface Summary {
  points: number;
  nSeries: number;
  anomalyRate: number;
  results: DetectorResult[];
}
