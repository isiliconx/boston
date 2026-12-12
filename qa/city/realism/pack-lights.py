#!/usr/bin/env python3
"""Compile public-domain municipal streetlight points, no proprietary layer."""
import argparse
import base64
import collections
import csv
import json
import math
import struct
from pathlib import Path
from pyproj import Transformer
import shapefile

def xy(lon, lat):
    return (lon + 71.06) * 82200, (42.356 - lat) * 111100

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('boston_csv')
    ap.add_argument('cambridge_shp')
    ap.add_argument('--output', default='assets/city/lights-data.js')
    o = ap.parse_args()
    world = json.loads(Path('data/city-world.json').read_text())
    size = world['tileSize']
    paths = json.loads(Path('data/network.json').read_text())['paths']
    rail_cells = collections.defaultdict(set)
    for f in paths:
        ps = [xy(*p) for p in f['points']]
        for (x, z), (u, v) in zip(ps, ps[1:]):
            n = max(1, math.ceil(math.hypot(u-x, v-z)/25))
            for j in range(n+1):
                a, b = round((x+(u-x)*j/n)*.25)*4, round((z+(v-z)*j/n)*.25)*4
                rail_cells[math.floor(a/185), math.floor(b/185)].add((a, b))
    def on_corridor(x, z):
        a, b = math.floor(x/185), math.floor(z/185)
        return any((x-u)**2+(z-v)**2 <= 185**2 for i in (-1, 0, 1) for j in (-1, 0, 1)
                   for u, v in rail_cells.get((a+i, b+j), ()))
    points = collections.defaultdict(set)
    counts = collections.Counter()
    def add(lon, lat, style, source):
        if not (-71.22 < lon < -70.95 and 42.19 < lat < 42.49):
            return
        x, z = xy(lon, lat)
        ix, iz = math.floor(x / size), math.floor(z / size)
        k = f'{ix},{iz}'
        if k not in world['tiles'] or not on_corridor(x, z):
            return
        raw = (round((x-ix*size)*4), round((z-iz*size)*4), style)
        if raw not in points[k]:
            points[k].add(raw)
            counts[source] += 1

    # These records are the named PDDL Analyze Boston download, NOT the
    # separate GIS REST layer whose metadata prohibits redistribution.
    with open(o.boston_csv, encoding='utf-8-sig') as inp:
        for row in csv.DictReader(inp):
            try:
                add(float(row['Long']), float(row['Lat']), 0, 'Boston 2016')
            except (ValueError, TypeError):
                pass
    cam = shapefile.Reader(o.cambridge_shp)
    to_gps = Transformer.from_crs(2249, 4326, always_xy=True)
    for f in cam.iterShapeRecords():
        if not f.shape.points:
            continue
        lon, lat = to_gps.transform(*f.shape.points[0])
        desc = str(getattr(f.record, 'Descriptio', '')).lower()
        fixture = 2 if any(term in desc for term in ('globe', 'teardrop', 'acorn', 'bishops', 'decorative', 'post top')) else 1
        add(lon, lat, fixture, 'Cambridge 2025')
    export = {}
    for k, a in sorted(points.items()):
        export[k] = base64.b64encode(b''.join(struct.pack('<HHB', *entry) for entry in sorted(a))).decode('ascii')
    header = '// Packed public-domain City of Boston and Cambridge GIS streetlights; see docs/city.md.\n'
    js = header+'export const streetLightIndex='+json.dumps(export,indent=1,separators=(',',':'))+';\n'
    Path(o.output).write_text(js)
    print(dict(counts), 'tiles', len(points), 'bytes', len(js))

if __name__ == '__main__':
    main()
