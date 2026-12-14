# Passenger interchanges

For stair counts and modeled level changes, see [stairs on platform-to-platform walks](interchange-stairs.md).

Transfer choices connect actual directional platform stops. A valid walk does not imply that a train is present or boarding. The live and timetable waits still decide what arrives and when its doors can be used.

| Location | Verified connection |
| --- | --- |
| Park Street | Red below Green. Westbound Green boarding uses four child stops: **B Boston College** `70196`, **C Cleveland Circle** `70197`, **D Riverside** `70198`, **E Heath Street** `70199`. B/D and C/E each share a deck, but their tracks remain distinct. Eastbound uses **Government Center & North** child `70200` for all branches that are scheduled to continue from Park Street. |
| Downtown Crossing | Red and Orange; the paid **Winter Street Concourse** also reaches Park Street and its Green platforms. The two directions of the 142.34 m concourse are `dwnxg-385` and `dwnxg-386`. The Orange directions and connections down to Red have distinct walking paths. |
| State | Orange and Blue. Oak Grove is on the lower Orange level; Forest Hills and both Blue directions are on the upper platform level. A shared level doesn't mean a shared platform. |
| Government Center | Green above Blue. A train that ends here is not offered as an onward ride from here. |
| Haymarket, North Station | Orange and Green. At North Station the southbound Orange Forest Hills and Green Copley & West are across one lower platform; Lechmere & North is above them. |
| Ashmont | Red arrival `70093` goes up to the **Mattapan Line lobby**, then to the trolley `70261`. Coming the other way, pass the Red entrance gate `asmnl-022` and go down to Alewife platform `70094`. This is an ordinary MBTA transfer with eligible fare media, not an invented walkway inside fare control. The Red alighting-only and departing platforms are not treated as a fare-free Red turnback. |
| JFK/UMass | Red Ashmont and Braintree board at distinct directional stops on their respective platforms. The published connector is used between branch platforms. Alewife can depart from either one; the graph keeps both and orders the shorter walk first. |

Opposite directions are listed where the feed supports a physical passage without exiting and re-entering fare control. That includes the different-level Porter platforms and the side-platform paths at Charles/MGH, Shawmut, and Airport. Kendall/MIT, Central, Copley, Boylston, and Chinatown do not have a paid-area opposite-direction path in this snapshot. Surface D/Mattapan and GLX stops can use expressly mapped ungated station paths; other outdoor stops are not connected by proximity or presumed street crossings. **I** walks across the center island at Park Street on Red and the Assembly and Malden Center islands on Orange. At Park Street the center and outer doors share stop IDs. The side the player actually used determines whether a direct return is possible. No similarity in station names, facing directions, track geometry, or platform heights can add an interchange.

## Picking a train

Walk through a signed opening after you step off, or open **Transfers** (T) for a list. [Walking without menus](throughway.md). A platform change is not a train reservation. Each row compares the walk with an arrival for the selected destination on that specific boarding stop. If the first train is close enough that you may miss it, the board can show the one after it too. The board updates while open. In timetable play it uses the simulated service clock. In live mode it estimates arrivals from vehicle observations, not agency predictions. **No fresh report** does not mean a service has been cancelled. An unconfirmed approach or an observation 45 seconds old cannot open the doors.

The [guided walk](interchange-hall.md) lets you take over, reverse, or continue. A B-to-D change at Park Street keeps you on the same platform and walks to the other stopping position. Going from Red to Green uses the stairs. The walking estimates are separate from the time needed to play the compressed scenes. This is not a journey planner.

## Client contract

`transferOptions(network, path, stop, flags={})` takes the current path and directional stop. These can be metric-frame copies; that lookup is checked against the corresponding native path and exact child/parent IDs. Each result has:

- Native `path`, its native `stop`, exact `index`, input `from`, and `kind` (`line`, `branch`, or `reverse`). A Red branch change within a common direction is a branch; Mattapan is a different line.
- Stable `id`, `route`, numeric GTFS `direction`, `title`, `headsign` / `destination`, and `variant`. Types of service sharing a route and direction remain distinct when their advertised destinations differ.
- `station` / `stationId`, `fromStation`, `platform` (published sign), exact `platformKey` (child ID), and `platformGroup` (same physical deck when explicitly known). Identical child IDs need no new walk when the player is on that boarding area. Distinct child IDs on a shared deck may still require crossing or reorienting to another track. `level`, `levelIndex`, and `fromLevelIndex` describe published levels; they are not elevations in metres.
- `access` (`same-platform`, `along-platform`, `island`, `passage`, `surface`, or the single `fare-gate` exception), `detail`, `via`, and an ordered list of `pathways` with official edges, numeric modes, labels, signage, facilities, distances, and signed stair counts where available. `walkSeconds` / `minutes` use the agency minimum walk when available, otherwise an edge-based estimate. `walkMeters` sums only published pathway length fields. Neither is a guaranteed elapsed time or full travelled distance.
- `pathIds` for compatible service variants at the **exact same stop**. Wait logic should filter candidates by these IDs, not just the representative camera `path` or only the broad line. The canonical Green E paths containing a synthetic Symphony call are never selectable; the actual timetable variants remain selectable.

