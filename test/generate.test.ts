import { describe, expect, it } from 'vitest';

import { generate } from '../src/generate.js';
import { DEFAULT_SPEC } from '../src/types.js';

describe('generate', () => {
  it('produces the requested number of series and length', () => {
    const s = generate({ ...DEFAULT_SPEC, nSeries: 5, length: 500 });
    expect(s).toHaveLength(5);
    expect(s[0]?.values).toHaveLength(500);
    expect(s[0]?.labels).toHaveLength(500);
  });

  it('is deterministic for a fixed seed', () => {
    const a = generate({ ...DEFAULT_SPEC, nSeries: 3, length: 400, seed: 9 });
    const b = generate({ ...DEFAULT_SPEC, nSeries: 3, length: 400, seed: 9 });
    expect(a[0]?.values).toEqual(b[0]?.values);
    expect(a[1]?.labels).toEqual(b[1]?.labels);
  });

  it('injects anomalies roughly at the requested rate', () => {
    const s = generate({ ...DEFAULT_SPEC, nSeries: 20, length: 2000, anomalyFrac: 0.01 });
    let labelled = 0;
    let total = 0;
    for (const ser of s) {
      total += ser.labels.length;
      for (const l of ser.labels) if (l) labelled++;
    }
    // at least some, but a small minority (level shifts label runs, so > anomalyFrac).
    expect(labelled).toBeGreaterThan(0);
    expect(labelled / total).toBeLessThan(0.1);
  });

  it('has a weekend dip (seasonality) in the mean level', () => {
    const s = generate({ ...DEFAULT_SPEC, nSeries: 1, length: 3000, anomalyFrac: 0 });
    const vals = s[0]?.values ?? [];
    const weekdayMean = avgByDay(vals, 1);
    const weekendMean = avgByDay(vals, 5);
    expect(weekendMean).toBeLessThan(weekdayMean);
  });
});

function avgByDay(vals: number[], day: number): number {
  let sum = 0;
  let n = 0;
  for (let t = day; t < vals.length; t += 7) {
    sum += vals[t] ?? 0;
    n++;
  }
  return n ? sum / n : 0;
}
