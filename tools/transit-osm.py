#!/usr/bin/env python3
"""Extract surveyed railway, platform geometries and tags from Geofabrik's MA OSM PBF."""
import argparse
import json
from pathlib import Path
import osmium

ROOT=Path(__file__).resolve().parents[1]
KEYS=("name","railway","public_transport","subway","tram","light_rail","ref","operator","electrified","tunnel","bridge","layer","level","usage","service","oneway","direction","track_ref","local_ref","is_in","network","network:wikidata","wikidata","wheelchair")

def near(x,y):
    return -71.27 <= x <= -70.99 and 42.19 <= y <= 42.45

def useful(t):
    return t.get("railway") in ("subway","light_rail","tram","platform","stop","station") or t.get("public_transport") in ("platform","stop_position") and       any(t.get(u)=="yes" for u in ("subway","light_rail","tram"))

class Collector(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.data=[]
    def node(self,n):
        if not useful(n.tags) or not n.location.valid() or not near(n.lon,n.lat): return
        self.data.append(dict(id=n.id,geometry="Point",coords=[n.lon,n.lat],tags={k:n.tags[k] for k in KEYS if k in n.tags}))
    def way(self,w):
        if not useful(w.tags): return
        coords=[[n.lon,n.lat] for n in w.nodes if n.location.valid()]
        if len(coords)<2 or not any(near(*p) for p in coords): return
        self.data.append(dict(id=w.id,geometry="LineString",coords=coords,tags={k:w.tags[k] for k in KEYS if k in w.tags}))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("pbf",type=Path)
    p.add_argument("out",type=Path)
    args=p.parse_args()
    c=Collector()
    c.apply_file(str(args.pbf),locations=True,idx="flex_mem")
    args.out.write_text(json.dumps(c.data,separators=(",",":"))+"\n")
    print(f"Extracted {len(c.data)} MBTA-corridor OSM candidate records")

if __name__=="__main__":
    main()
