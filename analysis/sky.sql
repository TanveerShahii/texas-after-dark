-- SQLite. Use UTC for adjacency and a local evening date for grouping.
CREATE VIEW eligible_nights AS
SELECT city, night_date, COUNT(*) AS usable_hours
FROM sky_hour
GROUP BY city, night_date
HAVING COUNT(*) >= 6;

CREATE VIEW scenarios AS
SELECT 'strict' AS scenario, 15 AS cloud_max, 15 AS gust_max, 3 AS required_hours
UNION ALL SELECT 'baseline', 30, 20, 2
UNION ALL SELECT 'relaxed', 50, 25, 2;

CREATE VIEW clear_streaks AS
WITH qualifying AS (
  SELECT s.scenario,h.city,h.night_date,h.epoch
  FROM sky_hour h CROSS JOIN scenarios s
  WHERE h.cloud<=s.cloud_max AND h.gust_mph<=s.gust_max AND h.precip_mm=0
), numbered AS (
  SELECT *, epoch / 3600 - ROW_NUMBER() OVER (
    PARTITION BY scenario,city,night_date ORDER BY epoch
  ) AS run_key
  FROM qualifying
)
SELECT scenario,city,night_date,MIN(epoch) AS starts_utc,COUNT(*) AS clear_hours
FROM numbered GROUP BY scenario,city,night_date,run_key;

CREATE VIEW night_outcomes AS
WITH longest AS (
  SELECT scenario,city,night_date,MAX(clear_hours) AS clear_hours
  FROM clear_streaks GROUP BY scenario,city,night_date
)
SELECT s.scenario,n.city,n.night_date,n.usable_hours,
       COALESCE(l.clear_hours,0) AS longest_clear_run,
       COALESCE(l.clear_hours,0)>=s.required_hours AS has_window
FROM eligible_nights n CROSS JOIN scenarios s
LEFT JOIN longest l USING(scenario,city,night_date);

CREATE VIEW monthly AS
SELECT scenario,city,substr(night_date,1,7) AS month,
       COUNT(*) AS nights,SUM(has_window) AS clear_nights,
       ROUND(100.0*SUM(has_window)/COUNT(*),1) AS clear_pct
FROM night_outcomes GROUP BY scenario,city,month;

CREATE VIEW annual_rank AS
WITH summary AS (
  SELECT scenario,city,substr(night_date,1,4) AS year,
         COUNT(*) AS nights,SUM(has_window) AS clear_nights
  FROM night_outcomes GROUP BY scenario,city,year
)
SELECT *,ROUND(100.0*clear_nights/nights,1) AS clear_pct,
       DENSE_RANK() OVER(PARTITION BY scenario,year ORDER BY 1.0*clear_nights/nights DESC) AS rank
FROM summary;

CREATE VIEW scenario_rank AS
WITH summary AS (
  SELECT scenario,city,COUNT(*) AS nights,SUM(has_window) AS clear_nights
  FROM night_outcomes GROUP BY scenario,city
)
SELECT *,ROUND(100.0*clear_nights/nights,1) AS clear_pct,
       DENSE_RANK() OVER(PARTITION BY scenario ORDER BY 1.0*clear_nights/nights DESC) AS rank
FROM summary;
