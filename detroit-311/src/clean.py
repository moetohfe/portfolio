"""Clean and validate the raw Improve Detroit export, then load it into SQLite.

The city has changed column names across versions of this dataset, so columns are matched
against a list of known aliases instead of being hard-coded.

Usage:
    python -m src.clean
"""
from __future__ import annotations

import logging
import re
import sqlite3
import sys

import numpy as np
import pandas as pd

from src.config import CLEAN_CSV, DATA_PROCESSED, DB_PATH, DETROIT_BBOX, RAW_CSV, SQL_DIR

log = logging.getLogger(__name__)

# canonical name -> aliases seen in different versions of the dataset (already snake_cased)
COLUMN_ALIASES: dict[str, list[str]] = {
    "issue_id": ["issue_id", "ticket_id", "id", "request_id", "objectid", "object_id"],
    "issue_type": ["request_type_title", "issue_type", "request_type", "category", "summary", "type"],
    "status": ["status", "ticket_status", "issue_status"],
    "description": ["description", "issue_description", "details"],
    "created_at": ["created_at", "ticket_created_date_time", "created_date", "opened_at", "date_created"],
    "acknowledged_at": ["acknowledged_at", "date_acknowledged", "ticket_acknowledged_date_time", "acknowledged_date"],
    "closed_at": ["closed_at", "ticket_closed_date_time", "closed_date", "date_closed"],
    "address": ["address", "street_address", "location_address"],
    "neighborhood": ["neighborhood", "neighborhood_name", "nhood"],
    "council_district": ["council_district", "district", "councildistrict"],
    "zip_code": ["zip_code", "zip", "zipcode", "postal_code"],
    "latitude": ["latitude", "lat", "y"],
    "longitude": ["longitude", "lng", "lon", "long", "x"],
    "report_source": ["report_method", "source", "channel", "submitted_via"],
}

REQUIRED = ["issue_type", "created_at"]


def to_snake(name: str) -> str:
    name = re.sub(r"(?<=[a-z0-9])([A-Z])", r"_\1", str(name).strip())
    return re.sub(r"[^0-9a-zA-Z]+", "_", name).strip("_").lower()


