"""ARIMA and SARIMA on the remittance series alone, with a longer history.

Does not change the pipeline. The pipeline's study period starts in 2019-01
because the inflation series does; ARIMA and SARIMA use no indicators, so they
can be trained on the whole BSP remittance series (from 2005-01). Each variant
is scored the same way as the model comparison: orders chosen again on the
months before each of the five rolling windows, then a 12-month forecast scored
against what happened. The windows are the pipeline's, so the numbers line up
with paper/tables/07_model_comparison.csv. Each variant gets a Diebold-Mariano
test against the pipeline's model of the same kind (history from 2019-01).

Run from the project root:
    python scripts/arima_experiments.py              # all variants
    python scripts/arima_experiments.py sarima_2005  # only these
"""

import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from remittrend import config, dataset, evaluate, ingest  # noqa: E402
from remittrend.models.arima import ArimaForecaster, select_order  # noqa: E402
from remittrend.models.base import TARGET  # noqa: E402


def load_remittances() -> pd.DataFrame:
    """The full BSP cash remittance series, up to the pipeline's last month."""
    raw = ingest.read_remittances(config.RAW_INPUTS[0].find())
    end = dataset.read_monthly().index[-1]
    return raw.loc[:end, [TARGET]]


class LogArima(ArimaForecaster):
    """ARIMA on the log of remittances; forecasts and bounds converted back."""

    def fit(self, history):
        logged = history.copy()
        logged[TARGET] = np.log(history[TARGET])
        super().fit(logged)
        self.history = history
        return self

    def forecast(self, horizon):
        return np.exp(super().forecast(horizon))


class Variant:
    def __init__(self, label, seasonal, start, log=False):
        self.label = label
        self.seasonal = seasonal
        self.start = pd.Period(start, "M")
        self.log = log

    def tuned(self, history):
        series = history[TARGET]
        chosen = select_order(np.log(series) if self.log else series, seasonal=self.seasonal)
        cls = LogArima if self.log else ArimaForecaster
        key = "sarima" if self.seasonal else "arima"
        model = cls(key, self.label, chosen["order"], chosen["seasonal_order"], chosen["trend"])
        if self.log:
            model.spec += " on log"
        return model


VARIANTS = {}
for seasonal, kind in ((False, "arima"), (True, "sarima")):
    name = kind.upper()
    VARIANTS[f"{kind}_2019"] = Variant(f"{name}, from 2019 (pipeline)", seasonal, "2019-01")
    VARIANTS[f"{kind}_2015"] = Variant(f"{name}, from 2015", seasonal, "2015-01")
    VARIANTS[f"{kind}_2010"] = Variant(f"{name}, from 2010", seasonal, "2010-01")
    VARIANTS[f"{kind}_2005"] = Variant(f"{name}, from 2005 (all)", seasonal, "2005-01")
    VARIANTS[f"{kind}_2005_log"] = Variant(f"{name}, from 2005, log", seasonal, "2005-01", log=True)


def score(variant: Variant, series: pd.DataFrame, origins) -> dict:
    data = series.loc[variant.start :]
    windows = []
    for origin in origins:
        model = variant.tuned(data.loc[:origin])
        result = evaluate.evaluate_at(model, data, origin)
        windows.append({
            "rmse": result["rmse"], "mape": result["mape"], "errors": result["errors"],
            "coverage": result.get("coverage"), "spec": model.spec,
        })
    inside = sum(w["coverage"]["inside"] for w in windows if w["coverage"])
    months = sum(w["coverage"]["months"] for w in windows if w["coverage"])
    return {
        "rolling_rmse": float(np.mean([w["rmse"] for w in windows])),
        "rolling_mape": float(np.mean([w["mape"] for w in windows])),
        "test_rmse": windows[-1]["rmse"],
        "errors": [e for w in windows for e in w["errors"]],
        "windows": [w["rmse"] for w in windows],
        "coverage_pct": 100 * inside / months if months else None,
        "train_months": len(data.loc[: origins[-1]]),
        "test_spec": windows[-1]["spec"],
    }


def pipeline_reference() -> dict:
    """Rolling RMSE of every model in the last pipeline run, for comparison."""
    path = config.ARTIFACTS_DIR / "metrics.json"
    if not path.exists():
        return {}
    return {row["name"]: row["rolling_rmse"] for row in json.loads(path.read_text())["models"]}


def main(names):
    series = load_remittances()
    origins = evaluate.rolling_origins(dataset.read_monthly())
    print(f"Remittances {series.index[0]} to {series.index[-1]}; "
          f"windows from {', '.join(map(str, origins))}\n")

    wanted = names or list(VARIANTS)
    # The pipeline variants are the baselines for the significance tests.
    for kind in {name.split("_")[0] for name in wanted}:
        if f"{kind}_2019" not in wanted:
            wanted.insert(0, f"{kind}_2019")

    results = {}
    for name in wanted:
        start = time.time()
        results[name] = score(VARIANTS[name], series, origins)
        print(f"  {name:<16} rolling RMSE {results[name]['rolling_rmse']:7.2f}  ({time.time() - start:.0f}s)")

    rows = []
    for name, r in results.items():
        base = results[f"{name.split('_')[0]}_2019"]
        dm = None if r is base else evaluate.diebold_mariano(
            r["errors"], base["errors"], lags=config.FORECAST_HORIZON - 1
        )
        rows.append({
            "variant": VARIANTS[name].label,
            "train_months": r["train_months"],
            "rolling_rmse": round(r["rolling_rmse"], 2),
            "vs_2019_pct": round((r["rolling_rmse"] / base["rolling_rmse"] - 1) * 100, 1),
            "rolling_mape": round(r["rolling_mape"], 2),
            "test_rmse": round(r["test_rmse"], 2),
            "interval_coverage_pct": None if r["coverage_pct"] is None else round(r["coverage_pct"], 1),
            "windows": " / ".join(f"{w:.1f}" for w in r["windows"]),
            "dm_p": None if dm is None or dm["p_value"] is None else round(dm["p_value"], 3),
            "orders_last_window": r["test_spec"],
        })
    table = pd.DataFrame(rows)
    with pd.option_context("display.width", 250, "display.max_colwidth", 60):
        print("\n", table.to_string(index=False))

    reference = pipeline_reference()
    if reference:
        print("\nLast pipeline run, rolling RMSE: "
              + ", ".join(f"{k} {v:.2f}" for k, v in reference.items()))

    out = config.ROOT / "paper" / "tables" / "arima_experiments.csv"
    table.to_csv(out, index=False)
    print(f"\nSaved {out.relative_to(config.ROOT)}")


if __name__ == "__main__":
    main(sys.argv[1:])
