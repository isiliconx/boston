#!/usr/bin/env python3
"""Register two one-way passenger loops omitted by simplified trip shapes.

Run after register-haymarket.py. The platform references, stop IDs, times
and pattern IDs stay intact. Only the end of the alignment is replaced;
the non-revenue extension beyond each trip is stored separately. Rail
geometry © OpenStreetMap contributors, ODbL. See docs/transit-data.md.
"""
import argparse
import importlib.util
import json
import math
from pathlib import Path
from xml.etree import ElementTree

spec = importlib.util.spec_from_file_location("transit_build", Path(__file__).with_name("transit-build.py"))
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

# filename, connected ways in running order, OSM marker, signed correction
# to approximate the platform's longitudinal centre, old-shape rejoin, and
# the two ends of the closed (off-street / elevated) part of the track.
TURNS = {
    "70261": ("asmnl", [534669377, 831544812, 534666390, 506118246, 506118247, 100393449],
              4958969170, 1.0, 287, (-64, 166)),
    "70260": ("hsmnl", [218004436, 375343465, 831542199, 9267575],
              6040738981, -16.5, 152, (-82, 78)),
}


def read(folder, key):
    name, ways, marker, correction, _, _ = TURNS[key]
    xml = ElementTree.parse(folder / (name + ".osm"))
    edges = {int(e.get("id")): e for e in xml.iter("way")}
    nodes = {int(n.get("id")): [float(n.get("lon")), float(n.get("lat"))] for n in xml.iter("node")}
    chain = []
    for way in ways:
        ids = [int(n.get("ref")) for n in edges[way].iter("nd")]
        tags = {t.get("k"): t.get("v") for t in edges[way].iter("tag")}
        assert tags["railway"] == "light_rail" and tags.get("service") != "siding"
        assert not chain or chain[-1] == ids[0], ("disjoint loop", way)
        chain.extend(ids[1:] if chain else ids)
    points = [nodes[n] for n in chain]
    segments, _ = b.geom(points)
    center = segments[chain.index(marker)][5] + correction
    return points, segments, center


def coord(points, segments, d):
    for i, seg in enumerate(segments):
        at, length = seg[-2:]
        if at + length >= d:
            return [round(a + (q-a) * (d-at) / length, 9)
                    for a, q in zip(points[i], points[i+1])]
    raise ValueError("OSM alignment ends too early")


def section(points, segments, a, z):
    p = [coord(points, segments, a)]
    p += [points[i] for i, s in enumerate(segments) if a+.12 < s[5] < z-.12]
    return p + [coord(points, segments, z)]


def register(p, lane, key, survey):
    if p.get("turnback"):
        assert p["turnback"]["stopId"] == key
        return
    _, ways, marker, _, old_join, (entry, exit_) = TURNS[key]
    points, segments, center = survey
    first = p["stops"][0]["id"] == key
    sign = 1 if first else -1
    s = p["stops"][0 if first else -1]
    old = p["points"][::sign]
    old_segs, prev_length = b.geom(old)
    j = next(i for i, g in enumerate(old_segs) if g[5] >= old_join)
    old_d = old_segs[j][5]
    # Only match against the correct arm of the loop. On the PCC viaduct
    # the published line is closer to the *opposing* arm in both directions.
    subset = [g for g in segments if g[5]+g[6] > center+70] if first else [
        g for g in segments if g[5] < center-70]
    err, join, _ = b.snap(subset, old[j])
    assert err < 8**2 and abs(join-center) > 120, (p["id"], err, join-center)
    # A short tangent connector avoids doubling back at a lateral offset.
    if first:
        new = section(points, segments, center, join-20)
        extra = section(points, segments, center-267, center)[:-1]
    else:
        new = section(points, segments, join+20, center)[::-1]
        extra = section(points, segments, center, center+259)[1:]
    updated = (new + old[j:])[::sign]
    _, length = b.geom(updated)
    delta = round(length-prev_length, 3)
    length = round(length, 3)
    cutoff = old_d+delta
    record = {"stopId": key, "departure": first, "ways": ways, "marker": marker,
              "priorLength": p["length"], "priorD": s["d"], "priorJoin": round(old_d, 3),
              "priorTerminalPoints": old[:j], "replacedPointCount": len(new),
              "extension": extra}
    p.update(turnback=record, points=updated, length=length)
    for stop in p["stops"]:
        if stop is s:
            stop["d"] = 0 if first else length
        elif first:
            stop["d"] = round(stop["d"]+delta, 3)
    assert all(i["d"] < k["d"] for i, k in zip(p["stops"], p["stops"][1:]))
    if first:
        for sc in p["sections"]:
            for field in ["start", "end"]:
                sc[field] = round(sc[field]+delta, 3)
        p["sections"][0]["start"] = exit_
    else:
        p["sections"][-1]["end"] = round(length+entry, 3)
    p["sections"].insert(0 if first else len(p["sections"]), {
        "start": 0 if first else round(length+entry, 3), "end": exit_ if first else length,
        "type": "viaduct" if key == "70261" else "surface", "grade": 2 if key == "70261" else 1,
        "single": True
    })
    p["sections"][-1]["end"] = length
    # The OSM samples are already the running rail, so reapplying old
    # lateral offsets would shift the loops onto an adjacent track. Retain
    # the original corrections elsewhere without moving any interior stop.
    step = lane["step"]
    count = math.ceil(length/step)+1
    rows = {k: [] for k in ["offsets", "spacing", "mask", "power"]}
    for j in range(count):
        d = min(length, j*step)
        old_at = max(0, min(prev_length, d-delta if first else d))
        i = min(len(lane["offsets"])-2, int(old_at/step))
        t = (old_at-i*step)/min(step, prev_length-i*step)
        below = d if first else length-d
        blend = min(1, max(0, (below-cutoff+32)/32))
        for field, base in [("offsets", 0), ("spacing", 4.35)]:
            x, y = lane[field][i:i+2]
            rows[field].append(round(base + (x+(y-x)*t-base)*blend, 2))
        for field, base in [("mask", "1"), ("power", "O")]:
            rows[field].append(base if blend < .5 else lane[field][i+int(t>.5)])
    for field in ("mask", "power"):
        rows[field] = "".join(rows[field])
    lane.update(rows, coverage=round(rows["mask"].count("1")/count, 4))
    print(p["id"], "departure" if first else "arrival", "shape Δ", delta,
          "m; stop-to-stop Δ", round(delta + (record["priorD"] if first else record["priorLength"]-record["priorD"]), 3))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("network", type=Path)
    ap.add_argument("rail", type=Path)
    ap.add_argument("folder", type=Path)
    args = ap.parse_args()
    net = json.loads(args.network.read_bytes())
    rail = json.loads(args.rail.read_bytes())
    for key in TURNS:
        survey = read(args.folder, key)
        paths = [p for p in net["paths"] if key in (p["stops"][0]["id"], p["stops"][-1]["id"])]
        assert len(paths) == (2 if key == "70261" else 5)
        for p in paths:
            register(p, rail["profiles"][p["id"]], key, survey)
    b.write(args.network, net)
    b.write(args.rail, rail)


if __name__ == "__main__":
    main()
