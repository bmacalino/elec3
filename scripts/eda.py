"""Steps 1-4 of the midterm notebook as one script: load, clean, check, explore.

Uses the same code as midterm_demo_trimmed.ipynb, cells 1-20. Prints each
check and saves the charts as PNG files instead of showing them.

Run from the project root:
    python scripts/eda.py              # charts go to artifacts/eda/
    python scripts/eda.py --show       # also open each chart in a window
"""

import sys
import warnings
from pathlib import Path

import matplotlib
import numpy as np
import pandas as pd

SHOW = "--show" in sys.argv
if not SHOW:
    matplotlib.use("Agg")  # save charts without opening a window
import matplotlib.pyplot as plt  # noqa: E402
from statsmodels.tsa.seasonal import seasonal_decompose  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from remittrend import countries, ingest  # noqa: E402

warnings.filterwarnings("ignore")
pd.set_option("display.float_format", "{:,.2f}".format)
pd.set_option("display.width", 120)

DATA = ROOT / "data" / "raw"
OUT = ROOT / "artifacts" / "eda"
OUT.mkdir(parents=True, exist_ok=True)

COLORS = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"]
BLUE, GREY = COLORS[0], "#a3a29d"
plt.rcParams.update({"figure.figsize": (11, 4), "axes.spines.top": False, "axes.spines.right": False,
                     "axes.grid": True, "grid.alpha": 0.3, "axes.prop_cycle": plt.cycler(color=COLORS)})

MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]


def heading(text):
    print(f"\n{'=' * 70}\n{text}\n{'=' * 70}")


def save(fig, name):
    path = OUT / name
    fig.savefig(path, dpi=150, bbox_inches="tight")
    print(f"[chart saved: {path.relative_to(ROOT)}]")
    if SHOW:
        plt.show()
    plt.close(fig)


# ---------------------------------------------------------------------------
# 1. Load the raw files
# ---------------------------------------------------------------------------
heading("1. Load the raw files")

raw_remit = pd.read_excel(DATA / "Original_ofwp.xlsx", sheet_name="monthly with personal remit new", header=None)
raw_fx = pd.read_excel(DATA / "Original_ExchangeRate_whole.xlsx", sheet_name="monthly", header=None, usecols="B:E")
raw_cpi = pd.read_csv(DATA / "Original_PSA_PriceIndices.csv", sep=";", skiprows=2, na_values=[".."],
                      encoding="utf-8-sig")

print("Raw remittance sheet:   ", raw_remit.shape)
print("Raw exchange-rate sheet:", raw_fx.shape)
print("Raw inflation file:     ", raw_cpi.shape, "(one row, one column per month)")


# ---------------------------------------------------------------------------
# 2. Clean the data
# ---------------------------------------------------------------------------
heading("2. Clean the data")


def clean_bsp_sheet(year, month, value):
    """Turn a BSP print-layout sheet into one row per month.

    1. copies the year down to every month (the sheet writes it once per year)
    2. records the preliminary flag (years written like '2025p')
    3. keeps only real month rows (drops titles, blank rows and totals)
    4. turns '-' and 'n.a.' into missing values and drops those rows
    5. builds a monthly date index so the sources can be joined on the month
    """
    year = year.astype(str).str.strip()
    table = pd.DataFrame({
        "year": pd.to_numeric(year.str.replace("p", ""), errors="coerce"),
        "preliminary": year.str.endswith("p"),
        "month": month.astype(str).str.strip(),
        "value": pd.to_numeric(value, errors="coerce"),
    })
    has_year = table["year"].notna()
    table[["year", "preliminary"]] = table[["year", "preliminary"]].where(has_year).ffill()
    table = table[table["month"].isin(MONTHS)].dropna(subset=["value"])
    dates = pd.to_datetime(table["year"].astype(int).astype(str) + " " + table["month"], format="%Y %B")
    table.index = pd.PeriodIndex(dates, freq="M", name="month")
    return table


remit = clean_bsp_sheet(raw_remit[1], raw_remit[4], raw_remit[11])
cash = remit["value"].rename("cash")                    # cash remittances, US$ million
preliminary = remit["preliminary"].astype(bool)

rate = clean_bsp_sheet(raw_fx.iloc[:, 0], raw_fx.iloc[:, 1], raw_fx.iloc[:, 2])["value"]  # pesos per US$

cpi = raw_cpi.iloc[0, 2:].astype(float).dropna()       # PSA: one row, columns like '2019 Jan'
cpi.index = pd.PeriodIndex(pd.to_datetime(cpi.index, format="%Y %b"), freq="M", name="month")

print("Cash remittances, last 5 months (US$ million):")
print(cash.tail().to_string())


# ---------------------------------------------------------------------------
# 3. Check data quality
# ---------------------------------------------------------------------------
heading("3. Check data quality")

for name, series in {"Cash remittances": cash, "Exchange rate": rate, "Inflation": cpi}.items():
    expected = len(pd.period_range(series.index.min(), series.index.max(), freq="M"))
    print(f"{name:17} {len(series):4} months, {series.index.min()} to {series.index.max()} | "
          f"missing: {series.isna().sum()}  duplicate months: {series.index.duplicated().sum()}  "
          f"gaps: {expected - series.index.nunique()}")

print("\nPreliminary remittance months:", preliminary.sum(),
      f"({preliminary[preliminary].index.min()} to {preliminary[preliminary].index.max()})")

# Inconsistent entries: the country sheets name the same place differently over the years.
areas = ingest.read_remittances_by_area(DATA / "Original_ofw.xlsx", 2019, 2026)
names = pd.Series(areas["area"].unique())
renamed = names[names != names.map(countries.current_name)]
print("\nDifferent area names in the 2019-2026 sheets:", len(names),
      "| old names mapped to a current name:", len(renamed))
