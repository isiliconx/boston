#!/usr/bin/env python3
"""Derive each stop's best-supported platform side from surveyed OpenStreetMap data."""
import argparse,collections,json,math,re,statistics
from pathlib import Path
import importlib.util
spec=importlib.util.spec_from_file_location("transit_build",Path(__file__).with_name("transit-build.py"))
b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
ROOT=Path(__file__).resolve().parents[1]
ODBL="https://www.openstreetmap.org/copyright"

# Island platforms where independent route/site geometry and photos agree.
# A few core transfers have mixed sides/levels and are resolved directionally instead.
ISLANDS={
 "Red":{"place-alfcl","place-davis","place-brdwy","place-andrw","place-jfk","place-nqncy","place-wlsta","place-qnctr","place-qamnl","place-brntn","place-shmnl","place-asmnl"},
 "Orange":{"place-ogmnl","place-mlmnl","place-welln","place-astao","place-sull","place-ccmnl","place-bbsta","place-masta","place-rugg","place-rcmnl","place-jaksn","place-sbmnl","place-grnst","place-forhl"},
 "Blue":{"place-mvbcl","place-bomnl","place-gover"},
 "Green":{"place-unsqu","place-lech","place-mgngl","place-gilmn","place-esomr","place-balsq","place-mdftf","place-kencl"}
}

# A reliable pair is stronger than a GTFS stop coordinate (often the station lobby).
# Center/side arrangements are visually audited against the OSM polyline overlays.
RIGHT_NORMAL={
 "Red":{"place-knncl","place-smmnl"},
 "Blue":{"place-wondl","place-rbmnl","place-bmmnl","place-sdmnl","place-orhte","place-wimnl","place-aport","place-aqucl","place-state"},
 "Green":{"place-armnl","place-hymnl","place-spmnl","place-prmnl","place-symcl"},
 "Green-B":{"place-brico"},
 "Green-C":{"place-hwsst","place-kntst","place-stpul","place-denrd"},
 "Green-D":{"place-brkhl","place-rsmnl","place-newto","place-newtn","place-eliot"},
 "Green-E":{"place-nuniv","place-mfa","place-lngmd","place-brmnl","place-rvrwy","place-hsmnl"},
}
DUAL={("Red","place-pktrm",0),("Red","place-pktrm",1),("Green","place-pktrm",1)}

def sub(a,b):return (a[0]-b[0],a[1]-b[1])
def dot(a,b):return a[0]*b[0]+a[1]*b[1]
def length(v):return math.hypot(*v)
def run(p):
    segs,total=b.geom(p["points"])
    def at(d):
        d=max(0,min(d,total))
        s=next((q for q in segs if q[5]+q[6]>=d),segs[-1])
        return s[0]+s[2]*(d-s[5])/s[6],s[1]+s[3]*(d-s[5])/s[6]
    return at

def ref_tags(t):
    return set(x.strip() for x in (t.get("ref","")+";"+t.get("local_ref","")).split(";") if x.strip())

def norm(s):
    return re.sub(r"[^a-z0-9]","",s.lower().replace("saint","st").replace("street","st").replace("avenue","ave").replace("square","sq"))

def station_eq(s,t):
    n=norm(s["name"])
    tt=t.get("name","")
    name=norm(tt.split(" - ")[0].split(" (")[0])
    if n==name or n==name.removesuffix("station") or name in (n+"sq",n+"station",n+"peabodysq"):return True
    return ((n in ("bostoneast","bostonuniversityeast") and name=="bueast") or
            (n=="bostonuniversitycentral" and name=="bucentral") or
            (n=="foresthills" and name=="forresthills"))

