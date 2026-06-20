import { describe, expect, it } from 'vitest';

import { runBench } from '../src/bench.js';
import { type Confusion, f1, precision, recall } from '../src/metrics.js';
import { DEFAULT_SPEC } from '../src/types.js';

describe('metrics', () => {
  it('compute precision, recall and f1 from a confusion matrix', () => {
    const c: Confusion = { tp: 8, fp: 2, fn: 4, tn: 86 };
    expect(precision(c)).toBeCloseTo(0.8, 5);
    expect(recall(c)).toBeCloseTo(8 / 12, 5);
    expect(f1(c)).toBeGreaterThan(0);
  });
});

describe('runBench', () => {
  const summary = runBench({ ...DEFAULT_SPEC, nSeries: 30, length: 2000 });
  const by = Object.fromEntries(summary.results.map((r) => [r.detector, r]));

  it('evaluates all four detectors', () => {
    expect(summary.results).toHaveLength(4);
  });

  it('seasonal_robust has the best F1', () => {
    const best = summary.results.reduce((a, b) => (b.f1 > a.f1 ? b : a));
    expect(best.detector).toBe('seasonal_robust');
  });

  it('variance-based detectors are blinded by seasonal variance (low recall)', () => {
    expect(by.static_threshold?.recall).toBeLessThan(0.1);
    expect(by.rolling_zscore?.recall).toBeLessThan(0.1);
  });

  it('the non-seasonal robust detector floods with false positives', () => {
    expect(by.rolling_robust_mad?.falsePositiveRate ?? 0).toBeGreaterThan(0.05);
    expect(by.rolling_robust_mad?.precision ?? 1).toBeLessThan(0.2);
  });

  it('seasonal_robust keeps the false-positive rate low', () => {
    expect(by.seasonal_robust?.falsePositiveRate ?? 1).toBeLessThan(0.02);
  });
});
