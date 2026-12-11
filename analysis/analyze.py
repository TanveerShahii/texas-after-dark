"""Fetch public ERA5 reanalysis, normalize nighttime samples, and run SQLite analysis."""
import argparse
import csv
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from html import escape
import json
import math
from pathlib import Path
import sqlite3
from urllib.parse import urlencode
from urllib.request import urlopen
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
START = date(2024, 1, 1)
END = date(2025, 12, 31)
END_PULL = END + timedelta(days=1)
SOURCE = 'https://archive-api.open-meteo.com/v1/archive'
PLACES = {
    'Austin': (30.267,-97.743,'America/Chicago'),
    'Inks Lake': (30.737,-98.374,'America/Chicago'),
    'Dallas': (32.777,-96.797,'America/Chicago'),
    'Houston': (29.760,-95.370,'America/Chicago'),
    'Corpus Christi': (27.801,-97.396,'America/Chicago'),
    'Amarillo': (35.222,-101.831,'America/Chicago'),
    'Fort Davis': (30.588,-103.894,'America/Chicago'),
    'El Paso': (31.762,-106.485,'America/Denver'),
}
FIELDS = ('cloud_cover','wind_gusts_10m','precipitation')
SCHEMA = '''
CREATE TABLE sky_hour(
 city TEXT NOT NULL, night_date TEXT NOT NULL, epoch INTEGER NOT NULL,
 cloud REAL NOT NULL CHECK(cloud BETWEEN 0 AND 100),
 gust_mph REAL NOT NULL CHECK(gust_mph >= 0),
 precip_mm REAL NOT NULL CHECK(precip_mm >= 0),
 PRIMARY KEY(city,epoch)
) WITHOUT ROWID;
'''

def extract(city, cache):
    lat,lon,zone=PLACES[city]
    path=cache/(city.lower().replace(' ','-')+'.json')
    if path.exists():
        data=json.loads(path.read_text())
    else:
        query=urlencode(dict(latitude=lat,longitude=lon,timezone=zone,
            start_date=START,end_date=END_PULL,models='era5',timeformat='unixtime',
            daily='sunrise,sunset',hourly=','.join(FIELDS),wind_speed_unit='mph'))
        with urlopen(SOURCE+'?'+query,timeout=40) as r:
            data=json.load(r)
        if 'hourly' not in data or 'daily' not in data:
            raise ValueError(f'Incomplete API response for {city}')
        path.write_text(json.dumps(data))
    return city,data

def local_date(ts,zone):
    return datetime.fromtimestamp(ts,tz=timezone.utc).astimezone(zone).date()

def normalize(city, data):
    zone=ZoneInfo(PLACES[city][2])
    h=data['hourly']
    units=data['hourly_units']
    if units['wind_gusts_10m'] != 'mp/h' or units['precipitation']!='mm' or units['cloud_cover']!='%':
        raise ValueError((city,units))
    if any(len(h[x])!=len(h['time']) for x in FIELDS):
        raise ValueError(f'Hourly array lengths differ for {city}')
    solar={local_date(s,zone):(r,s) for r,s in zip(data['daily']['sunrise'],data['daily']['sunset'])}
    samples=[]; expected=0
    for t,cloud,gust,precip in zip(h['time'],*(h[k] for k in FIELDS)):
        d=local_date(t,zone)
        dawn,dusk=solar.get(d,(None,None))
        if dawn is None or dusk is None:
            continue
        if t>=dusk+3600:
            evening=d
        elif t<=dawn-3600:
            evening=d-timedelta(days=1)
        else:
            continue
        if not START<=evening<=END: continue
        expected+=1
        if all(isinstance(x,(int,float)) and math.isfinite(x) for x in (cloud,gust,precip)):
            samples.append((city,evening.isoformat(),t,cloud,gust,precip))
    if expected==0 or len(samples)<.99*expected:
        raise ValueError(f'Insufficient valid samples for {city}: {len(samples)}/{expected}')
    return samples,expected,len(h['time'])

def run(cache,out):
    cache.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        payloads=list(pool.map(lambda name: extract(name,cache),PLACES))
    db=sqlite3.connect(':memory:')
    db.executescript(SCHEMA+(ROOT/'sky.sql').read_text())
    coverage=[]
    for city,payload in payloads:
        samples,expected,raw_count=normalize(city,payload)
        db.executemany('INSERT INTO sky_hour VALUES (?,?,?,?,?,?)',samples)
        coverage.append(dict(city=city,raw_hours=raw_count,night_hours_expected=expected,night_hours_loaded=len(samples)))
    n=(END-START).days+1
    assert db.execute('SELECT count(*) FROM eligible_nights').fetchone()[0]==n*len(PLACES)
    assert not db.execute('''
        SELECT city,night_date FROM night_outcomes GROUP BY city,night_date
        HAVING SUM(IIF(scenario='strict',has_window,0))>SUM(IIF(scenario='baseline',has_window,0))
            OR SUM(IIF(scenario='baseline',has_window,0))>SUM(IIF(scenario='relaxed',has_window,0))
    ''').fetchall()
    assert db.execute("SELECT count(*) FROM monthly").fetchone()[0]==24*3*len(PLACES)
    for table,sort in [('monthly','scenario,city,month'),('annual_rank','scenario,year,rank,city'),('scenario_rank','scenario,rank,city')]:
        q=db.execute(f'SELECT * FROM {table} ORDER BY {sort}')
        with (out/f'{table}.csv').open('w',newline='') as f:
            w=csv.writer(f);w.writerow([c[0] for c in q.description]);w.writerows(q)
    (out/'coverage.json').write_text(json.dumps(coverage,indent=2)+'\n')
    ranked=db.execute("SELECT city,clear_pct,clear_nights FROM scenario_rank WHERE scenario='baseline' ORDER BY rank,city").fetchall()
    maxbar=430
    svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 405" role="img" aria-label="Historical share of clear nights by Texas location">',
      '<rect width="720" height="405" rx="18" fill="#12232b"/>',
      '<text x="24" y="40" font-family="sans-serif" font-size="24" fill="#f4f6eb">Which Texas skies cleared most often?</text>',
      '<text x="24" y="66" font-family="sans-serif" font-size="14" fill="#b8cbc8">ERA5 reanalysis · 2024–2025 · baseline scenario</text>']
    for i,(city,pct,count) in enumerate(ranked):
        y=88+38*i
        svg.append(f'<text x="24" y="{y+16}" font-family="sans-serif" font-size="15" fill="#f4f6eb">{escape(city)}</text>')
        svg.append(f'<rect x="160" y="{y}" width="{maxbar}" height="20" rx="4" fill="#243e45"/><rect x="160" y="{y}" width="{maxbar*pct/100:.1f}" height="20" rx="4" fill="#a5edc9"/>')
        svg.append(f'<text x="605" y="{y+16}" font-family="sans-serif" font-size="15" fill="#f4f6eb">{pct:.1f}%</text>')
    (out/'baseline.svg').write_text(''.join(svg)+'</svg>\n')
    print(f'Validated {sum(c["raw_hours"] for c in coverage):,} source hourly records; {n*len(PLACES):,} eligible location-nights.')
    for row in ranked: print(*row)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--cache',type=Path,default=ROOT/'.cache-era5-2024-2025')
    p.add_argument('--out',type=Path,default=ROOT/'results')
    a=p.parse_args();run(a.cache,a.out)
