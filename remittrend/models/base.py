"""What every forecasting model has in common.

A model is fitted on the monthly dataset up to some month (the history) and
forecasts the months after it from past remittances alone.
"""

import pandas as pd

TARGET = "cash_remittance_usd_million"
TARGET_YOY = "cash_remittance_yoy_pct"
EXCHANGE_RATE = "php_per_usd_avg"

INTERVAL_LEVEL = 0.95


class Forecaster:
    """Base class. Subclasses set the attributes below and implement fit and forecast."""

    key: str
    name: str
    family: str  # "statistical", "machine learning" or "reference"
    has_intervals: bool = False
    # Where the prediction interval comes from: "model" or "backtest"; None if there is none.
    interval_method: str | None = None
    spec: str = ""

    def fit(self, history: pd.DataFrame) -> "Forecaster":
        raise NotImplementedError

    def forecast(self, horizon: int) -> pd.DataFrame:
        """Columns mean, lower, upper (NaN where the model has no interval), one row per month."""
        raise NotImplementedError

    def details(self) -> dict:
        """Model-specific results for the comparison page: coefficients, feature importance."""
        return {}


def future_months(history: pd.DataFrame, horizon: int) -> pd.PeriodIndex:
    return pd.period_range(history.index[-1] + 1, periods=horizon, freq="M")


class SeasonalNaive(Forecaster):
    """Reference only: each month repeats the same month a year earlier."""

    key = "seasonal_naive"
    name = "Same month last year"
    family = "reference"
    spec = "Seasonal naive"

    def fit(self, history):
        self.history = history
        return self

    def forecast(self, horizon):
        values = list(self.history[TARGET])
        for _ in range(horizon):
            values.append(values[-12])
        return pd.DataFrame(
            {"mean": values[-horizon:], "lower": float("nan"), "upper": float("nan")},
            index=future_months(self.history, horizon),
        )
