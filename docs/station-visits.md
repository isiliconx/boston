# Reversible station visits

The [city walks](landmark-walks.md) extend four specific gate-to-door connections. These optional street extensions are separate from the base station visit described below.

An exploratory station visit goes from the current directional rail platform to a real exit threshold and back. At a gated station, stop on the **paid side** of the published gate. The exterior endpoint is a real agency-mapped portal; it is not permission to pass the gate or to change stops. At a public station with a mapped staircase, ramp, mezzanine, bridge or lobby, stop at the interior edge of the published public entrance. Simple light-rail curb stops do not acquire imaginary station interiors.

The snapshot has **333** child-platform / entrance combinations for **174** directional rail stops in **80** station complexes. Park Street's two-sided Red calls and eastbound Green call each have independent center and outer itineraries, for **348** distinct reversible approaches in total. It is deliberately incomplete: an absent option means no compatible reversible walkway was proven from that particular platform, not that the real station has no exits or accessible paths.

| Starting platform | Example boundary and evidence |
| --- | --- |
| Park Street Red southbound / northbound | Boston Common Exit 1, gate `pktrm-433`, via **21 / 27** ascending risers from the separate outer platforms, or **26** from either edge of the center island. The street door is not part of the playable approach. |
| Kendall/MIT Red southbound / northbound | Separate Main and Third Street gates at **platform level**. Main/Third street stairs beyond the gates are recorded for audit, not walked or moved to the paid side. |
| Harvard Red southbound / northbound | Church Street and Harvard Yard, gate `harsq-146`, via **50 / 22** ascending risers; Harvard Square has a distinct lobby approach. |
| State Orange to Oak Grove | Devonshire Street Exit 1, gate `state-121`, via **41** ascending risers. |
| North Station Orange to Forest Hills | Causeway Street, gate `north-125`, via **58** ascending risers. |
| Government Center Blue | City Hall Plaza gate `gover-122`, via the documented Green Line level above the Blue platform and **59** ascending risers (both Blue directions). The Green Line walk is a connection inside one station, not a rail crossing. |
| Waban Green inbound | Beacon Street stair entrance, **17** ascending risers, no gate. |
| Braintree Red | Union Street public portal, gate `brntn-078`, **40** descending risers on the paid approach. |
| Wellington Orange | Public busway portal, gate `welln-025`, **34** ascending risers on either platform. The busway stairs beyond fare control are not playable. |
| Sullivan Square Orange | Main street and bus portal, gate `sull-033`, **30** ascending risers on either platform. |
| Riverside Green D | Grove Street public portal, gate `river-005`, clear same-level paid approach from either rail stop. The **22** street risers are beyond the gate and never playable. |

## Source and method

