"""Reduce public half-hour unscaled fares into conservative timing shapes."""
import collections
import csv
from datetime import date
import hashlib
import io
import json
from pathlib import Path
import re
import statistics
import sys
import zipfile

if len(sys.argv) != 2:
    raise SystemExit('usage: python3 tools/crowding-gate-profile.py path/to/MBTA_GSE.zip')

BASE = Path(__file__).resolve().parents[1]
ARCHIVE = Path(sys.argv[1])
SPAN = ('2026-09-01', '2026-10-31')
OLD = json.loads((BASE / 'data/crowding.json').read_text())
services = collections.defaultdict(set)
for k in OLD['stations']:
    route, direction, stop, day = k.split('/')
    services[route.split('-')[0]].add(stop)
tokens = {'Red Line': 'Red', 'Orange Line': 'Orange', 'Green Line': 'Green', 'Blue Line': 'Blue'}
excluded = {'2026-09-07', '2026-10-12'}  # Labour Day and the October state/federal holiday
hours = collections.defaultdict(dict)
with zipfile.ZipFile(ARCHIVE) as z:
    name = 'GSE_by_year/GSE_2026.csv'
    member = z.getinfo(name)
    monthly = io.TextIOWrapper(z.open(member), encoding='utf-8-sig')
    for row in csv.DictReader(monthly):
        s = row['service_date']
        if s in excluded or not SPAN[0] <= s <= SPAN[1]:
            continue
        l, stop = tokens.get(row['route_or_line']), row['stop_id']
        if not l or stop not in services[l]:
            continue
        m = re.fullmatch(r'\((\d{2}):(00|30):00\)', row['time_period'])
        if not m:
            raise ValueError(f'Unexpected GSE period: {row["time_period"]}')
        h, p = int(m[1]), int(m[2])//30
        d = date.fromisoformat(s).weekday()
        k = (l, stop, 'w' if d < 5 else 'a' if d == 5 else 'u', h)
        n = float(row['gated_entries'])
        if not 0 <= n <= 12000 or h > 23:
            raise ValueError(row)
        if (s,p) in hours[k]:
            raise ValueError(('duplicate file key', k,s,p))
        hours[k][s,p] = n

profiles = {}
for (line,stop,kind,h), raw in sorted(hours.items()):
    pairs = [(a, raw[(s,1)]) for (s,p),a in raw.items() if p==0 and (s,1) in raw]
    qualified = [b/(a+b) for a,b in pairs if a+b >= 12]
    if len(qualified) < (11 if kind == 'w' else 4):
        continue
    ratio = statistics.median(qualified)
    # Noisy half-hours may not amplify train estimates beyond a modest range.
    coeff = max(.29, min(.71, ratio))
    series = profiles.setdefault(f'{line}/{stop}/{kind}', [None]*24)
    series[h] = [round(coeff,4), len(qualified), round(statistics.median(a+b for a,b in pairs),2)]

stamp = {'title':'MBTA Gated Station Entries – Historical (Sept–Oct 2026)',
         'item':'https://www.arcgis.com/home/item.html?id=7859894afb5641ce91a2bb03599fdf5b',
         'dates':list(SPAN),'excludedPublicHolidays':sorted(excluded),
         'zipSha256':hashlib.sha256(ARCHIVE.read_bytes()).hexdigest(),
         'member':name,'zipMemberCRC32':f'{member.CRC:08x}',
         'meaning':'Unscaled fare-gate entry timing, not direction, on-platform count, empty spaces or exits.'}
print(json.dumps({'source':stamp,'profiles':profiles}, ensure_ascii=False, separators=(',',':')))
