-- Reusable views that the dashboard and analysis scripts query.

-- Requests opened per month, with how many have since been closed.
CREATE VIEW v_monthly_volume AS
SELECT
    created_month                         AS month,
    COUNT(*)                              AS requests,
    SUM(is_closed)                        AS closed,
    ROUND(100.0 * SUM(is_closed) / COUNT(*), 1) AS pct_closed
FROM issues
GROUP BY created_month
ORDER BY created_month;

-- Volume and speed for every issue type.
CREATE VIEW v_issue_type_performance AS
SELECT
    issue_type,
    COUNT(*)                                        AS requests,
    ROUND(100.0 * SUM(is_closed) / COUNT(*), 1)     AS pct_closed,
    ROUND(AVG(days_to_close), 1)                    AS avg_days_to_close,
    ROUND(AVG(hours_to_ack), 1)                     AS avg_hours_to_ack
FROM issues
GROUP BY issue_type
ORDER BY requests DESC;

-- Volume and speed for each City Council district.
CREATE VIEW v_district_performance AS
SELECT
    council_district,
    COUNT(*)                                        AS requests,
    ROUND(100.0 * SUM(is_closed) / COUNT(*), 1)     AS pct_closed,
    ROUND(AVG(days_to_close), 1)                    AS avg_days_to_close
FROM issues
WHERE council_district IS NOT NULL
GROUP BY council_district
ORDER BY council_district;
