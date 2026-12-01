-- Schema for the cleaned Improve Detroit (311) issues table.
DROP VIEW IF EXISTS v_monthly_volume;
DROP VIEW IF EXISTS v_issue_type_performance;
DROP VIEW IF EXISTS v_district_performance;
DROP TABLE IF EXISTS issues;

CREATE TABLE issues (
    issue_id          TEXT,
    issue_type        TEXT NOT NULL,
    status            TEXT,
    description       TEXT,
    created_at        TEXT NOT NULL,   -- local time, 'YYYY-MM-DD HH:MM:SS'
    acknowledged_at   TEXT,
    closed_at         TEXT,
    address           TEXT,
    neighborhood      TEXT,
    council_district  INTEGER,
    zip_code          TEXT,
    latitude          REAL,
    longitude         REAL,
    report_source     TEXT,
    is_closed         INTEGER NOT NULL, -- 1 if a close date exists
    days_to_close     REAL,
    hours_to_ack      REAL,
    created_date      TEXT,
    created_month     TEXT,
    created_year      INTEGER,
    created_dow       TEXT,
    created_hour      INTEGER
);

CREATE INDEX idx_issues_type     ON issues (issue_type);
CREATE INDEX idx_issues_month    ON issues (created_month);
CREATE INDEX idx_issues_district ON issues (council_district);
