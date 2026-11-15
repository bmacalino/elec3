"""XGBoost experiments: wider settings search and extra features.

Does not change the pipeline. Each variant is scored the same way as the model
comparison: settings chosen again on the months before each of the five
rolling windows, then a 12-month forecast scored against what happened. The
current XGBoost is the baseline; each variant gets a Diebold-Mariano test
against it.

Run from the project root:
    python scripts/xgb_experiments.py            # all variants
    python scripts/xgb_experiments.py base wide  # only these
"""

import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import GridSearchCV, RandomizedSearchCV, TimeSeriesSplit

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from remittrend import config, dataset, evaluate  # noqa: E402
from remittrend.models import ml  # noqa: E402
from remittrend.models.base import TARGET, TARGET_YOY, future_months  # noqa: E402

# Features that use only months at least a forecast horizon back are always
# known when forecasting, so no future value has to be assumed.
KNOWN_LAG = config.FORECAST_HORIZON
TOP_COUNTRIES = {
    "United States of America": "us",
    "Singapore": "sg",
    "Saudi Arabia": "sa",
    "Japan": "jp",
    "United Kingdom": "uk",
    "United Arab Emirates": "ae",
}
COVID = (pd.Period("2020-04", "M"), pd.Period("2021-06", "M"))

WIDE_GRID = {
    "n_estimators": [200, 500, 1000],
    "learning_rate": [0.01, 0.03, 0.05],
    "max_depth": [1, 2, 3],
    "min_child_weight": [1, 3, 5],
    "subsample": [0.6, 0.8, 1.0],
    "colsample_bytree": [0.6, 0.8, 1.0],
    "reg_lambda": [1, 5, 10],
    "reg_alpha": [0, 0.5, 1],
    "gamma": [0, 0.5],
}
RANDOM_DRAWS = 60


# ---------------------------------------------------------------- data

def load() -> pd.DataFrame:
    """The monthly dataset with the source and country columns the features need."""
    monthly = dataset.read_monthly()
    by_source = dataset.read_csv(config.PROCESSED_DIR / "by_source.csv").set_index("month")
    monthly["land_share"] = by_source["land_based_usd_million"] / by_source[TARGET]
    by_country = dataset.read_csv(config.PROCESSED_DIR / "by_country.csv")
    wide = by_country.pivot_table(index="month", columns="country", values=TARGET, aggfunc="sum")
    for country, code in TOP_COUNTRIES.items():
        monthly[f"share_{code}"] = wide[country] / monthly[TARGET]
    # Real exchange rate, year on year: the peso's change against the dollar
    # less Philippine inflation, i.e. what a remitted dollar buys at home.
    monthly["real_fx_yoy"] = (
        (1 + monthly["php_per_usd_yoy_pct"] / 100) / (1 + monthly["inflation_yoy_pct"] / 100) - 1
    ) * 100
    monthly["fx_shock"] = monthly["php_per_usd_avg"] - monthly["php_per_usd_avg"].rolling(12).mean()
    return monthly


# ---------------------------------------------------------------- features
# Each extra adds columns to the base features. Extras may be NaN in early
# months; XGBoost handles missing values, so those rows are kept.

def extra_lag12(frame, f):
    change = frame[TARGET_YOY]
    f["remittance_yoy_lag12"] = change.shift(12)
    f["remittance_yoy_std6"] = change.shift(1).rolling(6).std()


def extra_calendar(frame, f):
    month = frame.index.month
    f["month_sin"] = np.sin(2 * np.pi * month / 12)
    f["month_cos"] = np.cos(2 * np.pi * month / 12)
    f["december"] = (month == 12).astype(int)


def extra_covid(frame, f):
    f["covid"] = ((frame.index >= COVID[0]) & (frame.index <= COVID[1])).astype(int)


def extra_source(frame, f):
    f["land_share_lag12"] = frame["land_share"].shift(KNOWN_LAG)


def extra_country(frame, f):
    for code in TOP_COUNTRIES.values():
        f[f"share_{code}_lag12"] = frame[f"share_{code}"].shift(KNOWN_LAG)


def extra_indicators(frame, f):
    for column in ("php_per_usd_yoy_pct", "inflation_yoy_pct", "real_fx_yoy", "fx_shock"):
        f[f"{column}_lag12"] = frame[column].shift(KNOWN_LAG)


EXTRAS = {
    "lag12": extra_lag12,
    "calendar": extra_calendar,
    "covid": extra_covid,
    "source": extra_source,
    "country": extra_country,
    "indicators": extra_indicators,
}


def make_features(frame: pd.DataFrame, extras: tuple[str, ...]) -> tuple[pd.DataFrame, list[str]]:
    """Base features (as in the pipeline) plus the extras; also the base column names."""
    features = ml.make_features(frame)
    base = list(features.columns)
    for name in extras:
        EXTRAS[name](frame, features)
    return features, base


def training_set(history, extras):
    features, base = make_features(history, extras)
    features = features.dropna(subset=base)
    return features, history.loc[features.index, TARGET_YOY]


# ---------------------------------------------------------------- model

