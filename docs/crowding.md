# Passenger demand and train loads

Headway uses actual MBTA occupancy **when a fresh report has it**, then fills coverage gaps with typical Fall 2025 rail demand. Crowd animation shows a representative sample, not a head count. A train's live location does not mean its crowding is live. Boarding and alighting are modeled even when the train has a current occupancy reading.

## Sources and current coverage

- [MBTA V3 Vehicles](https://api-v3.mbta.com/docs/swagger/index.html) supplies `updated_at`, trip and route IDs, and `attributes.carriages` with optional `occupancy_status` and `occupancy_percentage`. The [equivalent MBTA GTFS-RT specification](https://github.com/mbta/gtfs-documentation/blob/master/reference/gtfs-realtime.md#occupancy-data) documents individual coach reports on Orange and supported newer Red cars, with weight-based estimates and transmission lag. [GTFS Realtime](https://gtfs.org/documentation/realtime/reference/#message-vehicleposition) distinguishes occupancy percentages from categories; the categories are not a precise head count.
- A read-only [V3 feed sample](https://api-v3.mbta.com/vehicles?filter%5Broute%5D=Red,Orange,Blue,Green-B,Green-C,Green-D,Green-E,Mattapan&include=trip,stop) at 07:12 UTC Dec 13, 2026 returned 17 vehicle records. The two 19xx Red records contained usable percentages for 11 of 12 cars, but their observation times (02:05 and 02:08 Eastern) were too old to use then. The remaining Green/Mattapan records supplied no numeric/status crowding; no Orange or Blue vehicles were returned in this off-hours snapshot. This is not a network-wide or daytime coverage estimate.
- A repeat at 11:00:19 UTC (6:00 a.m. Boston time) that Sunday found 31 observations. Of the 25 current, mapped trains, an Orange train approaching Green Street reported **7%, 8%, 8%, 4%, 4%, 12%** by coach, less than six seconds old. The game read six live coaches and rounded the consist mean to 7%. At a simulated age of 45 seconds that observation correctly gave way to the historical profile. The other 24 trains originally used historical profiles (21) or model estimates (3). These are coach fullness percentages, **not** headcounts or measured boarding and alighting events.
- At 6:08 a.m. Boston time, the standalone player displayed coach loads on an Orange train at Sullivan Square and a Red train at Central. The twelve percentages on the passenger-load screens matched the live feed. The reports were 12 and 20 seconds old respectively. This confirms the data path, not guaranteed coverage.
- [MBTA Fall 2025 Rail Ridership by Hour, Route/Line, and Stop](https://www.arcgis.com/home/item.html?id=6494749a29c648018820d0e49636205c) ([CSV](https://www.arcgis.com/sharing/rest/content/items/6494749a29c648018820d0e49636205c/data), [metadata](https://www.arcgis.com/sharing/rest/content/items/6494749a29c648018820d0e49636205c?f=json)) supplies anonymous typical boardings, alightings and downstream passenger flow for a stop, line or branch, direction, hour and day type. Diversion-affected days and holidays are excluded by the publisher. This is not the faregate-entry dataset, which cannot show train deboarding. The game includes 22,530 matching rows and no raw per-passenger records.
- [MBTA LAMP's data dictionary](https://github.com/mbta/lamp/blob/main/Data_Dictionary.md) documents archived coach occupancy sampled at station arrival. Those reports do not distinguish who boards or leaves, so the simulator does not convert occupancy changes into individual boarding or alighting events.
- The ridership file covers Red, Orange, Blue, and Green B/C/D/E, not Mattapan. Mattapan uses the [MBTA Mattapan Line Program Update, Dec 17, 2025, slide 10](https://cdn.mbta.com/sites/default/files/2025-12/2025-12-17-mattapan-virtual-meeting.pdf#page=10) weekday boarding totals for its eight stops (e.g. Ashmont 2,323, Central Avenue 831, Valley Road 35). The trolley then uses a modeled hourly and directional split, approximate alighting and load conservation, explicitly labeled as modeled. Nothing interpolates Mattapan flows from the Red Line station sharing its name. Other unmatched hours/stations use an explicitly labeled generic model.

## Half-hour boarding timing

[MBTA Gated Station Entries – Historical](https://www.arcgis.com/home/item.html?id=7859894afb5641ce91a2bb03599fdf5b) supplies aggregate validations at 30-minute intervals. The game uses paired halves from September–October 2026 to vary the **timing of modeled arrivals to a train**, not the original estimated total for that hour. At transfer stations, the provider's direction-independent line splits are not treated as a passenger counter. Sparse pairs and low-traffic hours stay at the hourly baseline, no sample becomes a zero, and no fare data changes alighting or cabin occupancy. Direction-specific volumes still come from the rail ridership data. For example, the published aggregate for a typical recent State Orange weekday has 38% of the 5 p.m. taps in the second half of the hour, based on 42 usable observed dates; both modeled direction profiles retain their distinct boarding and deboarding means.

The curve has mean 1 across each hour and approaches 1 on both boundaries. It is a smooth interpolation constrained by the archive's two measured halves, not measured fifteen-minute traffic. Mixed Green branches share only the timing shape, never platform or route counts. Ungated stations, Mattapan, incomplete records and sparse overnight hours at State keep the previous model. The change affects only representative boarding actor targets and does not affect doors, departure times or passage rights.

Reproducible source: [official archive ZIP](https://www.arcgis.com/sharing/rest/content/items/7859894afb5641ce91a2bb03599fdf5b/data), member `GSE_by_year/GSE_2026.csv`. To reduce the same source: `python3 tools/crowding-gate-profile.py MBTA-gated-station-entries.zip > data/crowding-gates.json`. Each compact slot is [median second-half fraction, paired days, median hourly validated entries]. Source metadata, file checksums, raw unit semantics and exclusions are retained; the app does not read the raw archive.

## Model and safeguards

The game accepts numeric occupancy (including a legitimate zero) and interprets named statuses when a percentage is missing. An individual unlabeled/unavailable slot never becomes an empty car: it uses the historical model for that car. Findings are keyed to the same V3 vehicle/trip and use the sample timestamp, not fetch time, with a strict 45-second TTL. Older or implausibly future-dated reports, deliberate offline rides, or timetable vehicles do not appear as live crowd estimates. Counts above designed capacity can be retained as inputs but visual density is bounded.

The Fall 2025 hourly aggregate is divided by representative train calls from the bundled Winter 2027 timetable. If the comparison hour has no contemporary scheduled call, a documented per-line reference frequency substitutes. Demand uses Boston service hour and day type; prior-day service is assumed for 00:00–02:59. The historical inbound load estimate uses the published onward flow plus alighting minus boarding. Named service paths and endpoint rules prevent boarding at a train's last stop. The shared Red trunk aggregates both branches; separate branch-level loads are not inferred there. Population density normalization uses simulator reference capacities, not an agency-certified capacity for each individual coach.

A fresh live load changes the carriage cast, estimates how many riders plausibly could leave, and bounds remaining room for entrants. The historical boarding/alighting split remains an estimate. Existing people do not spawn or vanish mid-ride solely because a feed value changes: exchanges use physically safe doors with real cabin seats/standing pockets and the actual dwell. Clearances, the player's reserved door, standing space, short dwell, linkage geometry, and reduced-motion settings can all limit visible exchanges below demand. NPCs never hold a train, grant boarding rights, or force the player off a platform. Only finished NPC crossings are included in the completed exchange counts.

## Regeneration

Save the original CSV at a location of your choice. The checked-in `data/crowding.json` goes through the JS bundler directly; the app does not make another request, and the data is about 0.1 MB gzipped. Compare the original source hash before regenerating. This reduction retains all matching raw published aggregate values, not just a peak/nonpeak profile. The row format is `[average_ons, average_offs, average_flow, typical_scheduled_calls_or_null]`, indexed by route/direction/parent stop/day type and then by hourly bin.

<details>
<summary>Reproducible reducer</summary>

Run the following script from the repository root as `python3 reducer.py /path/to/MBTA-rail-ridership.csv > data/crowding.json`.

```python
"""Reduce public aggregate MBTA ridership; run from repository root."""
import csv, hashlib, json, statistics, sys
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

src = Path(sys.argv[1])
network = json.loads(Path('data/network.json').read_text())
timetable = json.loads(Path('data/transit-schedule.json').read_text())
paths = {x['id']: x for x in network['paths']}
directions = {'Blue': ('WB','EB'), 'Orange': ('SB','NB'), 'Red': ('SB','NB'),
              **{f'Green-{branch}': ('WB','EB') for branch in 'BCDE'}}
day_code = {'Weekday':'w', 'Saturday':'a', 'Sunday':'u'}
served = {(p['route'], directions[p['route']][p['direction']], s['parentId'])
          for p in paths.values() if p['route'] in directions for s in p['stops']}
def active(d, service):
    code = d.isoformat().replace('-','')
    return service['exceptions'].get(code, service['start'] <= int(code) <= service['end']
               and bool(service['days'] & (1 << d.weekday())))
# Use the exact current game timetable to scale a published typical hour to a
# typical train. Keep any contributing day/pattern outlier out of its median.
call_counts = defaultdict(list)
days = [date(2027, 1, 25) + timedelta(days=n) for n in range(21)]
for day in days:
    day_type = 'w' if day.weekday() < 5 else 'a' if day.weekday() == 5 else 'u'
    counts = Counter()
    for group in timetable['groups']:
        p = paths[group['pathId']]
        if p['route'] not in directions or group['serviceId'].startswith('DIV') or not active(day, timetable['services'][group['serviceId']]):
            continue
        route, direction = p['route'], directions[p['route']][p['direction']]
        for i, stop in enumerate(p['stops']):
            arrive = group['times'][i*2]
            depart = group['times'][i*2+1]
            event = arrive if i==len(p['stops'])-1 else depart
            for t in group['departures']:
                counts[(route,direction,stop['parentId'],day_type,((t+event)//3600)%24)] += 1
    for key, count in counts.items():
        call_counts[key].append(count)
hours={}
with src.open(newline='',encoding='utf-8-sig') as f:
    for row in csv.DictReader(f):
        scope = tuple(row[k] for k in ('route_id','dir_id','parent_station'))
        if scope not in served:
            continue
        day_type = day_code[row['day_type_name']]
        hour = int(row['hour_of_service'][:2])
        key = '/'.join((*scope, day_type))
        vals = hours.setdefault(key, [None]*24)
        assert vals[hour] is None, (key, hour)
        obs = [int(row[k]) for k in ('average_ons','average_offs','average_flow')]
        calls = call_counts.get((*scope,day_type,hour), [])
        vals[hour] = obs + [round(statistics.median(calls),1) if calls else None]
meta={'title':'MBTA Fall 2025 Rail Ridership by Hour, Route/Line, and Stop',
      'item':'https://www.arcgis.com/home/item.html?id=6494749a29c648018820d0e49636205c',
      'csvSha256':hashlib.sha256(src.read_bytes()).hexdigest(),
      'timetableSha256':timetable['source']['sha256'],'scheduledDates':['2027-01-25','2027-02-14']}
print(json.dumps({'source':meta,'stations':hours},sort_keys=True,separators=(',',':')))
```

</details>

Run `node --test test/crowding.test.js` to validate freshness, null/zero handling, individual car order, real Fall 2025 counts, visual demand and V3 decode without any network calls.

## Verification notes

A Chromium station replay held geometry and departure rules fixed while changing only the Boston service hour. At Kendall/MIT the initial cabin cast grew from 7 at 23:00 to 20 at 17:00; completed NPC boardings rose from 2 to 4 and alightings from 1 to 2. At North Station Orange, 23:00 to 08:00 grew the cast from 7 to 27, boardings from 1 to 3 and alightings from 1 to 2. At Park Street the cabin grew from 13 to 26 and alightings from 1 to 3; both scenarios boarded three because the short modeled dwell and safe pockets capped exchanges.

A separate replay fed captured Red Line coach-percent values through the actual V3 parser and the same continuous Run: complete → one unavailable coach → invalid readings → partial recovery → stale. Only the missing coach fell back while the other coaches remained live. All six fell back after expiry, and the doors closed with neither a rider through a closed leaf nor a stranded crossing actor. The cabin count stayed at 34 through report changes and reached 32 after two completed alightings. Both browser tests used deterministic simulation time; neither test claims fresh crowding readings were present when the off-hours production endpoint was sampled.

State Oak Grove controlled browser replay, same representative archived timetable dwell: at 17:15 versus 17:45, boarding targets were 4 versus 3 and visible platform casts 14 versus 13. Each replay completed one alighting and no boarding before closure; the density correction does not guarantee that more actors physically make a short dwell. In both cases the train left at the same measured simulation speed and the doors were shut. This test uses two fixed historical clock samples, not evidence of observed quarter-hour boardings.

The follow-up fixed the reason this State replay produced no completed boarding: some people waited directly opposite a usable door but their swept path crossed stair furniture, while a cabin standee blocked another available doorway. A queue now selects a small lateral shift only if the whole approach to the threshold clears the actual platform geometry, current crowd and stair mouth. Alternative real doors are still eligible and the last-moment physical safety check is unchanged. On replay, this let two actors board at 17:15 and one at 17:45; both still deboarded one, reached the same departure speed, and shut the doors on the same clock.
