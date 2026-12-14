#!/usr/bin/env python3
"""Extract short, connected approach tracks for simulated terminal movements.

Usage: python3 tools/terminal-leads.py /tmp/leads
Pass a directory of OSM XML extracts named alfcl.osm, brntn.osm, etc.
Only nodes on the listed rail ways become part of the game. Signed way IDs
below describe the path walking away from the passenger platform.
© OpenStreetMap contributors, ODbL 1.0. See docs/transit-data.md.

OSM XML windows (longitude west, latitude south, longitude east, latitude north):
  alfcl.osm: -71.1465,42.3943,-71.1387,42.3978
  brntn.osm: -71.0033,42.2045,-70.9983,42.2099
  asmnl.osm: -71.0655,42.2808,-71.0598,42.2858
  forhl.osm: -71.1179,42.2973,-71.1119,42.3021
  wondl.osm: -70.9935,42.4125,-70.9883,42.4174
  ogmnl.osm: -71.0724,42.4358,-71.0686,42.4401
  lake.osm: -71.1692,42.3387,-71.1649,42.3412
  clmnl.osm: -71.1517,42.3346,-71.1469,42.3383
  river.osm: -71.2564,42.3351,-71.2491,42.3391
  matt.osm: -71.0947,42.2660,-71.0894,42.2692
  hsmnl.osm: -71.1125,42.3269,-71.1085,42.3295
  bomnl.osm: -71.0646,42.3599,-71.0604,42.3628
  mdftf.osm: -71.1203,42.4058,-71.1145,42.4105
"""
import argparse
import json
from pathlib import Path
from xml.etree import ElementTree

LEADS = {
    "70061": ("alfcl", [-1562654206, -550840118]),
    "70105": ("brntn", [-9267593, -550840113, -832076356, -187924483]),
    "70094": ("asmnl", [-506111512, -506111509]),
    "70001": ("forhl", [-1205210363, -832333334]),
    "70059": ("wondl", [-981317329, -832349227, -832349231, -832349230, -240616824]),
    "70038": ("bomnl", [-306279285]),
    "70036": ("ogmnl", [-832328931, -1205210361, -80675805]),
    "70512": ("mdftf", [-688009193, -1121973449]),
    "70106": ("lake", [-479462559]),
    "70238": ("clmnl", [534629565, 300088865]),
    "70160": ("river", [-856821203, -487803763, 99808889]),
    "70276": ("matt", [-1251522977, -108849176]),
}


def extract(source, ordered):
    root = ElementTree.parse(source)
    by_id = {int(e.attrib["id"]): e for e in root.iter("way")}
    chain = []
    for i in ordered:
        way = by_id[abs(i)]
        tags = {t.attrib["k"]: t.attrib["v"] for t in way.iter("tag")}
        assert tags.get("railway") in ("subway", "light_rail"), i
        nodes = [e.attrib["ref"] for e in way.iter("nd")]
        if i < 0:
            nodes.reverse()
        if i == 534629565:
            # Only the last straight at Cleveland Circle feeds this lead.
            nodes = nodes[nodes.index("5184489136"):]
        if chain:
            # At Riverside the yard connection is a node part-way
            # through a longer rail way, rather than a way boundary.
            if i == 99808889:
                assert chain[-1] == '4802136584'
                nodes = nodes[nodes.index(chain[-1]):]
            assert chain[-1] == nodes[0], (source, i, "rail ways not connected")
            nodes = nodes[1:]
        chain.extend(nodes)
    xy = {e.attrib["id"]: [round((float(e.attrib["lon"])+71.06)*82200, 3),
                            round((42.356-float(e.attrib["lat"]))*111100, 3)]
          for e in root.iter("node") if e.attrib["id"] in chain}
    return {"ways": list(map(abs, ordered)), "points": [xy[k] for k in chain]}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path)
    p.add_argument("--out", type=Path, default=Path("data/terminal-leads.json"))
    args = p.parse_args()
    result = {"source": "© OpenStreetMap contributors, ODbL 1.0, 2026-12-13",
              "url": "https://www.openstreetmap.org/copyright", "tracks": {}}
    for stop, (place, ways) in LEADS.items():
        result["tracks"][stop] = extract(args.folder / (place+".osm"), ways)
    args.out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":"))+"\n")


if __name__ == "__main__":
    main()
