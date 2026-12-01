-- Analysis queries for the Detroit 311 project.
-- Each query starts with a "-- name: <id>" line; src/analysis.py runs them one by one
-- and saves each result to reports/tables/<id>.csv.

-- name: headline_kpis
-- One-row summary of the whole dataset.
SELECT
    COUNT(*)                                         AS total_requests,
    COUNT(DISTINCT issue_type)                       AS issue_types,
    MIN(created_date)                                AS first_request,
    MAX(created_date)                                AS last_request,
    ROUND(100.0 * SUM(is_closed) / COUNT(*), 1)      AS pct_closed,
    ROUND(AVG(days_to_close), 1)                     AS avg_days_to_close,
    (SELECT ROUND(AVG(days_to_close), 1) FROM (
        SELECT days_to_close FROM issues WHERE days_to_close IS NOT NULL ORDER BY days_to_close
        LIMIT 2 - (SELECT COUNT(*) FROM issues WHERE days_to_close IS NOT NULL) % 2
        OFFSET (SELECT (COUNT(*) - 1) / 2 FROM issues WHERE days_to_close IS NOT NULL)
    ))                                               AS median_days_to_close
FROM issues;

-- name: median_days_to_close_by_type
-- SQLite has no MEDIAN(), so rank each closed request inside its type with window functions
-- and pick the middle row(s). Medians resist the long tail of very slow tickets better than averages.
WITH closed AS (
    SELECT
        issue_type,
        days_to_close,
        ROW_NUMBER() OVER (PARTITION BY issue_type ORDER BY days_to_close) AS rn,
        COUNT(*)     OVER (PARTITION BY issue_type)                        AS n
    FROM issues
    WHERE days_to_close IS NOT NULL
)
SELECT
    issue_type,
    MAX(n)                                   AS closed_requests,
    ROUND(AVG(days_to_close), 1)             AS median_days_to_close
FROM closed
WHERE rn IN ((n + 1) / 2, (n + 2) / 2)
GROUP BY issue_type
HAVING MAX(n) >= 100
ORDER BY median_days_to_close DESC;

-- name: top_issue_types
SELECT
    issue_type,
    requests,
    ROUND(100.0 * requests / SUM(requests) OVER (), 1) AS pct_of_all,
    pct_closed,
    avg_days_to_close
FROM v_issue_type_performance
ORDER BY requests DESC
LIMIT 15;

-- name: yoy_growth_by_type
-- Year-over-year change in request volume for the 10 biggest issue types (last two full years).
WITH years AS (
    SELECT MAX(created_year) - 1 AS last_full, MAX(created_year) - 2 AS prev_full FROM issues
),
top_types AS (
    SELECT issue_type FROM v_issue_type_performance ORDER BY requests DESC LIMIT 10
),
yearly AS (
    SELECT i.issue_type, i.created_year, COUNT(*) AS requests
    FROM issues i JOIN top_types t USING (issue_type)
    GROUP BY i.issue_type, i.created_year
)
SELECT
    t.issue_type,
    y.prev_full                                   AS prev_year,
    COALESCE(p.requests, 0)                       AS prev_requests,
    y.last_full                                   AS last_year,
    COALESCE(c.requests, 0)                       AS last_requests,
    ROUND(100.0 * (COALESCE(c.requests, 0) - p.requests) / p.requests, 1) AS pct_change
FROM top_types t
CROSS JOIN years y
LEFT JOIN yearly p ON p.issue_type = t.issue_type AND p.created_year = y.prev_full
LEFT JOIN yearly c ON c.issue_type = t.issue_type AND c.created_year = y.last_full
ORDER BY pct_change DESC;

-- name: district_scorecard
-- Ranks the City Council districts on volume and speed.
SELECT
    council_district,
    requests,
    pct_closed,
    avg_days_to_close,
    RANK() OVER (ORDER BY requests DESC)          AS volume_rank,
    RANK() OVER (ORDER BY avg_days_to_close ASC)  AS speed_rank
FROM v_district_performance
ORDER BY council_district;

-- name: top_type_per_district
-- The single most-reported issue in each district.
WITH ranked AS (
    SELECT
        council_district,
        issue_type,
        COUNT(*) AS requests,
        ROW_NUMBER() OVER (PARTITION BY council_district ORDER BY COUNT(*) DESC) AS rk
    FROM issues
    WHERE council_district IS NOT NULL
    GROUP BY council_district, issue_type
)
SELECT council_district, issue_type, requests
FROM ranked
WHERE rk = 1
ORDER BY council_district;

-- name: top_neighborhoods
SELECT
    neighborhood,
    COUNT(*)                                      AS requests,
    ROUND(100.0 * SUM(is_closed) / COUNT(*), 1)   AS pct_closed,
    ROUND(AVG(days_to_close), 1)                  AS avg_days_to_close
FROM issues
WHERE neighborhood IS NOT NULL
GROUP BY neighborhood
ORDER BY requests DESC
LIMIT 20;

-- name: weekday_hour_heatmap
SELECT created_dow, created_hour, COUNT(*) AS requests
FROM issues
GROUP BY created_dow, created_hour;

-- name: monthly_trend
-- Monthly volume with a 3-month rolling average to smooth out noise.
SELECT
    month,
    requests,
    ROUND(AVG(requests) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 0) AS rolling_3mo
FROM v_monthly_volume;

-- name: seasonality_by_type
-- Share of each top issue type's requests that fall in each calendar month.
WITH top_types AS (
    SELECT issue_type FROM v_issue_type_performance ORDER BY requests DESC LIMIT 6
)
SELECT
    i.issue_type,
    CAST(substr(i.created_month, 6, 2) AS INTEGER) AS month_num,
    COUNT(*) AS requests
FROM issues i JOIN top_types USING (issue_type)
GROUP BY i.issue_type, month_num
ORDER BY i.issue_type, month_num;

-- name: median_days_by_district
-- Median days to close per council district (same window-function median technique).
WITH closed AS (
    SELECT
        council_district,
        days_to_close,
        ROW_NUMBER() OVER (PARTITION BY council_district ORDER BY days_to_close) AS rn,
        COUNT(*)     OVER (PARTITION BY council_district)                        AS n
    FROM issues
    WHERE days_to_close IS NOT NULL AND council_district IS NOT NULL
)
SELECT council_district, MAX(n) AS closed_requests, ROUND(AVG(days_to_close), 1) AS median_days_to_close
FROM closed
WHERE rn IN ((n + 1) / 2, (n + 2) / 2)
GROUP BY council_district
ORDER BY council_district;
