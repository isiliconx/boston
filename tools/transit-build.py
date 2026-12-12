#!/usr/bin/env python3
"""Build MBTA route geometry and compact timetable data from official exports."""
import argparse
import collections
import csv
import hashlib
import io
import json
import math
import pathlib
import statistics
import urllib.request
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
GTFS = "https://cdn.mbta.com/MBTA_GTFS.zip"
GIS = "https://arcgisserver.digital.mass.gov/arcgisserver/rest/services/AGOL/MBTA_Rapid_Transit/MapServer/4/query?where=1%3D1&outFields=LINE,ROUTE,GRADE&f=geojson&outSR=4326&returnGeometry=true"
ROUTES = ("Red", "Orange", "Blue", "Green-B", "Green-C", "Green-D", "Green-E", "Mattapan")
R = 6371008.8
X = R * math.pi / 180 * math.cos(math.radians(42.36))
Y = R * math.pi / 180

def dist(a, b):
    u, v, dy, dx = map(math.radians, (a[1], b[1], b[1] - a[1], b[0] - a[0]))
    h = math.sin(dy / 2)**2 + math.cos(u) * math.cos(v) * math.sin(dx / 2)**2
    return 2 * R * math.asin(math.sqrt(min(1, h)))

def xy(p):
    return ((p[0] + 71.06) * X, (p[1] - 42.36) * Y)

def geom(points):
    flat = list(map(xy, points))
    d = 0
    segs = []
    for i, (a, b) in enumerate(zip(flat, flat[1:])):
        dx, dy = b[0] - a[0], b[1] - a[1]
        dd = dist(points[i], points[i+1])
        if dd < 1e-7:
            continue
        segs.append((a[0], a[1], dx, dy, dx*dx + dy*dy, d, dd))
        d += dd
    return segs, d

def project(s, x, y):
    ax, ay, dx, dy, sq, _, _ = s
    t = max(0., min(1., ((x - ax)*dx + (y - ay)*dy) / sq))
    ex, ey = x - ax - t*dx, y - ay - t*dy
    return t, ex*ex + ey*ey

def snap(segs, p, lower=0):
    x, y = xy(p)
    best = (float("inf"), 0., 0.)
    for s in segs:
        ax, ay, dx, dy, sq, d, dd = s
        if d + dd < lower:
            continue
        t, err = project(s, x, y)
        if d + t*dd >= lower and err < best[0]:
            right = ((x - ax)*dy - (y - ay)*dx) / math.sqrt(sq)
            best = (err, d + t*dd, right)
    return best

def grade_segments(features):
    out = collections.defaultdict(list)
    for f in features:
        p, shape = f["properties"], f["geometry"]
        line, name, grade = p["LINE"], p["ROUTE"], p["GRADE"]
        if line not in ("RED", "ORANGE", "BLUE", "GREEN"):
            continue
        eligible = [line.title()]
        if line == "GREEN":
            eligible = ["Green-" + c for c in name.split(" - ")[0].split() if c in "BCDE"]
            # The B/C through trips to Medford use the same northern track as the E.
            if name in ("D E", "E - Medford/Tufts"):
                eligible += ["Green-B", "Green-C"]
        elif name == "Mattapan Trolley":
            eligible = ["Mattapan"]
        elif line == "RED":
            eligible = ["Red-Braintree"] if name.startswith("B -") else ["Red-Ashmont"] if "Ashmont  C" in name else ["Red-Braintree", "Red-Ashmont"]
        pieces = shape["coordinates"] if shape["type"] == "MultiLineString" else [shape["coordinates"]]
        for piece in pieces:
            for s in geom(piece)[0]:
                for e in eligible:
                    out[e].append((s, grade, name))
    return out