def route_ok(p,t):
    name=t.get("name","").lower()
    if "commuter rail" in name or "commuter rail" in t.get("network","").lower():return False
    route=p["route"]
    if route=="Mattapan":
        return "mattapan line" in name or t.get("light_rail")=="yes" or t.get("tram")=="yes"
    if route.startswith("Green"):
        return t.get("light_rail")=="yes" or t.get("tram")=="yes" or any(x in name for x in ("green line","government center"))
    if t.get("light_rail")=="yes" or t.get("tram")=="yes":return False
    return not any((r.lower()+" line") in name for r in ("Orange","Red","Blue") if r!=route)

def rail_ok(p,t):
    name=t.get("name","")
    if not name or t.get("service") in ("yard","siding","crossover","spur"):return False
    r=p["route"]
    if r=="Mattapan":return name.startswith("Mattapan")
    if r=="Red":
        if not name.startswith("Red Line") or "Test" in name:return False
        return name=="Red Line" or p["id"].startswith("Red-3-") and "Braintree" in name or p["id"].startswith("Red-1-") and "Ashmont" in name
    if r.startswith("Green"):
        return name=="Green Line" or name==f"Green Line ({r[-1]})" or (r in ("Green-B","Green-C") and ("Medford" in p["name"]) and name=="Green Line (E)")
    return name==r+" Line"

def near(a,b,limit):
    return abs(a[0]-b[0]) < limit and abs(a[1]-b[1]) < limit

def midpoint(poly):
    return tuple(statistics.fmean(v[i] for v in poly) for i in (0,1))

def points_in_section(poly,pos,axis,width):
    cross=(axis[1],-axis[0])
    rows=[(dot(sub(v,pos),axis),dot(sub(v,pos),cross)) for v in poly]
    a=[]
    for (u,v),(x,y) in zip(rows,rows[1:]):
        if u*x<=0 and abs(u-x)>1e-8:
            a.append(v+u*(y-v)/(u-x))
    # fall back to nearest point for shorter platform footprints near end stations
    if not a and abs(min(rows,key=lambda v:abs(v[0]))[0])<=width:
        a=[min(rows,key=lambda v:abs(v[0]))[1]]
    return a

def estimate_side(s,p,at,plat,rail,stoprefs):
    gt=b.xy((s["lon"],s["lat"]))
    d=s["d"]
    center=at(d)
    v=sub(at(d+15),at(d-15))
    if length(v)<0.02:return None
    axis=tuple(n/length(v) for n in v)
    cross=(axis[1],-axis[0])
    stop_markers=[row for row in stoprefs.get(s["id"],()) if route_ok(p,row["tags"]) and near(row["xy"][0],gt,150)]
    if not stop_markers and s["name"] in ("Braintree","Mattapan","Medford/Tufts","Oak Grove","Malden Center"):
        stop_markers=[row for row in stoprefs.get("",()) if route_ok(p,row["tags"]) and near(row["xy"][0],gt,125) and station_eq(s,row["tags"])]
    if stop_markers:
        stop_mark=min(stop_markers,key=lambda q:length(sub(q["xy"][0],center)))["xy"][0]
    else:
        stop_mark=None
    options=[]
    for q in plat:
        qmid=q["center"]
        if not near(gt,qmid,150):continue
        tag=q["tags"]
        ref=s["id"] in q["refs"]
        if not ref and not station_eq(s,tag):continue
        if not route_ok(p,tag):continue
        name=tag.get("name","").lower()
        suffix=" - ".join(name.split(" - ")[1:])
        ref_boost = 55 if ref else 0
        terminal_match= p["headsign"].lower() in suffix
        exact_terminal= 20 if terminal_match else 0
        score=length(sub(qmid,gt))-ref_boost-exact_terminal
        # Don't pick the platform bearing the opposite direction's station ID.
        if any(ref in q["refs"] for ref in opposed_refs.get((p["route"],s["id"]),()) if ref!=s["id"]):
            if not ref:score+=45
        options.append((score,q,ref,terminal_match))
    if not options:return None
    options.sort(key=lambda a:a[0])
    _,q,ref,terminal_match = options[0]
    center_plat=q["center"]
    if stop_mark is not None and abs(dot(sub(center_plat,stop_mark),axis)) < 145:
        physical=stop_mark
    else:
        # Look at the rails immediately alongside the selected platform midpoint. Its own
        # long axis and distance to the station are more accurate than a GTFS terminal anchor.
        railside=[]
        test=center_plat
        for row in rail:
            if not near(test,row["center"],210) and not any(near(test,v,40) for v in row["xy"]):continue
            piv=points_in_section(row["xy"],test,axis,12)
            for offset in piv:
                if 0.8<abs(offset)<12:
                    candidate=(test[0]+offset*cross[0],test[1]+offset*cross[1])
                    score=length(sub(candidate,center))+.13*length(sub(candidate,gt))
                    # Stations on branches that share a centerline prefer the nominal right lane
                    # until a specific track stop position establishes otherwise.
                    if dot(sub(candidate,center),cross)<0 and not p["route"].startswith("Green"):score+=3.2
                    railside.append((score,candidate))
        physical=min(railside,key=lambda a:a[0])[1] if railside else center
    estimates=points_in_section(q["xy"],physical,axis,75)
    offset=statistics.median(estimates) if estimates else dot(sub(center_plat,physical),cross)
    if abs(offset) < 1.05 or abs(offset)>18:return None
    if not (ref or terminal_match or stop_mark is not None):return None
    return (1 if offset>0 else -1),q["id"],round(offset,2),"OSM platform + rail position" if stop_mark is not None else "OSM platform + alignment"

