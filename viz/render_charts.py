#!/usr/bin/env python3
"""Render the six dashboard charts from results/summary.json.

The TypeScript engine emits the summary; this helper draws the figures. Palette 'Ledger Red'.
Usage: python viz/render_charts.py [results_dir]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

_C = ["#1D3557", "#457B9D", "#A8DADC", "#E9C46A", "#E76F51", "#C1121F"]
_BG, _GRID, _ACCENT, _OK = "#F4F4F2", "#DCDDD8", "#C1121F", "#2A9D8F"
_SHORT = {
    "static_threshold": "static",
    "rolling_zscore": "rolling z-score",
    "rolling_robust_mad": "robust MAD",
    "seasonal_robust": "seasonal-robust",
}


def _style() -> None:
    matplotlib.rcParams.update(
        {
            "figure.facecolor": _BG, "axes.facecolor": _BG, "savefig.facecolor": _BG,
            "axes.edgecolor": _GRID, "axes.grid": True, "grid.color": _GRID,
            "grid.alpha": 0.7, "font.size": 10, "axes.titlesize": 12,
        }
    )


def main() -> None:
    results = Path(sys.argv[1] if len(sys.argv) > 1 else "results")
    s = json.loads((results / "summary.json").read_text())
    out = results / "figures"
    out.mkdir(parents=True, exist_ok=True)
    _style()
    rs = s["results"]
    names = [_SHORT.get(r["detector"], r["detector"]) for r in rs]

    def bar(vals, title, ylabel, fname, accent_max=True, fmt="{:.3f}", logy=False):
        fig, ax = plt.subplots(figsize=(7.8, 4.6))
        pick = (max if accent_max else min)(range(len(vals)), key=lambda i: vals[i])
        cols = [_OK if i == pick else _C[1] for i in range(len(vals))]
        b = ax.bar(names, vals, color=cols)
        if logy:
            ax.set_yscale("log")
        ax.set(ylabel=ylabel, title=title)
        ax.tick_params(axis="x", rotation=12)
        for bar_, v in zip(b, vals, strict=True):
            ax.text(bar_.get_x() + bar_.get_width() / 2, v, fmt.format(v),
                    ha="center", va="bottom", fontsize=8)
        fig.tight_layout()
        fig.savefig(out / fname, dpi=130)
        plt.close(fig)

    bar([r["f1"] for r in rs], "F1 (anomaly detection quality)", "F1", "chart_1.png")
    bar([r["precision"] for r in rs], "Precision (1 - false-alarm fraction of alerts)", "precision", "chart_2.png")
    bar([r["recall"] for r in rs], "Recall (true anomalies caught)", "recall", "chart_3.png")
    bar([r["falsePositiveRate"] for r in rs], "False-positive rate (alert fatigue)", "FP rate",
        "chart_4.png", accent_max=False, fmt="{:.4f}")
    bar([max(1, r["alerts"]) for r in rs], "Alert volume (log scale)", "alerts", "chart_5.png",
        fmt="{:.0f}", logy=True)

    # 6. precision-recall scatter.
    fig, ax = plt.subplots(figsize=(7.8, 4.6))
    for i, r in enumerate(rs):
        ax.scatter(r["recall"], r["precision"], s=180, color=_C[i if i < len(_C) else 0])
        ax.annotate(names[i], (r["recall"], r["precision"]), fontsize=9,
                    xytext=(6, 4), textcoords="offset points")
    ax.set(xlabel="recall", ylabel="precision", title="Precision vs recall by detector",
           xlim=(-0.05, 1.05), ylim=(-0.05, 1.05))
    fig.tight_layout()
    fig.savefig(out / "chart_6.png", dpi=130)
    plt.close(fig)
    print(f"wrote 6 charts to {out}")


if __name__ == "__main__":
    main()
