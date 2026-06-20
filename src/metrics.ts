export interface Confusion {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

/** Accumulate a confusion matrix from per-point alerts vs labels. */
export function confusion(alerts: boolean[], labels: boolean[], into: Confusion): void {
  for (let i = 0; i < alerts.length; i++) {
    const a = alerts[i] ?? false;
    const y = labels[i] ?? false;
    if (a && y) into.tp++;
    else if (a && !y) into.fp++;
    else if (!a && y) into.fn++;
    else into.tn++;
  }
}

export function precision(c: Confusion): number {
  const d = c.tp + c.fp;
  return d > 0 ? c.tp / d : 0;
}

export function recall(c: Confusion): number {
  const d = c.tp + c.fn;
  return d > 0 ? c.tp / d : 0;
}

export function f1(c: Confusion): number {
  const p = precision(c);
  const r = recall(c);
  return p + r > 0 ? (2 * p * r) / (p + r) : 0;
}

export function falsePositiveRate(c: Confusion): number {
  const d = c.fp + c.tn;
  return d > 0 ? c.fp / d : 0;
}

export function alertRate(c: Confusion): number {
  const total = c.tp + c.fp + c.fn + c.tn;
  return total > 0 ? (c.tp + c.fp) / total : 0;
}