class Variant(ml.TreeForecaster):
    """XGBoost with extra features and its own settings search."""

    def __init__(self, label, extras=(), grid="base", params=None):
        super().__init__("xgb", label, "xgboost", params or {})
        self.extras = tuple(extras)
        self.grid = grid

    def unfitted(self):
        return Variant(self.name, self.extras, self.grid, self.params)

    def tuned(self, history):
        features, target = training_set(history, self.extras)
        cv = TimeSeriesSplit(n_splits=ml.CV_SPLITS)
        estimator = ml.ESTIMATORS["xgboost"]({})
        if self.grid == "wide":
            search = RandomizedSearchCV(
                estimator, WIDE_GRID, n_iter=RANDOM_DRAWS, cv=cv,
                scoring="neg_root_mean_squared_error", n_jobs=-1, random_state=config.RANDOM_SEED,
            )
        else:
            search = GridSearchCV(
                estimator, ml.PARAM_GRIDS["xgboost"], cv=cv,
                scoring="neg_root_mean_squared_error", n_jobs=-1,
            )
        search.fit(features, target)
        return Variant(self.name, self.extras, self.grid, search.best_params_)

    def fit(self, history):
        self.history = history
        features, target = training_set(history, self.extras)
        self.training_rows = len(features)
        self.feature_names = list(features.columns)
        self.estimator = ml.ESTIMATORS["xgboost"](self.params).fit(features, target)
        self.interval_half_width = None
        return self

    def forecast(self, horizon):
        months = self.history.index.append(future_months(self.history, horizon))
        frame = self.history.reindex(months)
        for month in frame.index[-horizon:]:
            row = make_features(frame.loc[:month], self.extras)[0].iloc[[-1]]
            change = float(self.estimator.predict(row[self.feature_names])[0])
            frame.loc[month, TARGET_YOY] = change
            frame.loc[month, TARGET] = frame.loc[month - 12, TARGET] * (1 + change / 100)
        mean = frame[TARGET].iloc[-horizon:].to_numpy(dtype=float)
        nan = np.full(horizon, np.nan)
        return pd.DataFrame({"mean": mean, "lower": nan, "upper": nan}, index=frame.index[-horizon:])


VARIANTS = {
    "base": Variant("Baseline (current XGBoost)"),
    "wide": Variant("A: wider settings search", grid="wide"),
    "lag12": Variant("B1: + lag 12 and volatility", ["lag12"]),
    "calendar": Variant("B2: + month sin/cos, December", ["calendar"]),
    "covid": Variant("B3: + COVID flag", ["covid"]),
    "source": Variant("B4: + land-based share, lag 12", ["source"]),
    "country": Variant("B5: + top-country shares, lag 12", ["country"]),
    "indicators": Variant("B6: + FX, inflation, real FX, FX shock, lag 12", ["indicators"]),
    "lag12_calendar": Variant("B1 + B2", ["lag12", "calendar"]),
    "lag12_covid": Variant("B1 + B3", ["lag12", "covid"]),
    "lag12_calendar_covid": Variant("B1 + B2 + B3", ["lag12", "calendar", "covid"]),
    "lag12_wide": Variant("B1 + wider search", ["lag12"], "wide"),
    "own_all": Variant("B1-B5 together", ["lag12", "calendar", "covid", "source", "country"]),
    "own_all_wide": Variant("B1-B5 + wider search", ["lag12", "calendar", "covid", "source", "country"], "wide"),
}


# ---------------------------------------------------------------- run

def score(variant: Variant, monthly: pd.DataFrame, origins) -> dict:
    windows = []
    for origin in origins:
        model = variant.tuned(monthly.loc[:origin])
        result = evaluate.evaluate_at(model, monthly, origin)
        windows.append({"rmse": result["rmse"], "errors": result["errors"], "spec": model.spec})
    return {
        "rolling_rmse": float(np.mean([w["rmse"] for w in windows])),
        "test_rmse": windows[-1]["rmse"],
        "errors": [e for w in windows for e in w["errors"]],
        "windows": [w["rmse"] for w in windows],
        "test_spec": windows[-1]["spec"],
    }


def main(names):
    monthly = load()
    origins = evaluate.rolling_origins(monthly)
    print(f"Data {monthly.index[0]} to {monthly.index[-1]}; windows from {', '.join(map(str, origins))}\n")
    results = {}
    for name in ["base", *[n for n in names if n != "base"]]:
        start = time.time()
        results[name] = score(VARIANTS[name], monthly, origins)
        print(f"  {name:<14} rolling RMSE {results[name]['rolling_rmse']:7.2f}  ({time.time() - start:.0f}s)")

    base = results["base"]
    rows = []
    for name, r in results.items():
        dm = None if name == "base" else evaluate.diebold_mariano(
            r["errors"], base["errors"], lags=config.FORECAST_HORIZON - 1
        )
        rows.append({
            "variant": VARIANTS[name].name,
            "rolling_rmse": round(r["rolling_rmse"], 2),
            "vs_base_pct": round((r["rolling_rmse"] / base["rolling_rmse"] - 1) * 100, 1),
            "test_rmse": round(r["test_rmse"], 2),
            "windows": " / ".join(f"{w:.1f}" for w in r["windows"]),
            "dm_p": None if dm is None or dm["p_value"] is None else round(dm["p_value"], 3),
            "settings_last_window": r["test_spec"],
        })
    table = pd.DataFrame(rows)
    with pd.option_context("display.width", 250, "display.max_colwidth", 60):
        print("\n", table.drop(columns="settings_last_window").to_string(index=False))
    out = config.ROOT / "paper" / "tables" / "xgb_experiments.csv"
    table.to_csv(out, index=False)
    print(f"\nSaved {out.relative_to(config.ROOT)}")


if __name__ == "__main__":
    main(sys.argv[1:] or list(VARIANTS))