def interpretation(route, grade, lon, lat):
    if grade == 7: return "tunnel"
    if grade == 6: return "surface"
    if grade == 4:
        if route=="Red" and 42.358 < lat < 42.363 and -71.0816 < lon < -71.0705:
            return "bridge" # Longfellow Bridge, outside the immediate portal approaches
        if route.startswith("Green") and 42.367 < lat < 42.371 and -71.0746 < lon < -71.0671:
            return "bridge" # Charles River and canal spans of Lechmere Viaduct
        if route=="Orange" and 42.3959 < lat < 42.3981:
            return "bridge" # Mystic River crossing
        return "viaduct"
    if grade in (2, 3) and route.startswith("Green"): return "street"
    return "surface" # Mattapan Grade 3 is not street-running; largely exclusive ROW

def sections(segs, length, grade_refs, route):
    if not grade_refs:
        return [dict(start=0,end=round(length,3),type="surface",grade=None)]
    runs = []
    k = 0
    # Sample every eight metres. A grade changes at the nearest MassGIS centerline transition;
    # sampling each native vertex would bias long GTFS chords toward the outer portal.
    for i in range(math.ceil(length / 8)):
        d = min(length, i*8)
        while k < len(segs)-1 and d > segs[k][5] + segs[k][6]: k += 1
        s = segs[k]
        t = min(1, (d-s[5])/s[6])
        x, y = s[0]+t*s[2],s[1]+t*s[3]
        closest, grade, name = min(grade_refs, key=lambda q: project(q[0],x,y)[1])
        kind = interpretation(route, grade, x/X-71.06, y/Y+42.36)
        if not runs or (runs[-1][2], runs[-1][3]) != (kind, grade):
            at = max(0, d-4)
            if runs: runs[-1][1] = at
            runs.append([at, length, kind, grade])
    # Remove one-sample ambiguities at switches/portals, never discard a larger named span.
    for i in range(len(runs)-2, 0, -1):
        a, b, c = runs[i-1:i+2]
        if (a[2], a[3]) == (c[2], c[3]) and b[1] - b[0] < 16:
            a[1] = c[1]
            del runs[i:i+2]
    return [dict(start=round(a,3),end=round(b,3),type=t,grade=g) for a,b,t,g in runs if b-a>0.01]

def seconds(s):
    if not s: return None
    h, m, s = map(int, s.split(":"))
    return h*3600 + m*60 + s

def reader(z, name):
    return csv.DictReader(io.TextIOWrapper(z.open(name + ".txt"), encoding="utf-8-sig", newline=""))