print(pd.DataFrame({"name in 2019-2022 sheets": renamed,
                    "name in 2023-2026 sheets": renamed.map(countries.current_name)})
      .head(5).to_string(index=False))

# Outliers: judged on growth vs. the same month last year, not the raw amount.
cash_yoy = (cash / cash.shift(12) - 1) * 100
growth = cash_yoy["2019-01":]
z = (growth - growth.mean()) / growth.std()
print("\nOutlier months (|z| > 3) in growth vs. same month last year (%):")
print(growth[z.abs() > 3].round(1).to_string())
print("-> kept: April-May 2020 is the COVID lockdown, a real event, not an error.")

fig, ax = plt.subplots(figsize=(11, 3.5))
growth.plot(ax=ax, title="Growth vs. same month last year (%)")
ax.axhline(0, color="grey", lw=0.8)
ax.axvspan(pd.Period("2020-03", "M"), pd.Period("2020-06", "M"), color="red", alpha=0.15)
save(fig, "01_growth_outliers.png")

# Build the final dataset: Jan 2019 to the last month all three sources have.
# Growth is calculated before cutting, so Jan 2019 can be compared with Jan 2018.
rate_yoy = (rate / rate.shift(12) - 1) * 100
end = min(cash.index.max(), rate.index.max(), cpi.index.max())
monthly = pd.DataFrame({
    "cash": cash,
    "cash_yoy": cash_yoy,
    "php_per_usd": rate,
    "php_per_usd_yoy": rate_yoy,
    "inflation": cpi,
    "preliminary": preliminary,
}).loc["2019-01":end]

print("\nFinal dataset:", monthly.shape, "|", monthly.index[0], "to", monthly.index[-1],
      "| missing values:", monthly.isna().sum().sum())
print(monthly.head().to_string())


# ---------------------------------------------------------------------------
# 4. Explore the data
# ---------------------------------------------------------------------------
heading("4. Explore the data")

# Summary statistics
print("Summary statistics:")
print(monthly.drop(columns="preliminary").describe().T.to_string())

# Annual totals and growth (full years only)
counts = monthly["cash"].groupby(monthly.index.year).count()
annual = monthly["cash"].groupby(monthly.index.year).sum()[counts == 12]
print("\nAnnual cash remittances (full years):")
print(pd.DataFrame({"total, US$ million": annual,
                    "growth %": annual.pct_change() * 100}).to_string())

# Seasonal naive vs. YoY: YoY growth is the baseline's error as a % of last year.
print("\nSeasonal naive baseline vs. YoY (last 6 months):")
baseline = cash.shift(12)
sample = pd.DataFrame({"actual": cash, "baseline (same month last yr)": baseline,
                       "error": cash - baseline, "YoY %": cash_yoy}).loc[monthly.index].tail(6)
print(sample.to_string())

# Trend and seasonality
parts = seasonal_decompose(monthly["cash"].to_timestamp(), model="multiplicative", period=12)
seasonal_index = parts.seasonal.iloc[:12].values * 100

fig, ax = plt.subplots(1, 2, figsize=(13, 3.5))
monthly["cash"].to_timestamp().plot(ax=ax[0], color=GREY, lw=1, label="monthly")
parts.trend.plot(ax=ax[0], color=BLUE, lw=2, label="trend (12-month average)")
ax[0].set_title("Trend (US$ million)")
ax[0].legend()
ax[1].bar([m[:3] for m in MONTHS], seasonal_index - 100, bottom=100,
          color=[BLUE if v >= 100 else GREY for v in seasonal_index])
ax[1].axhline(100, color="black", lw=0.8)
ax[1].xaxis.grid(False)
ax[1].set_title("Seasonal index (100 = average month)")
fig.tight_layout()
save(fig, "02_trend_seasonality.png")

print("\nSeasonal index (100 = average month):")
print(pd.Series(seasonal_index, index=[m[:3] for m in MONTHS]).round(1).to_frame("index").T.to_string())

# Do the exchange rate and inflation move with remittances? Growth vs. growth, with lags.
lagged = {}
for lag in [0, 3, 6]:
    lagged[f"{lag} months earlier"] = {
        "Peso per US$ (growth)": monthly["cash_yoy"].corr(monthly["php_per_usd_yoy"].shift(lag)),
        "Inflation": monthly["cash_yoy"].corr(monthly["inflation"].shift(lag)),
    }
correlations = pd.DataFrame(lagged)
print("\nCorrelation with remittance growth:")
print(correlations.round(3).to_string())
strongest = np.abs(correlations.values).max()
print(f"-> strongest |r| = {strongest:.2f}: too weak to use the exchange rate or inflation as model inputs.")

fig, ax = plt.subplots(1, 2, figsize=(13, 3.5))
ax[0].scatter(monthly["php_per_usd_yoy"], monthly["cash_yoy"], color=BLUE, alpha=0.7)
ax[0].set_xlabel("Peso per US$, growth %")
ax[0].set_ylabel("Remittance growth %")
ax[0].set_title("Remittance growth vs. exchange-rate growth")
ax[1].scatter(monthly["inflation"], monthly["cash_yoy"], color=COLORS[1], alpha=0.7)
ax[1].set_xlabel("Inflation %")
ax[1].set_title("Remittance growth vs. inflation")
fig.tight_layout()
save(fig, "03_indicator_scatter.png")

# Save the cleaned dataset for the modelling steps.
csv_path = OUT / "monthly_clean.csv"
monthly.to_csv(csv_path)
print(f"\nCleaned dataset saved: {csv_path.relative_to(ROOT)}")