def standardize_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Rename raw columns to canonical names; keep only the columns we use."""
    df = df.rename(columns={c: to_snake(c) for c in df.columns})
    mapping: dict[str, str] = {}
    for canonical, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in df.columns and alias not in mapping:
                mapping[alias] = canonical
                break
    found = set(mapping.values())
    missing = [c for c in REQUIRED if c not in found]
    if missing:
        raise ValueError(f"Required columns not found: {missing}. Columns present: {list(df.columns)}")
    log.info("Column mapping: %s", mapping)
    out = df[list(mapping)].rename(columns=mapping)
    for col in COLUMN_ALIASES:
        if col not in out.columns:
            out[col] = np.nan
    return out[list(COLUMN_ALIASES)]


KNOWN_DATE_FORMATS = ["%m/%d/%Y %I:%M:%S %p", "%Y-%m-%dT%H:%M:%S.%fZ", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M"]


def parse_datetime(series: pd.Series) -> pd.Series:
    """Parse portal timestamps (UTC) into naive Detroit local time.

    The portal's CSV export writes UTC times like '7/14/2014 4:54:47 PM' with no offset. Request
    volume peaks at 13:00-19:00 in the raw data, which is 9 AM-3 PM in Detroit, confirming UTC.
    Known formats are tried first because format="mixed" parses row by row and is ~100x slower.
    """
    if pd.api.types.is_numeric_dtype(series):
        dt = pd.to_datetime(series, unit="ms", errors="coerce", utc=True)
    else:
        s = series.astype("string").str.strip()
        dt = pd.Series(pd.NaT, index=series.index, dtype="datetime64[ns, UTC]")
        for fmt in KNOWN_DATE_FORMATS:
            todo = dt.isna() & s.notna()
            if not todo.any():
                break
            dt.loc[todo] = pd.to_datetime(s[todo], format=fmt, errors="coerce", utc=True)
        todo = dt.isna() & s.notna()
        if todo.any():
            dt.loc[todo] = pd.to_datetime(s[todo], errors="coerce", utc=True, format="mixed")
    return dt.dt.tz_convert("America/Detroit").dt.tz_localize(None)


def tidy_issue_type(s: pd.Series) -> pd.Series:
    """Make internal labels readable: 'DPW - Debris Removal - DPW USE ONLY' -> 'DPW - Debris Removal'."""
    s = s.str.replace(r"\s+", " ", regex=True)
    s = s.str.replace(r"\s*[-–]?\s*\(?\b(?:DPW\s+)?(?:use\s+)?only\)?\s*$", "", regex=True, case=False)
    return s.str.strip(" -")


def clean(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Return the cleaned frame and a data-quality report."""
    report: dict[str, int | float] = {"rows_raw": len(df)}
    df = standardize_columns(df)

    for col in ["created_at", "acknowledged_at", "closed_at"]:
        df[col] = parse_datetime(df[col])

    text_cols = ["issue_type", "status", "description", "address", "neighborhood", "report_source"]
    for col in text_cols:
        df[col] = df[col].astype("string").str.strip().replace({"": pd.NA})
    df["issue_type"] = tidy_issue_type(df["issue_type"])
    df["status"] = df["status"].str.title()

    # Council districts arrive as "District 5", "5", 5.0 ...
    df["council_district"] = pd.to_numeric(
        df["council_district"].astype("string").str.extract(r"(\d+)", expand=False), errors="coerce"
    ).astype("Int64")
    df["zip_code"] = df["zip_code"].astype("string").str.extract(r"(\d{5})", expand=False)

    # Drop rows we cannot analyse
    before = len(df)
    df = df.dropna(subset=["issue_type", "created_at"])
    report["dropped_missing_required"] = before - len(df)

    before = len(df)
    if df["issue_id"].notna().any():
        df = df.drop_duplicates(subset=["issue_id"], keep="last")
    else:
        df = df.drop_duplicates()
    report["dropped_duplicates"] = before - len(df)

    # Impossible dates: closed before created -> null out the close date (don't drop the issue)
    bad_close = df["closed_at"].notna() & (df["closed_at"] < df["created_at"])
    report["invalid_close_dates_nulled"] = int(bad_close.sum())
    df.loc[bad_close, "closed_at"] = pd.NaT
    bad_ack = df["acknowledged_at"].notna() & (df["acknowledged_at"] < df["created_at"])
    df.loc[bad_ack, "acknowledged_at"] = pd.NaT

    # Coordinates outside Detroit -> null
    for col in ["latitude", "longitude"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    b = DETROIT_BBOX
    in_city = df["latitude"].between(b["lat_min"], b["lat_max"]) & df["longitude"].between(b["lon_min"], b["lon_max"])
    report["coords_outside_detroit_nulled"] = int((df["latitude"].notna() & ~in_city).sum())
    df.loc[~in_city, ["latitude", "longitude"]] = np.nan

    # Derived features
    df["is_closed"] = df["closed_at"].notna().astype(int)
    df["days_to_close"] = ((df["closed_at"] - df["created_at"]).dt.total_seconds() / 86400).round(2)
    df["hours_to_ack"] = ((df["acknowledged_at"] - df["created_at"]).dt.total_seconds() / 3600).round(2)
    df["created_date"] = df["created_at"].dt.strftime("%Y-%m-%d")
    df["created_month"] = df["created_at"].dt.strftime("%Y-%m")
    df["created_year"] = df["created_at"].dt.year
    df["created_dow"] = df["created_at"].dt.day_name()
    df["created_hour"] = df["created_at"].dt.hour

    df = df.sort_values("created_at").reset_index(drop=True)
    report["rows_clean"] = len(df)
    report["pct_closed"] = round(100 * df["is_closed"].mean(), 1) if len(df) else 0.0
    report["pct_with_coords"] = round(100 * df["latitude"].notna().mean(), 1) if len(df) else 0.0
    report["date_min"] = str(df["created_at"].min())
    report["date_max"] = str(df["created_at"].max())
    return df, report


def load_sqlite(df: pd.DataFrame) -> None:
    DATA_PROCESSED.mkdir(parents=True, exist_ok=True)
    out = df.copy()
    for col in ["created_at", "acknowledged_at", "closed_at"]:
        out[col] = out[col].dt.strftime("%Y-%m-%d %H:%M:%S")
    with sqlite3.connect(DB_PATH) as con:
        con.executescript((SQL_DIR / "schema.sql").read_text())
        out.to_sql("issues", con, if_exists="append", index=False)
        con.executescript((SQL_DIR / "views.sql").read_text())
    log.info("Loaded %d rows into %s", len(out), DB_PATH)


def main() -> int:
    if not RAW_CSV.exists():
        log.error("Raw data not found at %s. Run `python -m src.fetch_data` first.", RAW_CSV)
        return 1
    log.info("Reading %s ...", RAW_CSV)
    raw = pd.read_csv(RAW_CSV, low_memory=False)
    df, report = clean(raw)
    for k, v in report.items():
        log.info("  %-32s %s", k, v)
    df.to_csv(CLEAN_CSV, index=False)
    load_sqlite(df)
    pd.Series(report).to_json(DATA_PROCESSED / "data_quality_report.json", indent=2)
    return 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)s  %(message)s")
    sys.exit(main())
