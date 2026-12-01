# 🏙️ Detroit 311 Service Request Dashboard

> Hosted copy and source. This folder mirrors the standalone repository [moetohfe/detroit-311-dashboard](https://github.com/moetohfe/detroit-311-dashboard). `index.html` in this folder is the hosted copy of `docs/index.html` (the data story), served at https://moetohfe.github.io/portfolio/detroit-311/. The 562 MB dataset is not included; `run_pipeline.py` downloads it.


**How fast does Detroit fix what residents report?**

An end-to-end data analytics project using **real City of Detroit open data**: all **765,000+ non-emergency
service requests** (illegal dumping, potholes, water main breaks, streetlights and more) submitted through the
city's *Improve Detroit* app since 2014. The pipeline downloads the live dataset, cleans and validates it with
**Python/pandas**, models it in **SQL (SQLite)**, analyzes it with **CTEs and window functions**, and presents it two ways:

- 📖 **An interactive data story:** a scrollytelling web page with an animated skyline hero, count-up stats,
  scroll-triggered charts, a 30,000-point dot-density map and illustrated issue cards. It is hand-built in
  SVG/Canvas, fully self-contained (no CDN) and ready for GitHub Pages (`docs/index.html`).
- 📊 **An exploratory Streamlit dashboard:** filter by date, issue type and council district.

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![SQL](https://img.shields.io/badge/SQL-SQLite-003B57?logo=sqlite&logoColor=white)
![pandas](https://img.shields.io/badge/pandas-150458?logo=pandas&logoColor=white)
![Plotly](https://img.shields.io/badge/Plotly-3F4F75?logo=plotly&logoColor=white)
![Streamlit](https://img.shields.io/badge/Streamlit-FF4B4B?logo=streamlit&logoColor=white)

---

## Business questions

1. **What do residents report most?** Which issue types drive the workload?
2. **How quickly does the city respond?** What are the median days to close for each issue type, and is it improving?
3. **Is service equal across the city?** How do volume and speed compare across the 7 City Council districts?
4. **When and where do problems cluster?** What do the weekday/hour patterns, seasonality and geographic hot spots show?

## Headline results

| | |
|---|---|
| Requests analyzed | **765,886** (Jul 2014 – Nov 2026) |
| Closed | **96.5%** |
| Median days to close | **9.1** (average: 51, skewed by a long tail of years-old tickets) |
| Fastest common request | Traffic signal issues: **1.4 days** median |
| Slowest common request | Blocked basin (street sewer): **161 days** median |
| Most seasonal | Tall grass & weeds: July volume is **60×** February's |

📄 Full write-up: [`reports/findings.md`](reports/findings.md). It is regenerated on every run.

---

## Dashboard features

| Tab | What it shows |
|---|---|
| **Overview** | KPI cards, monthly trend with 3-month rolling average, top issue types, weekday × hour heatmap, council-district comparison |
| **Response time** | Median & 90th-percentile days to close by issue type, distribution of close times, quarterly speed trend |
| **Map** | Density map of geocoded requests across Detroit + top neighborhoods table |
| **Data** | Filterable table with CSV download |

Sidebar filters (date range, issue type, council district) update every chart.

---

## Pipeline

```
Detroit Open Data Portal ──► fetch_data.py ──► clean.py ──► SQLite ──► analysis_queries.sql ──► findings.md
   (CSV export / ArcGIS API)    (download)     (validate)   (schema +    (CTEs, window functions)  build_report.py
                                                             views)                                app.py (Streamlit)
```

| Step | File | Highlights |
|---|---|---|
| Extract | `src/fetch_data.py` | Streams the portal's CSV export, with automatic fallback to paging the ArcGIS REST API and retry with backoff |
| Clean | `src/clean.py` | Maps column names that change between dataset versions, parses ISO and epoch dates to Detroit local time, removes duplicates, nulls impossible close dates and out-of-city coordinates, derives `days_to_close` / `hours_to_ack`, writes a data-quality report |
| Model | `sql/schema.sql`, `sql/views.sql` | Typed, indexed `issues` table + reusable views |
| Analyze | `sql/analysis_queries.sql`, `src/analysis.py` | Medians via `ROW_NUMBER()`, `RANK()` scorecards, year-over-year growth, rolling averages, top-N per group |
| Present | `src/build_report.py`, `src/templates/story.html`, `app.py` | Scrollytelling data story (hand-built SVG/Canvas charts, IntersectionObserver reveal animations) + Streamlit/Plotly dashboard |
| Test | `tests/test_clean.py` | pytest unit tests for the cleaning logic |

### SQL sample: median close time per issue type (SQLite has no `MEDIAN()`)

```sql
WITH closed AS (
    SELECT issue_type, days_to_close,
           ROW_NUMBER() OVER (PARTITION BY issue_type ORDER BY days_to_close) AS rn,
           COUNT(*)     OVER (PARTITION BY issue_type)                        AS n
    FROM issues
    WHERE days_to_close IS NOT NULL
)
SELECT issue_type, MAX(n) AS closed_requests, ROUND(AVG(days_to_close), 1) AS median_days_to_close
FROM closed
WHERE rn IN ((n + 1) / 2, (n + 2) / 2)
GROUP BY issue_type
HAVING MAX(n) >= 100
ORDER BY median_days_to_close DESC;
```

---

## Run it yourself

```bash
git clone https://github.com/moetohfe/detroit-311-dashboard.git
cd detroit-311-dashboard
python -m venv .venv
.venv\Scripts\activate          # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt

python run_pipeline.py          # download + clean + SQL analysis + data story
streamlit run app.py            # dashboard at http://localhost:8501
                                # data story at http://localhost:8501/app/static/detroit_311_report.html
pytest -q                       # run tests
```

Run `python run_pipeline.py --skip-download` to rebuild from the data you already downloaded.

**Windows shortcut:** double-click `run_project.bat` (first-time setup + run) or `start_dashboard.bat`.

**Publish the story:** *Settings → Pages → Deploy from branch → `/docs`*.

---

## Project structure

```
detroit-311-dashboard/
├── app.py                    # Streamlit dashboard
├── run_pipeline.py           # one-command pipeline
├── src/
│   ├── config.py             # paths + data source URLs
│   ├── fetch_data.py         # download from Detroit Open Data Portal
│   ├── clean.py              # validation, cleaning, feature engineering, SQLite load
│   ├── analysis.py           # runs SQL queries, writes findings
│   ├── build_report.py       # builds the data story from SQL results
│   └── templates/story.html  # scrollytelling page (SVG/Canvas charts, animations)
├── sql/
│   ├── schema.sql
│   ├── views.sql
│   └── analysis_queries.sql
├── tests/test_clean.py
├── reports/                  # findings.md, HTML report, query result tables
├── docs/index.html           # GitHub Pages copy of the data story
├── static/                   # data story served by Streamlit
├── assets/                   # optional hero.jpg for the story
└── data/                     # raw + processed data (git-ignored)
```

---

## Notes & limitations

- **Open tickets bias recent speed numbers.** Requests from recent months that are still open aren't counted in
  close-time averages yet, so recent quarters look faster than they will end up being. The dashboard notes this.
- **"Closed" ≠ "fixed."** A ticket can be closed as a duplicate or as outside the city's jurisdiction.
- Coordinates outside Detroit's bounding box and close dates earlier than open dates are treated as data-entry errors and nulled, not deleted.

## Data source

City of Detroit Open Data Portal: [Improve Detroit Issues](https://data.detroitmi.gov/datasets/detroitmi::improve-detroit-issues).
Public data published by the City of Detroit Department of Innovation & Technology.

## Author

**Mohammad Tohfe**, Data Science, University of Michigan–Dearborn
[LinkedIn](https://www.linkedin.com/in/mohammad-tohfe-307aa8430) · [Portfolio](https://moetohfe.github.io/portfolio/)
