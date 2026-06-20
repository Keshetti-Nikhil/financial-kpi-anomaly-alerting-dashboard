import { describe, expect, it } from 'vitest';

import { DETECTORS } from '../src/detectors.js';

// small deterministic noise so the MAD scale is non-zero (as in real data).
const noise = (t: number): number => ((((t * 1103515245 + 12345) >>> 16) % 100) / 100 - 0.5) * 4;

describe('detectors', () => {
  it('return an alert array the length of the input', () => {
    const values = Array.from({ length: 200 }, (_, i) => 100 + Math.sin(i));
    for (const fn of Object.values(DETECTORS)) {
      expect(fn(values)).toHaveLength(200);
    }
  });

  it('seasonal_robust flags a clear spike on a seasonal series', () => {
    const values: number[] = [];
    for (let t = 0; t < 400; t++) values.push((t % 7 >= 5 ? 60 : 100) + noise(t)); // weekend dip
    values[300] = 400; // a real spike
    const alerts = DETECTORS.seasonal_robust(values);
    expect(alerts[300]).toBe(true);
  });

  it('seasonal_robust does NOT flag the routine weekend dip', () => {
    const values: number[] = [];
    for (let t = 0; t < 400; t++) values.push((t % 7 >= 5 ? 60 : 100) + noise(t));
    const alerts = DETECTORS.seasonal_robust(values);
    const weekendAlerts = values.map((_, t) => (t % 7 >= 5 ? alerts[t] : false)).filter(Boolean);
    expect(weekendAlerts.length).toBe(0);
  });

  it('rolling_robust_mad floods on the same weekend dip (no deseasonalization)', () => {
    const values: number[] = [];
    for (let t = 0; t < 400; t++) values.push((t % 7 >= 5 ? 60 : 100) + noise(t));
    const naive = DETECTORS.rolling_robust_mad(values).filter(Boolean).length;
    const seasonal = DETECTORS.seasonal_robust(values).filter(Boolean).length;
    expect(naive).toBeGreaterThan(seasonal + 20);
  });
});
