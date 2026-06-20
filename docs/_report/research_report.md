---
title: "Deseasonalize Before You Detect: An 800k-Point KPI Alerting Bench"
subtitle: "Why seasonality blinds variance detectors and floods robust ones, and only deseasonalizing fixes both"
author: "Nikhil Keshetti"
date: "2025-07-23"
---

# 1. The premise

Every operations and finance team runs anomaly alerting on KPI time series, and the first
detector everyone reaches for is some flavour of "alert when the value is more than k standard
deviations from normal." On real KPIs — which have trend and, above all, weekly seasonality —
that detector fails, and it fails in two opposite ways depending on whether it uses the mean or
the median. This TypeScript benchmark builds 800,000 daily KPI points across 160 series with a
weekend dip and injected anomalies, and shows that variance-based detectors go blind while robust
detectors flood, and that the single fix for both is to remove the seasonality before scoring.

# 2. The data

Each of 160 series is a baseline level plus a small trend, multiplied by a weekly profile
(weekdays near 1.0, weekends around 0.65), plus Gaussian noise at about 3% of the level. Into
that, the generator injects three kinds of labelled anomaly: transient spikes, transient dips,
and sustained level shifts that persist for one to three weeks. The weekend dip is roughly ten
times the size of the noise, which is the crux: the seasonal swing dwarfs the noise the detector
is supposed to measure against. `generate.test.ts` verifies the determinism, the anomaly rate,
and that the weekend mean is genuinely below the weekday mean.

# 3. Four detectors

- **static_threshold** — global mean ± k·σ over the whole series. No trend or seasonal awareness.
- **rolling_zscore** — trailing 28-day mean and standard deviation; adapts to trend but not to
  the weekly cycle inside the window.
- **rolling_robust_mad** — trailing median ± k·MAD; robust to the anomalies that would corrupt a
  mean/σ estimate, but still seasonally blind.
- **seasonal_robust** — estimate the weekly profile (median by weekday), divide it out, then run
  the robust MAD detector on the deseasonalized series.

All four are scored past a 28-point warmup so the rolling detectors are compared fairly.

# 4. Results

| Detector | Precision | Recall | F1 | FP rate | Alerts |
|---|---|---|---|---|---|
| static_threshold | 1.000 | 0.001 | 0.002 | 0.0000 | 29 |
| rolling_zscore | 1.000 | 0.003 | 0.007 | 0.0000 | 101 |
| rolling_robust_mad | 0.037 | 0.179 | 0.062 | 0.1764 | 140,374 |
| seasonal_robust | 0.807 | 0.558 | 0.660 | 0.0051 | 20,273 |

![F1](../../results/figures/chart_1.png){width=49%}
![Precision](../../results/figures/chart_2.png){width=49%}

![Recall](../../results/figures/chart_3.png){width=49%}
![False-positive rate](../../results/figures/chart_4.png){width=49%}

# 5. Variance detectors go blind

The static and z-score detectors post perfect precision and essentially zero recall, and the two
facts are the same fact. Their threshold is a multiple of the standard deviation, and on a series
that swings 35% every weekend the standard deviation is large, so the band `mean ± k·σ` is wide
enough to swallow the real spikes and dips. The detector almost never fires (29 and 101 alerts
across 800,000 points), so when it does fire it happens to be right — hence precision 1.0 — but it
has missed 99.7% of the anomalies. Perfect precision at near-zero recall is the signature of a
blind detector, and it is exactly what seasonality does to any mean/σ scheme: the seasonal
variance is counted as "normal spread," and anything smaller than a weekend is invisible.

# 6. Robust detectors flood

Switching to the median and MAD fixes a different problem — robustness to the anomalies
corrupting the statistics — but does nothing about seasonality, and the result is the opposite
failure. The 28-day window's median sits near the weekday level, so every weekend point is many
MADs below it and gets flagged. The detector raises 140,374 alerts at 3.7% precision and an 18%
false-positive rate: the alert queue is almost entirely routine weekends, and the genuine
anomalies are buried in the noise. This is alert fatigue in its purest form, and it is worse than
the blind detector in practice, because a flood of false alarms trains operators to ignore the
channel entirely.

# 7. Deseasonalize, then detect

The seasonal-robust detector is the same robust MAD detector with one preprocessing step: estimate
the weekly multiplier from the median value per weekday and divide it out before scoring. On the
deseasonalized series the weekend dip is gone — every weekday looks like every other — so the band
tightens to the true noise scale and the detector catches genuine spikes, dips, and level shifts.
It posts F1 0.660 with a 0.5% false-positive rate: 35 times fewer false alarms than the robust
detector and a recall two orders of magnitude above the variance detectors. `detectors.test.ts`
pins the mechanism directly: on a crafted weekend-dip series, the seasonal-robust detector flags a
real spike and ignores the weekends, while the plain robust detector floods on those same weekends.

![Alert volume](../../results/figures/chart_5.png){width=49%}
![Precision vs recall](../../results/figures/chart_6.png){width=49%}

# 8. Threats to validity

The seasonality here is a clean weekly cycle; real KPIs layer daily, weekly, and annual cycles plus
holidays, and a single weekday-median profile would not capture all of them. The recall ceiling
(0.56) reflects that level shifts are intrinsically harder to catch at their onset than transient
spikes, and that the threshold trades recall for the low false-positive rate that makes alerting
usable. The point is comparative and robust to those details: any variance-based detector is
blinded by seasonal spread, any seasonally-naive robust detector floods on the cycle, and removing
the seasonality before detection is what lets either approach work.

# 9. Takeaways

1. **Deseasonalize before you detect.** It is the difference between F1 0.66 and F1 ≤ 0.06 here.
2. **Perfect precision at near-zero recall means your detector is blind**, usually because seasonal
   variance has inflated its threshold.
3. **A robust detector without deseasonalization floods.** Median/MAD fixes outlier-corruption, not
   seasonality.
4. **Alert fatigue is a failure mode, not a nuisance.** 140k false alarms is worse than missing
   anomalies, because it makes the whole channel ignorable.
