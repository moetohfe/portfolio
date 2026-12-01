"""Unit tests for the cleaning step. Run with:  pytest -q"""
import pandas as pd
import pytest

from src.clean import clean, standardize_columns, to_snake


def raw_frame():
    return pd.DataFrame({
        "ID": [1, 2, 2, 3, 4],
        "Request Type Title": ["Pothole", " Illegal  Dumping ", " Illegal  Dumping ", "Streetlight", None],
        "Status": ["closed", "open", "open", "closed", "open"],
        "Created At": ["2025-01-01 08:00", "2025-01-02 09:00", "2025-01-02 09:00", "2025-01-03 10:00", "2025-01-04"],
        "Closed At": ["2025-01-03 08:00", None, None, "2025-01-01 10:00", None],
        "Council District": ["District 5", "3", "3", 7.0, 1],
        "Latitude": [42.35, 42.30, 42.30, 40.0, 42.4],
        "Longitude": [-83.05, -83.10, -83.10, -83.0, -83.1],
    })


def test_to_snake():
    assert to_snake("Request Type Title") == "request_type_title"
    assert to_snake("createdAt") == "created_at"


def test_standardize_maps_aliases():
    out = standardize_columns(raw_frame())
    assert {"issue_type", "created_at", "closed_at", "council_district"} <= set(out.columns)


def test_missing_required_column_raises():
    with pytest.raises(ValueError):
        standardize_columns(pd.DataFrame({"foo": [1]}))


def test_clean_pipeline():
    df, report = clean(raw_frame())
    assert report["dropped_missing_required"] == 1          # row with no issue type
    assert report["dropped_duplicates"] == 1                # duplicate id 2
    assert len(df) == 3
    assert "Illegal Dumping" in df["issue_type"].tolist()   # whitespace normalized
    # closed before created -> close date nulled, not dropped
    streetlight = df[df.issue_type == "Streetlight"].iloc[0]
    assert pd.isna(streetlight.closed_at) and streetlight.is_closed == 0
    assert pd.isna(streetlight.latitude)                    # outside Detroit
    pothole = df[df.issue_type == "Pothole"].iloc[0]
    assert pothole.days_to_close == pytest.approx(2.0)
    assert pothole.council_district == 5
