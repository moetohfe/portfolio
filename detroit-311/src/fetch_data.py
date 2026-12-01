"""Download the Improve Detroit (311) issues dataset from the City of Detroit Open Data Portal.

Strategy:
  1. Try the portal's one-click CSV export (fastest).
  2. If that fails, page through the ArcGIS FeatureServer REST API and build the CSV ourselves.

Usage:
    python -m src.fetch_data            # full download
    python -m src.fetch_data --limit 20000
"""
from __future__ import annotations

import argparse
import csv
import logging
import sys
import time

import requests

from src.config import ARCGIS_LAYER_URL, CSV_URL, DATA_RAW, RAW_CSV

log = logging.getLogger(__name__)
HEADERS = {"User-Agent": "detroit-311-dashboard (portfolio project)"}


def download_csv_export(timeout: int = 300) -> bool:
    """Stream the portal's CSV export to disk. Returns True on success."""
    log.info("Downloading CSV export from the Detroit Open Data Portal...")
    try:
        with requests.get(CSV_URL, headers=HEADERS, stream=True, timeout=timeout) as r:
            r.raise_for_status()
            ctype = r.headers.get("content-type", "")
            if "html" in ctype.lower():
                log.warning("Portal returned HTML instead of CSV (export may still be generating).")
                return False
            tmp = RAW_CSV.with_suffix(".part")
            size = 0
            with open(tmp, "wb") as f:
                for chunk in r.iter_content(chunk_size=1 << 20):
                    f.write(chunk)
                    size += len(chunk)
            if size < 1000:
                log.warning("CSV export was suspiciously small (%d bytes).", size)
                return False
            tmp.replace(RAW_CSV)
            log.info("Saved %s (%.1f MB)", RAW_CSV, size / 1e6)
            return True
    except requests.RequestException as exc:
        log.warning("CSV export failed: %s", exc)
        return False


def download_via_arcgis(limit: int | None = None, page_size: int = 2000) -> bool:
    """Page through the ArcGIS REST API and write a CSV. Returns True on success."""
    log.info("Falling back to the ArcGIS REST API...")
    query_url = f"{ARCGIS_LAYER_URL}/query"
    offset, written, writer, f = 0, 0, None, None
    try:
        while True:
            params = {
                "where": "1=1",
                "outFields": "*",
                "returnGeometry": "true",
                "outSR": "4326",
                "f": "json",
                "resultOffset": offset,
                "resultRecordCount": page_size,
                "orderByFields": "ObjectId",
            }
            for attempt in range(4):
                try:
                    r = requests.get(query_url, params=params, headers=HEADERS, timeout=120)
                    r.raise_for_status()
                    payload = r.json()
                    if "error" in payload and attempt == 0:
                        # Some layers name the id field differently; drop ordering and retry.
                        params.pop("orderByFields", None)
                        continue
                    break
                except (requests.RequestException, ValueError):
                    if attempt == 3:
                        raise
                    time.sleep(2 ** attempt)
            if "error" in payload:
                raise RuntimeError(payload["error"])

            features = payload.get("features", [])
            if not features:
                break
            for feat in features:
                row = dict(feat.get("attributes", {}))
                geom = feat.get("geometry") or {}
                row.setdefault("longitude", geom.get("x"))
                row.setdefault("latitude", geom.get("y"))
                if writer is None:
                    f = open(RAW_CSV, "w", newline="", encoding="utf-8")
                    writer = csv.DictWriter(f, fieldnames=list(row.keys()), extrasaction="ignore")
                    writer.writeheader()
                writer.writerow(row)
                written += 1
            log.info("  fetched %d rows", written)
            offset += len(features)
            if limit and written >= limit:
                break
            if not payload.get("exceededTransferLimit") and len(features) < page_size:
                break
        return written > 0
    except Exception as exc:  # noqa: BLE001 - surface any failure to the caller
        log.error("ArcGIS download failed: %s", exc)
        return False
    finally:
        if f:
            f.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--limit", type=int, default=None, help="Max rows (ArcGIS mode only)")
    parser.add_argument("--api", action="store_true", help="Skip the CSV export and use the REST API")
    args = parser.parse_args(argv)

    DATA_RAW.mkdir(parents=True, exist_ok=True)
    ok = (not args.api and args.limit is None and download_csv_export()) or download_via_arcgis(args.limit)
    if not ok:
        log.error("Could not download the dataset. Check your connection or download it manually from\n  %s\n"
                  "and save it as %s", CSV_URL, RAW_CSV)
        return 1
    return 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)s  %(message)s")
    sys.exit(main())
