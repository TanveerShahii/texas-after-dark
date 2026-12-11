# Texas Night Weather: Python + SQL analysis

**Question:** Which of the eight forecast locations most often had a usable weather window at night, and does that ranking survive a stricter rule?

![Baseline results across Texas](results/baseline.svg)

## Results

- Using the baseline definition, **El Paso (541 of 731 nights)** and **Fort Davis (540 of 731)** were nearly tied. Dallas was next with 434 nights.
- The order of the two leaders reversed year to year, and **Fort Davis led under the strict rule** (404 nights vs. El Paso's 387). The defensible takeaway is that both West Texas locations led the sample, not that either is always better.
- Austin qualified on **413 of 731 nights (56.5%)** under the baseline rule and **255 (34.9%)** under the strict rule.

## Reproduce

Run `python3 analysis/analyze.py` from the repository root. It uses only the Python standard library plus a system time-zone database. Internet access is needed for the first run. Public API responses are cached locally; the SQLite analysis and CSV/SVG exports are rebuilt each run.

`python3 -m unittest discover -s analysis` runs the regression tests. The pipeline also validates units, array alignment, nighttime coverage, monthly row counts, and the logical ordering of the three scenarios.

## Data and methods

[Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api), pinned to ERA5. The pipeline retrieved **140,544 hourly source rows** across eight locations, including January 1, 2026 to complete the last overnight window. Analysis covers **5,848 location-nights** from the evenings of Jan 1, 2024 through Dec 31, 2025. These are real **gridded reanalysis estimates**, not direct readings from a sensor at each site.

Python validates and normalizes the data, groups each sample into its local evening, and keeps the time key in UTC to avoid duplicated or missing local clock hours at daylight-saving transitions. It excludes the hour either side of daylight and requires at least six valid night hours for a night to enter the denominator. SQLite finds truly adjacent hourly samples with a gaps-and-islands window query, retains nights with no qualifying stretches, and ranks locations by scenario and year.

| Rule | Max clouds | Max gust | Consecutive hourly samples |
|---|---:|---:|---:|
| Strict | 15% | 15 mph | 3 |
| Baseline | 30% | 20 mph | 2 |
| Relaxed | 50% | 25 mph | 2 |

All scenarios also require zero modeled precipitation. The result describes sampled weather only; it does not establish continuous clear skies or account for moonlight, air quality, light pollution, or trail access. City rankings are descriptive and should not be read as statistical significance. Historical thresholds differ from the live forecast's heuristic score.

**Outputs:** [scenario rankings](results/scenario_rank.csv), [year-by-year rankings](results/annual_rank.csv), [monthly results](results/monthly.csv), [coverage checks](results/coverage.json), and the [SQL](sky.sql).
