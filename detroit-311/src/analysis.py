"""Run every query in sql/analysis_queries.sql and write the results plus auto-generated findings.

Outputs:
    reports/tables/<query_name>.csv
    reports/findings.md

Usage:
    python -m src.analysis
"""
from __future__ import annotations

import logging
import re
import sqlite3
import sys

import pandas as pd

from src.config import DB_PATH, REPORTS_DIR, SQL_DIR

log = logging.getLogger(__name__)
TABLES_DIR = REPORTS_DIR / "tables"


def load_named_queries(path=SQL_DIR / "analysis_queries.sql") -> dict[str, str]:
    """Split a .sql file on '-- name: <id>' markers."""
    text = path.read_text()
    parts = re.split(r"^--\s*name:\s*(\w+)\s*$", text, flags=re.MULTILINE)
    return {parts[i]: parts[i + 1].strip() for i in range(1, len(parts), 2)}


def run_all(con: sqlite3.Connection) -> dict[str, pd.DataFrame]:
    results = {}
    for name, sql in load_named_queries().items():
        results[name] = pd.read_sql_query(sql, con)
        log.info("  %-30s %5d rows", name, len(results[name]))
    return results


def write_findings(r: dict[str, pd.DataFrame]) -> str:
    """Turn query results into plain-English findings."""
    k = r["headline_kpis"].iloc[0]
    lines = [
        "# Key Findings: Detroit 311 (Improve Detroit) Requests",
        "",
        f"_Data: {int(k.total_requests):,} non-emergency service requests from "
        f"{k.first_request} to {k.last_request}, City of Detroit Open Data Portal._",
        "",
    ]

    top = r["top_issue_types"]
    if len(top) >= 3:
        share3 = top.head(3)["pct_of_all"].sum()
        lines.append(
            f"1. **Three issue types drive {share3:.0f}% of all requests:** "
            + ", ".join(f"{t} ({p:.0f}%)" for t, p in zip(top.issue_type.head(3), top.pct_of_all.head(3)))
            + "."
        )

    lines.append(
        f"2. **{k.pct_closed:.0f}% of requests have been closed, with a median of "
        f"{k.median_days_to_close:.1f} days** from report to close. The average is much higher "
        f"({k.avg_days_to_close:.0f} days) because a small number of tickets stay open for months or years, "
        "so the median is the more honest measure of a typical resident's wait."
    )

    # Compare only common, real service types: skip catch-all categories like
    # "Other - Not within City jurisdiction" that close administratively.
    med = r["median_days_to_close_by_type"]
    med = med[(med.closed_requests >= 5000) & ~med.issue_type.str.contains(r"^Other|jurisdiction", case=False)]
    med = med.sort_values("median_days_to_close", ascending=False)
    if len(med) >= 4:
        slow, fast = med.head(2), med.tail(2).iloc[::-1]
        fmt = lambda rows: " and ".join(  # noqa: E731
            f"*{t}* ({d:.0f} days)" if d >= 10 else f"*{t}* ({d:.1f} days)" for t, d in zip(rows.issue_type, rows.median_days_to_close))
        lines.append(
            "3. **Speed varies widely by issue type.** Among common requests (5,000+ closed), "
            f"the slowest are {fmt(slow)}, while {fmt(fast)} are typically closed within a few days."
        )

    yoy = r["yoy_growth_by_type"].dropna(subset=["pct_change"])
    if len(yoy):
        up, down = yoy.iloc[0], yoy.iloc[-1]
        lines.append(
            f"4. **Fastest-growing issue ({int(up.prev_year)} to {int(up.last_year)}):** {up.issue_type} "
            f"({up['pct_change']:+.0f}%). Biggest decline: {down.issue_type} ({down['pct_change']:+.0f}%)."
        )

    dist = r["district_scorecard"].merge(r["median_days_by_district"], on="council_district", how="left")
    if len(dist):
        busiest = dist.sort_values("requests", ascending=False).iloc[0]
        quietest = dist.sort_values("requests").iloc[0]
        fastest = dist.sort_values("median_days_to_close").iloc[0]
        slowest = dist.sort_values("median_days_to_close").iloc[-1]
        lines.append(
            f"5. **District {int(busiest.council_district)} files the most requests** "
            f"({int(busiest.requests):,}, vs. {int(quietest.requests):,} in District "
            f"{int(quietest.council_district)}). Service speed is fairly even across the city: median close time "
            f"ranges from {fastest.median_days_to_close:.1f} days (District {int(fastest.council_district)}) to "
            f"{slowest.median_days_to_close:.1f} days (District {int(slowest.council_district)})."
        )

    hm = r["weekday_hour_heatmap"]
    if len(hm):
        by_day = hm.groupby("created_dow")["requests"].sum().sort_values(ascending=False)
        by_hour = hm.groupby("created_hour")["requests"].sum().sort_values(ascending=False)
        h = int(by_hour.index[0])
        lines.append(
            f"6. **Busiest times to report:** {by_day.index[0]} is the busiest day "
            f"({100 * by_day.iloc[0] / by_day.sum():.0f}% of requests) and {by_day.index[-1]} the quietest. "
            f"The busiest hour is {h % 12 or 12} {'AM' if h < 12 else 'PM'}, so intake staffing could be scheduled around it."
        )

    lines += [
        "",
        "## Recommendations",
        "",
        "- **Target the long tail:** focus process reviews on the slowest high-volume issue types, "
        "where a small cut in median close time affects the most residents.",
        "- **Balance resources across districts:** compare each district's volume rank with its speed rank. "
        "Districts that are high-volume but slow are the clearest candidates for extra crews.",
        "- **Plan for seasonality:** several issue types follow strong seasonal cycles (see the "
        "dashboard's seasonality chart), so crews can be scheduled ahead of predictable spikes.",
        "",
        "_Generated automatically by `src/analysis.py`. Numbers update every time the pipeline runs._",
    ]
    return "\n".join(lines) + "\n"


def main() -> int:
    if not DB_PATH.exists():
        log.error("Database not found. Run `python -m src.clean` first.")
        return 1
    TABLES_DIR.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB_PATH) as con:
        results = run_all(con)
    for name, df in results.items():
        df.to_csv(TABLES_DIR / f"{name}.csv", index=False)
    (REPORTS_DIR / "findings.md").write_text(write_findings(results), encoding="utf-8")
    log.info("Wrote %s", REPORTS_DIR / "findings.md")
    return 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)s  %(message)s")
    sys.exit(main())
