import type { DataSpec, Series } from './types.js';

/** Deterministic PRNG (mulberry32) so the whole benchmark is reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rnd: () => number): number {
  const u = Math.max(rnd(), 1e-12);
  const v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Weekly seasonal profile: weekdays high, weekends dip -- the structure naive detectors trip on. */
const WEEKLY = [1.0, 1.02, 1.0, 0.98, 0.95, 0.7, 0.65];

/**
 * Generate KPI series with trend + weekly seasonality + noise, and inject three kinds of
 * anomaly at known positions: transient spikes, transient dips, and sustained level shifts.
 */
export function generate(spec: DataSpec): Series[] {
  const rnd = mulberry32(spec.seed);
  const out: Series[] = [];
  for (let s = 0; s < spec.nSeries; s++) {
    const level = 800 + rnd() * 4000;
    const slope = (rnd() - 0.4) * 0.5;
    const noiseSd = level * 0.03;
    const values: number[] = new Array(spec.length);
    const labels: boolean[] = new Array(spec.length).fill(false);
    let shift = 0; // active level shift
    let shiftLeft = 0;
    for (let t = 0; t < spec.length; t++) {
      const season = WEEKLY[t % 7] ?? 1;
      let v = (level + slope * t + shift) * season + gaussian(rnd) * noiseSd;
      if (shiftLeft > 0) {
        labels[t] = true;
        shiftLeft--;
        if (shiftLeft === 0) shift = 0;
      }
      if (rnd() < spec.anomalyFrac) {
        const kind = rnd();
        if (kind < 0.4) {
          v += noiseSd * (6 + rnd() * 6); // spike
          labels[t] = true;
        } else if (kind < 0.8) {
          v -= noiseSd * (6 + rnd() * 6); // dip
          labels[t] = true;
        } else {
          shift = noiseSd * (5 + rnd() * 5) * (rnd() < 0.5 ? -1 : 1); // level shift
          shiftLeft = 8 + Math.floor(rnd() * 12);
          labels[t] = true;
        }
      }
      values[t] = Math.max(0, v);
    }
    out.push({ values, labels });
  }
  return out;
}