opposed_refs={}
def refine(network,osm):
    for p in network["paths"]:
        for s in p["stops"]:
            opposed_refs[(p["route"],s["id"])]=list({t["id"] for q in network["paths"] if q["route"]==p["route"] and q["direction"]!=p["direction"] for t in q["stops"] if t["parentId"]==s["parentId"]})
    plat=[]
    stoprefs=collections.defaultdict(list)
    for q in osm:
        kind=q["tags"].get("railway")
        xy=[b.xy(q["coords"])] if q["geometry"]=="Point" else list(map(b.xy,q["coords"]))
        q.update(xy=xy,center=midpoint(xy),refs=ref_tags(q["tags"]))
        if kind=="platform":plat.append(q)
        if kind=="stop":
            for r in q["refs"] or [""]:stoprefs[r].append(q)
    for p in network["paths"]:
        at=run(p)
        rails=[q for q in osm if rail_ok(p,q["tags"])]
        for s in p["stops"]:
            if p["route"]=="Mattapan":
                s.update(side=1,sideSource="PCC right-door configuration");continue
            line=p["route"].split("-")[0]
            station=s["parentId"]
            if (line,station,p["direction"]) in DUAL:
                s.update(side=0,layout="dual",sideSource="MBTA employee rulebook: both sides");continue
            if station in ISLANDS.get(line,set()):
                s.update(side=-1,layout="island",sideSource="island platform approximation");continue
            if station in RIGHT_NORMAL.get(line,set()) or station in RIGHT_NORMAL.get(p["route"],set()):
                s.update(side=1,layout="side",sideSource="physical side-platform layout");continue
            estimate=estimate_side(s,p,at,plat,rails,stoprefs)
            if estimate:
                s.update(side=estimate[0],sideSource=estimate[3],platformOffset=estimate[2],platformOsmId=estimate[1])
    network["source"]["platformGeometry"]={"name":"© OpenStreetMap contributors","license":"ODbL 1.0","url":ODBL,"snapshot":"2026-12-12"}
    return network

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("network",type=Path)
    p.add_argument("osm",type=Path)
    p.add_argument("out",type=Path)
    a=p.parse_args()
    n=refine(json.loads(a.network.read_bytes()),json.loads(a.osm.read_bytes()))
    b.write(a.out,n)
    c=collections.Counter(s["sideSource"] for p in n["paths"] if p["primary"] for s in p["stops"])
    print("Principal stop calls by side source:",dict(c))