`includeVariants:false` hides nonroutine heads. `includeArchived:true` restores outage-pattern arcs whose last archived service date preceded publication of version D; otherwise they are not discoverable in the default platform list. `pathAvailable(path, stop, index)` can constrain the catalog to the caller's timetable/service day. `allowFareGate:false` omits the gated Mattapan-to-Red option. `islandReady:false` uses the published passage rather than promising a geometry-verified I crossing when the corresponding frame audit failed.

The graph is independent of optional buses, Silver Line, or Commuter Rail, which are not playable routes in this network. It does not read facility outage feeds, implement fare payment, guarantee accessible alternatives, or represent surveyed geometry. A listed stair or elevator is the selected audit pathway, not every possible path through the real station. Station scenes should distinguish evidence-based layout from modeled connecting interiors.

## Evidence and regeneration

- [MBTA GTFS Winter 2027 version D](https://cdn.mbta.com/MBTA_GTFS.zip), publisher timestamp 2026-12-11T22:30:39Z, SHA-256 `3e8bd50f47177308431f1fee9c646ba83a81a58600976ff359522a97101eb0ef`. This is the same archive as the bundled network and schedule. Preserve the original ZIP or use the [MBTA archive resources](https://github.com/mbta/gtfs-documentation/) when the live download changes.
- [MBTA GTFS reference](https://github.com/mbta/gtfs-documentation/blob/master/reference/gtfs.md#pathwaystxt) defines pathway modes, physical nodes, signs, length, and stair direction. [Transfer-time fields](https://github.com/mbta/gtfs-documentation/blob/master/reference/gtfs.md#transferstxt) distinguish walking time from buffers.
- [MBTA's rapid transit map in the 2026 operating plan](https://www.mass.gov/doc/mbta-2026-yop/download#page=25), [MBTA's Downtown Crossing/Park Street contract notice](https://bc.mbta.com/business_center/bidding_solicitations/pdf/A34CN01%20CMAR%20Legal%20Notice.pdf#page=3), and the [MBTA/Milton joint statement of agreed facts (Ashmont transfer)](https://www.miltonma.gov/DocumentCenter/View/7229/Joint-Statement-of-Agreed-Facts-5-31-24#page=8) corroborate the core stations and fare exception. Consult [the physical island audit](islands.md) for the separate clearance proof.

The module's embedded rows are a reduction of four official tables, not generated scene geography:

1. Join the bundle's directional stop IDs to `stops.txt` and `levels.txt`. Retain the child ID, parent, platform sign, and level.
2. Build the directed graph from `pathways.txt`. Accept modes 1–5, omit street entrance/exit nodes, and reject cross-parent edges except the named Park Street–Downtown Crossing connection. The sole mode-6 candidate is `asmnl-022`, retained only for `70261 → 70094`. No mode 7.
3. Find a shortest directed path from each playable child, using published edge traversal seconds when present; otherwise use length / 1.25 m/s, 0.75 s per identified stair riser, or estimates of 15 s for an escalator/elevator and 8 s for an unmeasured walkway or gate. A cross-parent route must actually include `dwnxg-385` or `dwnxg-386`. Respect unrestricted `transfers.txt` prohibitions; when available use `min_walk_time` instead of the edge sum in the result. Do not use `min_transfer_time`: it includes a recommended schedule buffer.
4. Preserve the ordered IDs plus each retained pathway's actual mode, physical length, riser count, destination node's level, name, sign, and facility ID. If refreshing the snapshot, recheck the synthetic and expired pattern exclusions against the bundled timetable and verify the topology before publishing.

Run `node --test test/interchanges.test.js test/island.test.js test/platform-service.test.js` for snapshot assertions, variant de-duplication, shared-island regression, and real-service boarding semantics.

<details>
<summary>Exact snapshot reducer (Python standard library)</summary>

Run in the repository root with the feed copied to `MBTA_GTFS.zip`. Compare the output to the generated section in `src/interchanges.js` before replacing those three constants.

```python
import csv, io, json, math, zipfile
from collections import defaultdict
from heapq import heappop, heappush

archive = zipfile.ZipFile('MBTA_GTFS.zip')
def rows(name):
    with archive.open(name + '.txt') as raw:
        return list(csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8-sig')))

with open('data/network.json') as file:
    network = json.load(file)
platforms = {s['id']: s['parentId'] for p in network['paths'] for s in p['stops']}
stops = {s['stop_id']: s for s in rows('stops')}
levels = {s['level_id']: s for s in rows('levels')}
edges = {p['pathway_id']: p for p in rows('pathways')}
transfers = {(t['from_stop_id'], t['to_stop_id']): t for t in rows('transfers')
             if not (t['from_trip_id'] or t['to_trip_id'])}
graph = defaultdict(list)
for ident, p in edges.items():
    a, b = p['from_stop_id'], p['to_stop_id']
    mode = int(p['pathway_mode'])
    if mode not in (1, 2, 3, 4, 5) and ident != 'asmnl-022':
        continue
    if any(stops[x]['location_type'] == '2' for x in (a, b)):
        continue
    u, v = (stops[x]['parent_station'] for x in (a, b))
    if u != v and {u, v} != {'place-pktrm', 'place-dwnxg'}:
        continue
    fallback = (max(1, float(p['length']) / 1.25) if p['length']
                else max(1, abs(int(p['stair_count'] or 0)) * .75) if mode == 2
                else 15 if mode in (4, 5) else 8)
    seconds = float(p['traversal_time'] or fallback)
    graph[a].append((b, seconds, ident))
    if p['is_bidirectional'] == '1':
        graph[b].append((a, seconds, ident))

connections = {}
for a in sorted(platforms):
    queue, visited = [(0, a, ())], {}
    while queue:
        dist, b, steps = heappop(queue)
        if b in visited:
            continue
        visited[b] = (dist, steps)
        for next_node, cost, edge in graph[b]:
            if next_node not in visited:
                heappush(queue, (dist + cost, next_node, steps + (edge,)))
    for b, (dist, steps) in sorted(visited.items()):
        if b == a or b not in platforms:
            continue
        if 'asmnl-022' in steps and (a, b) != ('70261', '70094'):
            continue
        if platforms[a] != platforms[b] and not {'dwnxg-385', 'dwnxg-386'}.intersection(steps):
            continue
        transfer = transfers.get((a, b), {})
        if transfer.get('transfer_type') == '3':
            continue
        time = int(transfer['min_walk_time']) if transfer.get('min_walk_time') else math.ceil(dist)
        connections.setdefault(a, {})[b] = [time, ' '.join(steps)]

def level(stop):
    info = levels.get(stop['level_id'], {})
    return info.get('level_name') or None, float(info['level_index']) if info.get('level_index') else None
def data(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))
def dump(name, values, numeric_keys=False):
    print('const ' + name + '={')
    for key, value in values.items():
        print('  ' + (key if numeric_keys else data(key)) + ':' + data(value) + ',')
    print('};')

dump('connections', connections, True)
dump('platforms', {a: [parent, stops[a]['platform_name'], *level(stops[a])]
                  for a, parent in sorted(platforms.items())}, True)
used = {edge for options in connections.values() for _, steps in options.values() for edge in steps.split()}
subset = {}
for ident in sorted(used):
    p = edges[ident]
    subset[ident] = [int(p['pathway_mode']), round(float(p['length']), 2) if p['length'] else None,
                     int(p['stair_count']) if p['stair_count'] else None, level(stops[p['to_stop_id']])[1],
                     p['pathway_name'], p['signposted_as'] or None, p['facility_id'] or None]
dump('pathways', subset)
```

</details>

## Live-mode browser replay

Build the browser QA bundle with `node tools/build.mjs --qa`, then run `node tools/live-transfer.mjs` (set `CHROME` for a specific Chromium binary, or `SNAP=0` to skip screenshots). The replay serves deterministic V3 JSON:API payloads on the browser's intercepted vehicle endpoint; it does not call the real MBTA service. It starts on a Red Line train, steps onto Park Street, walks the rendered station connection, and waits for a Green B train toward Boston College. It tests refusal of a published timetable train, fresh reports at different platforms, an unconfirmed approach, and a berth report older than the 45-second boarding limit. Finally it verifies that boarding and departure retain the fresh observation's exact vehicle and trip IDs in live mode. Results and screenshots are written to `qa/journeys/live-transfer-low/` by default. These fixtures validate behavior, not actual service status or dispatch times.
