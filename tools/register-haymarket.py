#!/usr/bin/env python3
"""Reconcile the Haymarket Green platforms without changing any trip or shape.
Run after transit-platforms.py and transit-align.py on the bundled Dec 2026 snapshot.
OSM way 461763675 v8 and ways 1451890217–220, © OpenStreetMap contributors,
ODbL 1.0: https://www.openstreetmap.org/copyright . See docs/transit-data.md.
"""
import argparse
import importlib.util
import json
from pathlib import Path

spec = importlib.util.spec_from_file_location("transit_build", Path(__file__).with_name("transit-build.py"))
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

# Mean of the four drawn deck corners, not the stop nodes at opposite ends.
# The train's centre is the renderer's station origin, not the leading cab.
CENTER = (-71.058036125, 42.362070702)
ISLAND = 461763675


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("network", type=Path)
    ap.add_argument("rail", type=Path)
    args = ap.parse_args()
    network = json.loads(args.network.read_bytes())
    rail = json.loads(args.rail.read_bytes())
    rows = []
    for p in network["paths"]:
        for s in p["stops"]:
            if s["id"] not in ("70203", "70204"):
                continue
            assert p["route"].startswith("Green-") and s["platformOsmId"] == ISLAND
            assert s["id"] == ["70204", "70203"][p["direction"]]
            original = s.setdefault("gtfsProjectionD", s["d"])
            segs, _ = b.geom(p["points"])
            error, d, _ = b.snap(segs, CENTER)
            assert error < 4**2 and 95 < (d-original)*(1-2*p["direction"]) < 125
            s["d"] = round(d, 3)
            rows.append((p, s, rail["profiles"][p["id"]]))

    # Independently fitting an offset in the curved approaches can put the
    # southbound train on the northbound way. D already follows the correct
    # edge (1451890218→219); use those samples for the shared trunk only.
    # Keep the reciprocal running rail (1451890220→217) separate.
    _, source_stop, source = next(row for row in rows if row[0]["id"] == "Green-D-855-0")
    assert source["step"] == 8
    for p, s, target in rows:
        if p["direction"] != 0 or p["id"] in ("Green-D-855-0", "Green-D-845-0", "Green-E-885-0"):
            continue
        for i in range(len(target["offsets"])):
            origin = i*target["step"]-s["gtfsProjectionD"]
            if not -145 <= origin <= 272:
                continue
            k = (origin+source_stop["gtfsProjectionD"])/source["step"]
            j, u = int(k), k-int(k)
            for key in ("offsets", "spacing"):
                lo, hi = source[key][j:j+2]
                target[key][i] = round(lo+(hi-lo)*u, 2)
    assert len(rows) == 13
    b.write(args.network, network)
    b.write(args.rail, rail)
    print("Registered", len(rows), "Green Line stops. GTFS shapes, stop IDs, trip times and observations unchanged.")


if __name__ == "__main__":
    main()
