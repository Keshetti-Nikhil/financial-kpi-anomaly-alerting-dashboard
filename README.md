# financial-kpi-anomaly-alerting-dashboard

[![CI](https://github.com/Keshetti-Nikhil/financial-kpi-anomaly-alerting-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/Keshetti-Nikhil/financial-kpi-anomaly-alerting-dashboard/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6.svg)](https://www.typescriptlang.org/)
[![strict](https://img.shields.io/badge/tsconfig-strict-2a6db2.svg)](https://www.typescriptlang.org/tsconfig#strict)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A **TypeScript** KPI anomaly-alerting engine over **800,000 metric points** (160 daily KPI
series with trend, weekly seasonality, and injected spikes, dips, and level shifts). It
compares four detectors — a **static threshold**, a **rolling z-score**, a **rolling robust
MAD**, and a **seasonal-robust** detector — on precision, recall, F1, and false-positive rate.
The engine emits `results/summary.json`; a small Python helper renders the dashboard charts.

> **Headline finding — weekly seasonality breaks naive alerting in *both* directions, and only
> a seasonal-aware detector survives.** On KPIs with a weekend dip, variance-based detectors are
> *blinded*: the seasonal swing inflates their standard-deviation thresholds so much that the
> rolling z-score catches **0.3%** of real anomalies and a static threshold **0.1%** — they miss
> essentially everything. A robust median/MAD detector fails the opposite way — it *floods*,
> firing on every routine weekend dip for **140,374 alerts at 3.7% precision and an 18%
> false-positive rate** (textbook alert fatigue). Only the **seasonal-robust** detector, which
> deseasonalizes before scoring, works: **F1 0.660, precision 0.807, recall 0.558, and a 0.5%
> false-positive rate** — 35× fewer false alarms than the robust detector while catching far more
> real anomalies.

## Results (800,000 points · 160 series · 3.7% anomaly rate · seed 60413)

| Detector | Precision | Recall | F1 | FP rate | Alerts |
|---|---|---|---|---|---|
| static_threshold | 1.000 | 0.001 | 0.002 | 0.0000 | 29 |
| rolling_zscore | 1.000 | 0.003 | 0.007 | 0.0000 | 101 |
| rolling_robust_mad | 0.037 | 0.179 | 0.062 | 0.1764 | 140,374 |
| **seasonal_robust** | **0.807** | **0.558** | **0.660** | **0.0051** | 20,273 |

*Static and z-score have perfect precision only because they almost never fire — they are blind,
not accurate. The robust detector is the opposite: it fires constantly. Seasonal-robust is the
only one with both meaningful recall and a tolerable alert rate.*

## Why each detector fails (or works)

- **Static / rolling z-score — blinded by seasonal variance.** A KPI that drops ~35% every
  weekend has a large standard deviation, so a `mean ± k·σ` band is enormous. Real spikes and
  dips fall *inside* that band and never trigger. These detectors look precise (they're almost
  never wrong) because they almost never alert — recall near zero is the tell.
- **Rolling robust MAD — floods on the seasonality.** Using the median and MAD makes the
  detector robust to the anomalies corrupting its own statistics, but it still has no concept of
  weekday: every weekend point is far from the weekday median, so it is flagged. 140k alerts at
  3.7% precision is alert fatigue — the queue is noise and the real anomalies are buried.
- **Seasonal-robust — deseasonalize first.** Estimate the weekly profile (median by weekday),
  divide it out, then apply the robust MAD detector to the deseasonalized series. The weekend
  dip disappears, the band tightens, and the detector catches genuine spikes, dips, and level
  shifts at a 0.5% false-positive rate.

The order of operations is the whole lesson: **remove the seasonality before you detect, or your
detector spends all its sensitivity on the calendar.**

## Architecture

```mermaid
flowchart LR
    G[generate 800k points: trend + weekly season + anomalies] --> D1[static threshold]
    G --> D2[rolling z-score]
    G --> D3[rolling robust MAD]
    G --> D4[seasonal-robust]
    D1 & D2 & D3 & D4 --> M[precision / recall / F1 / FP rate]
    M --> J[results/summary.json]
    J --> V[viz/render_charts.py] --> F[results/figures/*.png]
```

## Charts

| | |
|---|---|
| ![f1](results/figures/chart_1.png) | ![precision](results/figures/chart_2.png) |
| ![recall](results/figures/chart_3.png) | ![false-positive rate](results/figures/chart_4.png) |
| ![alert volume](results/figures/chart_5.png) | ![precision-recall](results/figures/chart_6.png) |

## Tests

`npm test` (vitest) — **14 tests**: generator shape/determinism/anomaly rate/weekend seasonality;
detector array shape, **seasonal-robust flags a real spike but not the routine weekend dip**,
**robust MAD floods on the same dip**; metric arithmetic; and the end-to-end bench (seasonal-robust
has the best F1, variance-based detectors are blinded, robust MAD floods). `tsc --strict`
(with `noUncheckedIndexedAccess`), `eslint`, and `prettier` clean.

## Quickstart

```bash
npm install
npm run bench                          # build + 800k-point run -> results/summary.json
python3 viz/render_charts.py results   # 6 charts (pip install -r viz/requirements.txt)
npm test                               # 14 tests
npm run lint && npm run typecheck
```

Deterministic (seeded mulberry32 PRNG); pure TypeScript, no runtime dependencies.

## Report

A deep write-up — the seasonality model, why variance-based detectors go blind and robust ones
flood, and the deseasonalize-then-detect fix — is at
[`docs/research_report.pdf`](docs/research_report.pdf).

## License

MIT