def write(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"))+"\n")
    tmp.replace(path)

def build(gtfs, gis, outdir):
    z = zipfile.ZipFile(gtfs)
    meta = next(reader(z, "feed_info"))
    patterns = {p["route_pattern_id"]:p for p in reader(z,"route_patterns") if p["route_id"] in ROUTES}
    trips = {t["trip_id"]:t for t in reader(z,"trips") if t["route_id"] in ROUTES and t["trip_route_type"] in ("","0","1")}
    stops = {s["stop_id"]:s for s in reader(z,"stops")}
    timings = collections.defaultdict(list)
    for s in reader(z, "stop_times"):
        if s["trip_id"] in trips and (s["pickup_type"] != "1" or s["drop_off_type"] != "1"):
            timings[s["trip_id"]].append((int(s["stop_sequence"]),s["stop_id"],seconds(s["arrival_time"]),seconds(s["departure_time"])))
    for t in timings.values(): t.sort()
    grade = grade_segments(json.loads(gis.read_bytes())["features"])
    def signature(trip_id):
        return tuple(stops[s]["parent_station"] or s for _,s,_,_ in timings[trip_id])
    indexed = collections.defaultdict(list)
    alternate = {}
    for key,t in trips.items():
        if key not in timings or t["service_id"] == "canonical": continue
        q = t["route_pattern_id"]
        if q not in patterns: raise ValueError(f"Unknown pattern {q}")
        pattern = patterns[q]
        sig = signature(key)
        if sig != signature(pattern["representative_trip_id"]):
            variant = (q,sig)
            if variant not in alternate:
                alternate[variant] = f'{q}.{t["shape_id"]}'
                if alternate[variant] in patterns:
                    raise ValueError(f"Shape reused across distinct station patterns: {variant}")
                patterns[alternate[variant]] = dict(pattern,representative_trip_id=key,
                    route_pattern_name=f"{stops[timings[key][0][1]]['stop_name']} - {stops[timings[key][-1][1]]['stop_name']}",
                    canonical_route_pattern="2")
            q = alternate[variant]
        indexed[q].append((key,t))
    shape_ids = {trips[p["representative_trip_id"]]["shape_id"] for p in patterns.values()}
    shapes = collections.defaultdict(list)
    for s in reader(z, "shapes"):
        if s["shape_id"] in shape_ids:
            shapes[s["shape_id"]].append((int(s["shape_pt_sequence"]), [float(s["shape_pt_lon"]),float(s["shape_pt_lat"])]))
    path_objs = {}
    schedule_group = []
    group_lookup = {}
    dropped = collections.Counter()
    service_ids = set()
    for q,p in patterns.items():
        representative = p["representative_trip_id"]
        route = p["route_id"]
        base = trips[representative]
        points = [v for _,v in sorted(shapes[base["shape_id"]])]
        segs, length = geom(points)
        route_stops = []
        last = -1
        for seq, sid, _, _ in timings[representative]:
            s = stops[sid]
            coords = (float(s["stop_lon"]),float(s["stop_lat"]))
            err, d, offset = snap(segs,coords,last+0.02)
            if not math.isfinite(err): raise ValueError(f"Stop outside route: {q} {sid}")
            route_stops.append(dict(id=sid,parentId=s["parent_station"] or sid,name=s["stop_name"],lon=coords[0],lat=coords[1],d=round(d,3),side=1,sideSource="unverified",platformCode=s["platform_code"] or None,sequence=seq,stepFree=s["wheelchair_boarding"]=="1",distanceFromShape=round(math.sqrt(err),1),crossTrack=round(offset,2)))
            last=d
        key = route if route!="Red" else "Red-Braintree" if q.startswith("Red-3-") else "Red-Ashmont"
        objs = dict(id=q,route=route,direction=int(p["direction_id"]),headsign=base["trip_headsign"],shapeId=base["shape_id"],patternId=p["route_pattern_id"],patterns=[p["route_pattern_id"]],primary=p["canonical_route_pattern"]=="1",name=p["route_pattern_name"],points=points,length=round(length,3),stops=route_stops,sections=sections(segs,length,grade[key],route))
        path_objs[q] = objs
        samples = []
        sig = [s["parentId"] for s in route_stops]
        # Keep actual GTFS seconds >24h on their service day, including Saturday night rollover.
        for tripid,t in indexed[q]:
            tt = timings[tripid]
            if not tt or len(tt)!=len(route_stops) or any(x[j] is None for x in tt for j in (2,3)):
                dropped[q]+=1; continue
            if [(stops[x[1]]["parent_station"] or x[1]) for x in tt] != sig:
                dropped[q]+=1; continue
            start = tt[0][3]
            profile = tuple(v-start for x in tt for v in x[2:])
            samples.append(profile)
            group = (q, t["service_id"], profile)
            if group not in group_lookup:
                group_lookup[group] = len(schedule_group)
                schedule_group.append(dict(pathId=q,serviceId=t["service_id"],times=profile,departures=[]))
            schedule_group[group_lookup[group]]["departures"].append(start)
            service_ids.add(t["service_id"])
        if samples:
            # Pick an observed profile nearest to its median arrival, preserving monotone
            # arrivals/departures and an actual sequence of schedule running times.
            median_end = statistics.median(v[-2] for v in samples)
            mean_time = tuple(statistics.median(v[j] for v in samples) for j in range(len(samples[0])))
            chosen = min(samples, key=lambda v: sum(abs(a-b) for a,b in zip(v,mean_time)) + abs(v[-2]-median_end))
        else:
            d0 = route_stops[0]["d"]
            chosen = tuple(round((s["d"]-d0)/8+20*j) for j,s in enumerate(route_stops) for _ in range(2))
        for j,s in enumerate(route_stops):
            s["arrive"],s["depart"] = chosen[2*j:2*j+2]
        objs["timingSource"] = "schedule" if samples else "approximation"
    # Canonical E keeps Symphony visible and playable; the real schedule presently bypasses it.
    # Transfer exact neighboring timetable anchors; give Symphony only an estimated intermediate time.
    for n in (0,1):
        full = path_objs.get(f"Green-E-C1-{n}")
        actual = path_objs.get(f"Green-E-886-{n}")
        if not full or not actual or actual["timingSource"] != "schedule": continue
        anchors = {s["parentId"]:s for s in actual["stops"]}
        for i,s in enumerate(full["stops"]):
            match = anchors.get(s["parentId"])
            if match:
                s["arrive"],s["depart"] = match["arrive"],match["depart"]
            elif 0<i<len(full["stops"])-1:
                a,b = full["stops"][i-1],full["stops"][i+1]
                aa,bb = anchors[a["parentId"]],anchors[b["parentId"]]
                s["arrive"] = s["depart"] = round(aa["depart"] + (bb["arrive"]-aa["depart"]) * (s["d"]-a["d"])/(b["d"]-a["d"]))
        full["timingSource"] = "schedule with theoretical Symphony stop"
    for g in schedule_group: g["departures"].sort()
    weekday_cols = ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]
    services = {c["service_id"]:dict(start=int(c["start_date"]),end=int(c["end_date"]),days=sum((c[w]=="1")<<i for i,w in enumerate(weekday_cols)),exceptions={}) for c in reader(z,"calendar") if c["service_id"] in service_ids}
    for e in reader(z,"calendar_dates"):
        if e["service_id"] not in service_ids: continue
        entry = services.setdefault(e["service_id"],dict(start=0,end=0,days=0,exceptions={}))
        entry["exceptions"][e["date"]] = e["exception_type"]=="1"
    for e in service_ids-services.keys():
        raise RuntimeError(f"missing service calendar {e}")
    apply_platform_layout(path_objs)
    source = dict(name="MassDOT / MBTA",url=GTFS,version=meta["feed_version"],start=meta["feed_start_date"],end=meta["feed_end_date"],sha256=hashlib.sha256(gtfs.read_bytes()).hexdigest(),gradeUrl=GIS,gradeProvider="MassGIS / CTPS",license="https://www.mass.gov/doc/developers-license-agreement-11132009/download")
    write(outdir/"network.json",dict(paths=list(path_objs.values()),source=source,
        routes={r["route_id"]:dict(name=r["route_long_name"],color="#"+r["route_color"]) for r in reader(z,"routes") if r["route_id"] in ROUTES}))
    write(outdir/"transit-schedule.json",dict(source=source,services=services,groups=schedule_group))
    print("Trips:",sum(len(g["departures"]) for g in schedule_group),"groups:",len(schedule_group),"omitted mismatched station patterns:",dict(dropped))

def apply_platform_layout(paths):
    # These first-pass sides are improved using separately sourced station layouts.
    for p in paths.values():
        for s in p["stops"]:
            if abs(s["crossTrack"]) >= 1.45 and s["distanceFromShape"] < 12:
                s["side"] = 1 if s["crossTrack"] >= 0 else -1
                s["sideSource"] = "platform coordinate offset"

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--gtfs",type=pathlib.Path,required=True)
    p.add_argument("--gis",type=pathlib.Path,required=True)
    p.add_argument("--out",type=pathlib.Path,default=ROOT/"data")
    p.add_argument("--download",action="store_true")
    args=p.parse_args()
    if args.download:
        urllib.request.urlretrieve(GTFS,args.gtfs)
        urllib.request.urlretrieve(GIS,args.gis)
    args.out.mkdir(parents=True,exist_ok=True)
    build(args.gtfs,args.gis,args.out)

if __name__=="__main__":
    main()
