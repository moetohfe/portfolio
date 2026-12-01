"""Project-wide paths and data-source settings."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_RAW = ROOT / "data" / "raw"
DATA_PROCESSED = ROOT / "data" / "processed"
SQL_DIR = ROOT / "sql"
REPORTS_DIR = ROOT / "reports"
DB_PATH = DATA_PROCESSED / "detroit_311.db"
RAW_CSV = DATA_RAW / "improve_detroit_issues.csv"
CLEAN_CSV = DATA_PROCESSED / "issues_clean.csv"

# City of Detroit Open Data Portal -> "Improve Detroit Issues" (non-emergency 311 requests)
DATASET_ITEM_ID = "9f6987d3fd1b4b7a9d1689ab86ef29e8"
CSV_URL = f"https://data.detroitmi.gov/api/download/v1/items/{DATASET_ITEM_ID}/csv?layers=0"
ARCGIS_LAYER_URL = (
    "https://services2.arcgis.com/qvkbeam7Wirps6zC/arcgis/rest/services/"
    "improve_detroit/FeatureServer/0"
)
DATASET_PAGE = "https://data.detroitmi.gov/datasets/detroitmi::improve-detroit-issues"

# Rough bounding box for the City of Detroit, used to drop bad coordinates.
DETROIT_BBOX = {"lat_min": 42.25, "lat_max": 42.46, "lon_min": -83.29, "lon_max": -82.90}
