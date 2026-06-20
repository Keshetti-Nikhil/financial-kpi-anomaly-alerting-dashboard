import type { DetectorName } from './types.js';

const WINDOW = 28; // 4 weeks of trailing context
const K = 4.0; // alert threshold in (robust) standard deviations
const SEASON = 7;

function mean(a: number[]): number {
  let s = 0;
  for (const x of a) s += x;
  return s / a.length;
}

function std(a: number[], m: number): number {
  let s = 0;
  for (const x of a) s += (x - m) * (x - m);
  return Math.sqrt(s / Math.max(1, a.length - 1));
}

function median(a: number[]): number {
  const b = [...a].sort((x, y) => x - y);
  const n = b.length;
  if (n === 0) return 0;
  const mid = n >> 1;
  return n % 2 ? (b[mid] ?? 0) : ((b[mid - 1] ?? 0) + (b[mid] ?? 0)) / 2;
}

function mad(a: number[], med: number): number {
  const dev = a.map((x) => Math.abs(x - med));
  return median(dev);
}

/** Global mean +/- K*std over the whole series. No trend or seasonal awareness. */
function staticThreshold(values: number[]): boolean[] {
  const m = mean(values);
  const sd = std(values, m);
  return values.map((v) => Math.abs(v - m) > K * sd);
}

/** Trailing-window z-score: adapts to trend but not to weekly seasonality. */
function rollingZscore(values: number[]): boolean[] {
  const alerts = new Array<boolean>(values.length).fill(false);
  for (let t = WINDOW; t < values.length; t++) {
    const win = values.slice(t - WINDOW, t);
    const m = mean(win);
    const sd = std(win, m);
    if (sd > 0 && Math.abs((values[t] ?? 0) - m) > K * sd) alerts[t] = true;
  }
  return alerts;
}

/** Trailing-window median +/- K*MAD: robust to the anomalies that corrupt mean/std. */
function rollingRobustMad(values: number[]): boolean[] {
  const alerts = new Array<boolean>(values.length).fill(false);
  for (let t = WINDOW; t < values.length; t++) {
    const win = values.slice(t - WINDOW, t);
    const med = median(win);
    const md = mad(win, med) * 1.4826;
    if (md > 0 && Math.abs((values[t] ?? 0) - med) > K * md) alerts[t] = true;
  }
  return alerts;
}

/** Deseasonalize by the weekly profile, then apply the robust MAD detector. */
function seasonalRobust(values: number[]): boolean[] {
  const overall = median(values) || 1;
  const factor = new Array<number>(SEASON).fill(1);
  for (let d = 0; d < SEASON; d++) {
    const dayVals: number[] = [];
    for (let t = d; t < values.length; t += SEASON) dayVals.push(values[t] ?? 0);
    const f = median(dayVals) / overall;
    factor[d] = f > 0 ? f : 1;
  }
  const deseason = values.map((v, t) => v / (factor[t % SEASON] ?? 1));
  return rollingRobustMad(deseason);
}

export const DETECTORS: Record<DetectorName, (values: number[]) => boolean[]> = {
  static_threshold: staticThreshold,
  rolling_zscore: rollingZscore,
  rolling_robust_mad: rollingRobustMad,
  seasonal_robust: seasonalRobust,
};
