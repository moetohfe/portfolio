"""Run the full Detroit 311 pipeline: download -> clean -> SQLite -> SQL analysis -> HTML report.

Usage:
    python run_pipeline.py              # full run (downloads the latest data)
    python run_pipeline.py --skip-download
"""
from __future__ import annotations

import argparse
import logging
import sys
import time

from src import analysis, build_report, clean, fetch_data
from src.config import RAW_CSV


def main() -> int:
    parser = argparse.ArgumentParser(description="Detroit 311 data pipeline")
    parser.add_argument("--skip-download", action="store_true", help="Reuse data/raw/ if present")
    args = parser.parse_args()

    steps = []
    if not (args.skip_download and RAW_CSV.exists()):
        steps.append(("Download data", lambda: fetch_data.main([])))
    steps += [
        ("Clean + load SQLite", clean.main),
        ("Run SQL analysis", analysis.main),
        ("Build HTML report", build_report.main),
    ]
    t0 = time.time()
    for i, (name, fn) in enumerate(steps, 1):
        logging.info("[%d/%d] %s", i, len(steps), name)
        if fn() != 0:
            logging.error("Pipeline stopped at step: %s", name)
            return 1
    logging.info("Done in %.0fs. Next: `streamlit run app.py` or open reports/detroit_311_report.html", time.time() - t0)
    return 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)s  %(message)s")
    sys.exit(main())
