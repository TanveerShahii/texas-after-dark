import unittest
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import sqlite3
from analyze import SCHEMA, ROOT, local_date

class QueryTests(unittest.TestCase):
    def test_gaps_split_runs_and_failed_nights_count(self):
        db=sqlite3.connect(':memory:')
        db.executescript(SCHEMA + (ROOT/'sky.sql').read_text())
        d='2025-02-01'
        rows=[('A',d,h*3600,cloud,10,0) for h,cloud in [(1,10),(2,10),(3,90),(4,10),(5,90),(6,90)]]
        rows += [('B',d,h*3600,90,10,0) for h in range(6)]
        db.executemany('INSERT INTO sky_hour VALUES (?,?,?,?,?,?)',rows)
        self.assertEqual(db.execute("SELECT city,longest_clear_run,has_window FROM night_outcomes WHERE scenario='baseline' ORDER BY city").fetchall(),[('A',2,1),('B',0,0)])
        self.assertEqual(db.execute("SELECT has_window FROM night_outcomes WHERE city='A' AND scenario='strict'").fetchone(),(0,))
    def test_same_utc_hour_can_have_different_local_dates(self):
        t=datetime(2025,1,2,6,30,tzinfo=timezone.utc).timestamp()
        self.assertEqual(local_date(t,ZoneInfo('America/Chicago')).isoformat(),'2025-01-02')
        self.assertEqual(local_date(t,ZoneInfo('America/Denver')).isoformat(),'2025-01-01')

if __name__=='__main__':
    unittest.main()
