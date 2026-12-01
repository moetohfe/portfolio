"""Build the interactive scrollytelling report: one self-contained HTML file, with no server and no CDN.

All charts are hand-built SVG/Canvas with scroll-triggered animations, so the page works offline
and can be hosted as-is on GitHub Pages.

Usage:
    python -m src.build_report      ->  reports/detroit_311_report.html  (+ docs/index.html)

Optional: put your own photo at  assets/hero.jpg  and it becomes the hero background.
"""
from __future__ import annotations

import base64
import html
import json
import logging
import re
import sqlite3
import sys
from datetime import datetime

import pandas as pd

from src.config import DATASET_PAGE, DB_PATH, REPORTS_DIR, ROOT

log = logging.getLogger(__name__)
TEMPLATE_PATH = ROOT / "src" / "templates" / "story.html"
DAY_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def q(con: sqlite3.Connection, sql: str, params: list | None = None) -> pd.DataFrame:
    return pd.read_sql_query(sql, con, params=params)


def md_inline(text: str) -> str:
    text = html.escape(text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    return re.sub(r"(?<![\w*])\*(?!\*)(.+?)\*(?!\w)", r"<em>\1</em>", text)


def read_findings() -> tuple[list[str], list[str]]:
    path = REPORTS_DIR / "findings.md"
    if not path.exists():
        return [], []
    finds, recs, in_recs = [], [], False
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("## Recommendations"):
            in_recs = True
        elif re.match(r"^\d+\.\s", line):
            finds.append(md_inline(re.sub(r"^\d+\.\s", "", line)))
        elif line.startswith("- ") and in_recs:
            recs.append(md_inline(line[2:]))
    return finds, recs


def collect(con: sqlite3.Connection) -> dict:
    closed = q(con, "SELECT issue_type, days_to_close, created_year FROM issues WHERE days_to_close IS NOT NULL")
    k = q(con, """SELECT COUNT(*) n, MIN(created_at) first, MAX(created_at) last,
                         AVG(is_closed) closed, COUNT(DISTINCT issue_type) types FROM issues""").iloc[0]

    # requests per year (current year flagged as partial)
    yearly = q(con, "SELECT created_year y, COUNT(*) n FROM issues GROUP BY created_year ORDER BY y")
    this_year = pd.Timestamp(k["last"]).year
    first_year = pd.Timestamp(k["first"]).year
    yearly = yearly[yearly.y > first_year]  # first year starts mid-July: drop the stub

    top = q(con, "SELECT issue_type t, COUNT(*) n FROM issues GROUP BY issue_type ORDER BY n DESC LIMIT 10")
    top["pct"] = (100 * top.n / int(k.n)).round(1)

    # Median wait for common, real service types
    med = (closed.groupby("issue_type")["days_to_close"].agg(["median", "size"]).reset_index())
    med = med[(med["size"] >= 5000) & ~med.issue_type.str.contains(r"^Other|jurisdiction", case=False)]
    med = med.sort_values("median", ascending=False)

    # Monthly volume: complete months only
    monthly = q(con, "SELECT created_month m, COUNT(*) n FROM issues GROUP BY created_month ORDER BY m")
    monthly = monthly.iloc[1:-1]

    hm = q(con, "SELECT created_dow d, created_hour h, COUNT(*) n FROM issues GROUP BY d, h")
    grid = hm.pivot(index="d", columns="h", values="n").reindex(DAY_ORDER).reindex(columns=range(24)).fillna(0)

    # Seasonality: of the 15 most common types, pick the 4 with the strongest seasonal swing (peak / trough month)
    s = q(con, f"""SELECT issue_type t, CAST(substr(created_month, 6, 2) AS INT) mo, COUNT(*) n FROM issues
                   WHERE created_year > ? AND created_year < ?
                   AND issue_type IN (SELECT issue_type FROM issues GROUP BY issue_type ORDER BY COUNT(*) DESC LIMIT 15)
                   GROUP BY t, mo""", [first_year, this_year])
    piv = s.pivot(index="t", columns="mo", values="n").reindex(columns=range(1, 13)).fillna(0)
    share = piv.div(piv.sum(axis=1), axis=0) * 100
    swing = (share.max(axis=1) / share.min(axis=1).clip(lower=0.5)).sort_values(ascending=False)
    season = [{"t": t, "v": share.loc[t].round(1).tolist()} for t in swing.index[:4]]

    dist = q(con, """SELECT council_district d, COUNT(*) n FROM issues
                     WHERE council_district IS NOT NULL GROUP BY d ORDER BY d""")
    dmed = q(con, "SELECT council_district d, days_to_close x FROM issues WHERE days_to_close IS NOT NULL "
                  "AND council_district IS NOT NULL").groupby("d").x.median()
    # Each district's most distinctive issue: highest location quotient (district share / city share), min 500 requests
    dt = q(con, """SELECT council_district d, issue_type t, COUNT(*) n FROM issues
                   WHERE council_district IS NOT NULL GROUP BY d, t""")
    dt["d_share"] = dt.n / dt.groupby("d").n.transform("sum")
    city = dt.groupby("t").n.sum() / dt.n.sum()
    dt["lq"] = dt.d_share / dt.t.map(city)
    dt = dt[dt.n >= 500].sort_values("lq", ascending=False).groupby("d").head(1).set_index("d")
    districts = [{"d": int(r.d), "n": int(r.n), "med": round(float(dmed.get(r.d, 0)), 1),
                  "top": dt.t.get(r.d, ""), "lq": round(float(dt.lq.get(r.d, 1)), 1)}
                 for r in dist.itertuples()]

    neigh = q(con, """SELECT neighborhood t, COUNT(*) n FROM issues WHERE neighborhood IS NOT NULL
                      GROUP BY neighborhood ORDER BY n DESC LIMIT 8""")
    src = q(con, "SELECT COALESCE(report_source,'unknown') s, COUNT(*) n FROM issues GROUP BY s ORDER BY n DESC")

    pts = q(con, """SELECT latitude la, longitude lo FROM issues WHERE latitude IS NOT NULL
                    ORDER BY RANDOM() LIMIT 30000""")

    return {
        "kpi": {
            "total": int(k.n),
            "first": pd.Timestamp(k["first"]).strftime("%B %Y"),
            "last": pd.Timestamp(k["last"]).strftime("%B %d, %Y"),
            "years": this_year - first_year,
            "pct_closed": round(100 * float(k.closed), 1),
            "median": round(float(closed.days_to_close.median()), 1),
            "avg": round(float(closed.days_to_close.mean()), 0),
            "types": int(k.types),
            "pct_app": round(100 * float(src[src.s == "direct"].n.sum()) / int(k.n), 0),
            "pct_phone": round(100 * float(src[src.s == "phone"].n.sum()) / int(k.n), 0),
        },
        "yearly": [{"y": int(r.y), "n": int(r.n), "partial": int(r.y) == this_year} for r in yearly.itertuples()],
        "top": [{"t": r.t, "n": int(r.n), "pct": float(r.pct)} for r in top.itertuples()],
        "waits": [{"t": r.issue_type, "med": round(float(r[2]), 1), "n": int(r[3])} for r in med.itertuples()],
        "monthly": [{"m": r.m, "n": int(r.n)} for r in monthly.itertuples()],
        "heat": grid.values.astype(int).tolist(),
        "season": season,
        "districts": districts,
        "neigh": [{"t": r.t, "n": int(r.n)} for r in neigh.itertuples()],
        "map": {"la": pts.la.round(5).tolist(), "lo": pts.lo.round(5).tolist()},
    }


def hero_background() -> str:
    for name in ("hero.jpg", "hero.jpeg", "hero.png", "hero.webp"):
        p = ROOT / "assets" / name
        if p.exists():
            mime = "image/png" if name.endswith("png") else "image/webp" if name.endswith("webp") else "image/jpeg"
            return f"data:{mime};base64,{base64.b64encode(p.read_bytes()).decode()}"
    return ""


def build() -> str:
    with sqlite3.connect(DB_PATH) as con:
        data = collect(con)
    finds, recs = read_findings()
    data["findings"], data["recs"] = finds, recs
    data["hero"] = hero_background()
    data["source"] = DATASET_PAGE
    data["generated"] = datetime.now().strftime("%B %d, %Y")
    payload = json.dumps(data, separators=(",", ":")).replace("</", "<\\/")
    return TEMPLATE_PATH.read_text(encoding="utf-8").replace("/*__DATA__*/null", payload)


def main() -> int:
    if not DB_PATH.exists():
        log.error("Database not found. Run the pipeline first.")
        return 1
    page = build()
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    (REPORTS_DIR / "detroit_311_report.html").write_text(page, encoding="utf-8")
    docs = ROOT / "docs"
    docs.mkdir(exist_ok=True)
    (docs / "index.html").write_text(page, encoding="utf-8")  # GitHub Pages serves /docs
    static = ROOT / "static"   # lets Streamlit serve it at /app/static/detroit_311_report.html
    static.mkdir(exist_ok=True)
    (static / "detroit_311_report.html").write_text(page, encoding="utf-8")
    log.info("Wrote reports/detroit_311_report.html, docs/index.html and static/ (%.1f MB)", len(page) / 1e6)
    return 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(levelname)s  %(message)s")
    sys.exit(main())