- [MBTA GTFS](https://cdn.mbta.com/MBTA_GTFS.zip), Winter 2027 version D, issued December 11, 2026, SHA-256 `3e8bd50f47177308431f1fee9c646ba83a81a58600976ff359522a97101eb0ef`. The archive matches the game network. The extracted records are official station names, portal positions, level names and pathway semantics, not a survey of real passage meshes.
- [MBTA's GTFS reference](https://github.com/mbta/gtfs-documentation/blob/master/reference/gtfs.md#pathwaystxt) defines modes 1 (walkway/ramp), 2 (stairs), 6 (enter fare control) and 7 (exit fare control), as well as signed riser counts. [MBTA's Park Street/Downtown Crossing contract notice](https://bc.mbta.com/business_center/bidding_solicitations/pdf/A34CN01%20CMAR%20Legal%20Notice.pdf#page=3) independently identifies separate Red platform and concourse levels. The two complexes are **not** linked by this visit feature; the Winter Street connection remains a separate interchange.
- Retain only same-parent walks on published walkway/ramp or stair edges with a reciprocal walkway/ramp or stair. Drop explicit track crossings, unauthorized directional signs (for example, “Not an entrance”), intermediate service platforms and all mode-3/4/5 moving walks, escalators and elevators. Park generic node descriptions sometimes say “elevator” on genuine mode-2 stair records; for example, reciprocal `pktrm-504/505` explicitly report **+20/−20** risers. The sole approved intermediate platform group is Government Center Green when going up from either Blue directional platform, because the published staircase route reaches the exit through that level.
- A paid-side gate is accepted only if a further published walk from the gate’s unpaid side reaches a mapped public portal. The gate and that onward walk are reference metadata only. A mode-7 edge permits exit; it does not itself mean the bank is labeled “Exit only.” Only agency route/node signage supplies that label. An unmatched reverse entry is kept as an audit flag, not evidence of an exit-only gate. The Ashmont trolley lobby is public; the Alewife-bound Red departure platform has its own gates. No round-trip visits originate from Ashmont’s Red drop-off platform: GTFS signs all return approaches to that platform “Exit only,” even though it records their physical geometry.
- Mixed public portal labels can mention parking without being garage-only. Only four exact gate/portal pairs that lead to a documented public destination bypass that name filter: Union Street at Braintree, the public busway at Wellington, the street portal at Sullivan Square and Grove Street at Riverside. These are paid-side approaches, not garage or busway walks.
- An ungated route must contain a staircase or explicit station architecture (a lobby, bridge, ramp, etc.). No route is inferred from nearby coordinates, street names or the layout of another station. Public or paid-side paths can legitimately climb and descend before they reach a portal. Woodland has only ungraded mode-1 platform-to-portal links. The East Somerville feed maps ungraded mode-1 links via named crossing nodes, not reversible stairs, graded ramps or a lobby. Neither is included in the station-visit graph.
- Minutes and metres are approximate. `walkMeters`/ `returnMeters` sum only given lengths, so stair and other unmeasured distances may be missing. `walkSeconds` uses published traversal times where available, otherwise a walking or stair-rate estimate. Nodes retain raw level indices, not heights in metres. A GTFS mode-1 edge with a positive or negative published `max_slope` exposes `step.ramp` with a direction and signed maximum grade, not an average grade or exact elevation change. When the portal sign labels and gate names disagree, retain both and use the portal’s actual name for the public-facing choice. Park’s gate `pktrm-169`, named Exit 4 internally, leads through explicit published links to portal Exit 2; the playable barrier says “Exit Only” without borrowing the portal number. No real-time closure, fare purchase, accessible route recommendation or gate operation is modeled.

## Green D and Mattapan public approaches

In the public walk scenes, the stair wings and street thresholds vary by site. Fenway uses Park Drive bridge framing, Longwood a planted Emerald Necklace edge, Brookline Village a brick surround, Brookline Hills a modern school-side glass treatment, Beaconsfield and Chestnut Hill stone or hillside accents, and Reservoir a simple scenic busway canopy. Newton Centre and Newton Highlands use different stone, timber, and canopy treatments informed by the old depots and modernized approaches. Eliot uses dark bridge framing, Waban's Beacon Street entrance carries its green-and-white blade, and the Mattapan line ranges from Butler's greenway fence and Valley Road's steep hillside entrance to the glass and angled steel of Ashmont's public trolley lobby.

Visual references: [Fenway Park Drive staircase](https://www.bostonglobe.com/2021/09/26/metro/mbta-stations-bureaucratic-quagmire-potential-safety-risk-who-is-responsible-stairs/), [Longwood's photographs](https://www.subwaynut.com/mbta/green_line/longwood_d/index.php), [Brookline Hills accessibility project (MBTA)](https://www.mbta.com/projects/brookline-hills-station-accessibility-improvements), [D branch access improvements (MBTA)](https://www.mbta.com/projects/green-line-d-branch-station-accessibility-improvements), [Reservoir photographs](https://subwaynut.com/mbta/green_line/reservoir/index.php), [Newton Centre ramps and depot](https://subwaynut.com/mbta/green_line/newtoncenter/p2.php), [Newton Highlands canopy (project architect)](https://www.taylorburns.com/work/newton-highlands-accessibility-improvements), [Eliot entrance and ramp photos](https://milesintransit.com/2016/03/31/elio/), [Waban Beacon Street entrance](https://1.bp.blogspot.com/-KH0Sao0OZXQ/VvyFltaCz7I/AAAAAAAAOPs/K6zapPxbtuEUJEFcLjxGvUKUbMEKWBBLg/s1600/MBTA%2BWaban%2BEntrance.JPG), [Butler](https://commons.wikimedia.org/wiki/Category:Butler_station_(MBTA)), [Valley Road](https://commons.wikimedia.org/wiki/Category:Valley_Road_station) and [Ashmont south / trolley loop](https://commons.wikimedia.org/wiki/File:Ashmont_south_entrance.JPG).

Materials, compact furniture, and structural forms are modeled approximations, not a survey or signs of additional accessible connections. New fixtures stay outside the navigable corridor or past the nonplayable threshold. No fare gates, doors, or extra paths are inferred at public stations. The dedicated geometry test covers all 55 directional/portal options at 14 sites.

### One alternate way up

The paired route table counts walks, not modes. In the Porter simulation, [three moving runs](hall-horizon.md) from this same archive are rendered adjacent to the 117-step central stair. One facing each direction can carry the player. These directional escalator records are not inserted into the reversible step/walkway graph, and do not change its station, door or path totals. The two modeled platform approaches remain distinct.

## Runtime contract

`stationVisits(path, stop)` returns verified options only for the exact GTFS child and parent on the supplied path. Each option exposes `entrance`, `threshold`, directed `steps`, exact reciprocal `returnSteps`, source identifiers, known signed risers, level names and distance/time metadata. `entrance.lat/lon` are for attribution and spatial orientation, not placement of colliders. `threshold.gateId`, `access` and `paidSide` distinguish a gate from a public boundary. `referenceBeyondThreshold` is **never playable**. Use `availableVisits(path, stop, person)` from `src/visit-approach.js` for the passenger menu. The controller supplies the current effective service stop (including a verified selected edge of a shared island); the helper uses the actual navigation deck and accepts a changed stop ID only on an audited center-island pair. For Park's two-sided calls, only center access edges are accepted on side `-1` and only outer on side `+1`. At selection, `visitApproach(option, person, {stop})` checks the current position, stop and side again and returns a collision-tested `{landing, path, length}` in the frame the walker already occupies. It prefers an actual modeled stair for an upward trip, an open platform span for same-level or down-first trips, and never switches sides or paths. The approach coordinates and accuracy of subsequent 3D scenery remain distinct from official topology.

Run `node --test test/station-visits.test.js test/visit-approach.test.js` for route identities, threshold and egress continuity, required source side, and collision-safe approach to all 348 distinct walks. Representative real door positions are exercised with the same walking controller used in game, including reverse travel.

<details>
<summary>Reproduce the embedded graph</summary>

Use the archived ZIP for this same version. Run the reducer below in the repository root: `python3 reduce-visits.py /path/to/MBTA_GTFS.zip > data/station-visits.json`. Compare its output with the checked-in snapshot before changing routes.

```python
"""Extract reversible, same-station approaches to official station exits."""
import csv, hashlib, io, json, math, re, sys, zipfile
from collections import defaultdict
from heapq import heappop, heappush
from pathlib import Path

feed = Path(sys.argv[1])
with zipfile.ZipFile(feed) as z:
    def rows(file):
        return list(csv.DictReader(io.TextIOWrapper(z.open(file+'.txt'),encoding='utf-8-sig')))
    sources = {s['stop_id']: s for s in rows('stops')}
    levels = {s['level_id']: s for s in rows('levels')}
    paths = rows('pathways')
net=json.loads(Path('data/network.json').read_text())
rail = {s['id']:s['parentId'] for p in net['paths'] for s in p['stops']}
coordinate=lambda x: round(float(x),7) if x else None
street_hint=re.compile(r'\b(street|st|avenue|ave|plaza|square|common|broadway|road|way|boulevard|blvd|drive)\b',re.I)
blocked_door=re.compile(r'elevator|escalator|garage|parking|(?<!bus)\bplatform\b|employee|maintenance',re.I)
track_cross=re.compile(r'(?:across|cross(?:ing|es)?) (?:the |both |railroad )?(?:rail|(?:train )?tracks?)|railroad crossing|track crossing|at.grade (?:rail|track)',re.I)
forbidden_direction=re.compile(r'^\s*(?:not an entrance|no entry|do not enter|no pedestrian access|exit[ -]only)\s*$',re.I)
architecture=re.compile(r'\b(lobby|mezzanine|concourse|covered pedestrian bridge|pedestrian bridge|ramp|stair(?:s|way|case)?)\b',re.I)
role=lambda key:sources[key]['location_type']
parent=lambda key:sources[key]['parent_station']
title=lambda key:sources[key]['stop_desc'] or sources[key]['stop_name'] or key
edge_by_id={p['pathway_id']:p for p in paths}
def level(key):
    raw=levels.get(sources[key]['level_id'],{})
    return [raw.get('level_name') or None,float(raw['level_index']) if raw.get('level_index') else None]
def location(key):
    return [key,title(key),coordinate(sources[key]['stop_lat']),coordinate(sources[key]['stop_lon']),*level(key)]
# These mixed-purpose labels name documented public destinations and are
# allowed only from the paired paid-area exit, never as garage-only links.
public_gate_portals={
    'brntn-078':'door-brntn-faregates',  # Union St / buses
    'welln-025':'door-welln-busway',    # public busway, not Station Landing garage
    'sull-033':'door-sull-main',        # main street / bus portal
    'river-005':'door-river-estairs',   # Grove Street
}
def valid_street(key,gate_id=None):
    if role(key)!='2' or not sources[key]['stop_lat'] or not sources[key]['stop_lon']:
        return False
    if blocked_door.search(title(key)) and public_gate_portals.get(gate_id)!=key:
        return False
    n=level(key)[0] or ''
    return bool(street_hint.search(n) or n.lower() in ('on street','street'))
def seconds(p):
    if p['traversal_time']:
        return float(p['traversal_time'])
    if p['length']:
        return max(1,float(p['length'])/1.23)
    if p['stair_count']:
        return max(1,abs(int(p['stair_count']))*.74)
    return 7
def meters(p):
    return float(p['length']) if p['length'] else 0
def number(x):
    return int(x) if x else None

physical=defaultdict(list)
gates=defaultdict(list)
regulated=set()
entry_pairs=set()
for p in paths:
    a,b=p['from_stop_id'],p['to_stop_id']
    if a not in sources or b not in sources or parent(a)!=parent(b) or parent(a) not in rail.values():
        continue
    mode=p['pathway_mode']
    if mode in ('6','7'):
        regulated.add(parent(a))
        if mode=='7':gates[parent(a)].append(p)
        else:entry_pairs.add((a,b))
        continue
    # A numbered stair needs a nonzero, signable count to be rendered.
    if mode=='2' and not number(p['stair_count']):continue
    if mode not in ('1','2') or track_cross.search(p['pathway_name']+' '+p['signposted_as']):
        continue
    # Agency's station-path graph includes transit platforms of other modes.
    # An exit itinerary does not use any service stop as a connector.
    if any(role(node)=='0' and node not in rail for node in (a,b)):
        continue
    physical[(a,b,mode)].append(p)
    if p['is_bidirectional']=='1':
        cloned=dict(p)
        cloned['pathway_id']=p['pathway_id']+'~'
        cloned['from_stop_id'],cloned['to_stop_id']=b,a
        if p['stair_count']:cloned['stair_count']=str(-int(p['stair_count']))
        if p['max_slope']:cloned['max_slope']=str(-float(p['max_slope']))
        # No reverse sign shown by an unpaired bidirectional edge.
        cloned['signposted_as']=''
        edge_by_id[cloned['pathway_id']]=cloned
        physical[(b,a,mode)].append(cloned)

graph=defaultdict(list)
for (a,b,mode),options in physical.items():
    reverse=physical.get((b,a,mode),[])
    for p in options:
        direct=number(p['stair_count'])
        choices=[r for r in reverse if mode=='1' or direct is None or number(r['stair_count']) in (None,-direct)]
        if not choices:continue
        best=min(choices,key=lambda r:(abs(meters(p)-meters(r)),abs(seconds(p)-seconds(r)),r['pathway_id']))
        graph[a].append((b,seconds(p),p['pathway_id'],best['pathway_id']))

# Both directional Red stop IDs at Park Street represent the exterior
# platform plus one edge of the center island. GTFS names the access
# stair nodes independently and supplies reciprocal edges to both decks.
park_decks={
    '70075': {'outer':{'pktrm-000','pktrm-001','pktrm-002','pktrm-003'}, 'center':{'pktrm-006','pktrm-007','pktrm-008','pktrm-009'}},
    '70076': {'outer':{'pktrm-023','pktrm-024','pktrm-025','pktrm-026'}, 'center':{'pktrm-029','pktrm-030','pktrm-031','pktrm-032'}},
    '70200': {'outer':{'pktrm-105'}, 'center':{'pktrm-106'}},
}
def reachable(start, *, egress=False, deck=None):
    # Public V3 wayfinding and the named GTFS stairs establish that the
    # Government Center Blue route walks the Green platform on the level above.
    # No other child platform is used as an inferred connector.
    allowed={'70201','70202'} if parent(start)=='place-gover' and start in {'70039','70040'} else set()
    pending=[(0,start,(),())]
    done={}
    while pending:
        dur,node,edges,reverse=heappop(pending)
        if node in done:continue
        done[node]=(dur,edges,reverse)
        if node!=start and node not in allowed and (node in rail or role(node) in ('0','2')):
            continue
        for b,t,i,r in graph[node]:
            if node==start and deck and i not in park_decks[start][deck]:continue
            if forbidden_direction.search(edge_by_id[i]['signposted_as']):continue
            if not egress and forbidden_direction.search(edge_by_id[r]['signposted_as']):continue
            if b not in done:heappush(pending,(dur+t,b,edges+(i,), (r,)+reverse))
    return done

def stairs_seen(steps):
    return any(edge_by_id[e]['pathway_mode']=='2' or architecture.search(edge_by_id[e]['pathway_name'])
               or any(architecture.search(level(edge_by_id[e][x])[0] or '') for x in ('to_stop_id','from_stop_id')) for e in steps)
def path_summary(result):
    duration,edges,reverse=result
    return [round(duration),round(sum(meters(edge_by_id[p]) for p in edges),1),
            round(sum(seconds(edge_by_id[p]) for p in reverse)),
            round(sum(meters(edge_by_id[p]) for p in reverse),1),list(edges),list(reverse)]
def gate_exit_only(g):
    # Mode 7 can be paired with a reciprocal mode-6 entry at the same
    # gates. Only a published exit-only label supports printing that
    # wayfinding; a missing reciprocal entry may be a dataset omission.
    names=' '.join((g['pathway_name'],g['signposted_as'],title(g['from_stop_id'])))
    return bool(re.search(r'\bexit[ -]only\b',names,re.I))
def entrance_from_gate(g):
    unpaid=g['to_stop_id']
    available=reachable(unpaid,egress=True)
    options=[(result[0],key,result) for key,result in available.items() if valid_street(key,g['pathway_id'])]
    if not options:return None
    _,door,egress=min(options)
    return door,egress

station_gate_approaches={s:[(g,x) for g in gs if (x:=entrance_from_gate(g))] for s,gs in gates.items()}
options={}
used_nodes=set()
used_edges=set()
for start,station in sorted(rail.items()):
    for deck in park_decks.get(start,{None:None}):
        avail=reachable(start,deck=deck)
        seen={}
        for gate,(entrance,egress) in station_gate_approaches.get(station,[]):
            stop=gate['from_stop_id']
            walk=avail.get(stop)
            if not walk or not walk[1]:continue
            if not stairs_seen((*walk[1],*egress[1])):continue
            # Deduplicate repeated corridors to the same actual portal.
            cost=walk[0]+.45*egress[0]
            row=[entrance,stop,gate['pathway_id'],*path_summary(walk),list(egress[1]),deck,gate_exit_only(gate),(gate['to_stop_id'],gate['from_stop_id']) in entry_pairs]
            display=title(entrance)
            if display not in seen or cost<seen[display][0]:seen[display]=(cost,row)
        if station not in regulated or start=='70261':  # Ashmont trolley lobby is outside the Red fare gates.
            for entrance,walk in avail.items():
                if not valid_street(entrance) or not walk[1] or not stairs_seen(walk[1]):continue
                display=title(entrance)
                if display in seen:continue
                seen[display]=(walk[0],[entrance,entrance,None,*path_summary(walk),[],deck,False,None])
        if not seen:continue
        selected=[]
        for _,row in sorted(seen.values(),key=lambda v:(v[0],v[1][0])):
            entrance,threshold,gate,_,_,_,_,direct,back,egress,_,_,_=row
            if threshold in [v[1] for v in selected]:continue
            selected.append(row)
            used_nodes.update((start,entrance,threshold))
            used_edges.update((*direct,*back,*egress))
            if gate:used_edges.add(gate)
            if len(selected)>=5:break
        options.setdefault(start,[]).extend(selected)
for i in used_edges:
    p=edge_by_id[i]
    used_nodes.update((p['from_stop_id'],p['to_stop_id']))
out_edges={}
for i in sorted(used_edges):
    p=edge_by_id[i]
    out_edges[i]=[p['from_stop_id'],p['to_stop_id'],int(p['pathway_mode']),round(meters(p),2) if p['length'] else None,
                  number(p['stair_count']),p['pathway_name'],p['signposted_as'] or None,p['facility_id'] or None,
                  float(p['max_slope']) if p['max_slope'] else None]
out={'source':{'publisher':'MassDOT / MBTA','feed':net['source']['version'],
               'sha256':hashlib.sha256(feed.read_bytes()).hexdigest(),'format':2},
     'platforms':options,'parent':{s:rail[s] for s in options},
     'nodes':{s:[*location(s)[1:],parent(s),role(s)] for s in sorted(used_nodes)},'edges':out_edges}
print(json.dumps(out,sort_keys=True,separators=(',',':'),ensure_ascii=False))
```

</details>
