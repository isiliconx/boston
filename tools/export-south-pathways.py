"""Reduce an already obtained official MBTA GTFS archive to South Station circulation."""
import argparse
import csv
import hashlib
import io
import json
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

def reduce_south(zip_path):
    station = "place-sstat"
    with ZipFile(zip_path) as z:
        def rows(name):
            with io.TextIOWrapper(z.open(name + ".txt"), encoding="utf-8-sig") as f:
                return list(csv.DictReader(f))
        locations = {
            r["stop_id"]: r for r in rows("stops")
            if r["parent_station"] == station or r["stop_id"] == station
        }
        def number(value, cls=float):
            return cls(value) if value else None
        paths = sorted([
            [
                r["pathway_id"], r["from_stop_id"], r["to_stop_id"],
                int(r["pathway_mode"]), r["is_bidirectional"] == "1",
                number(r["length"]), number(r["stair_count"], int), r["facility_id"] or None,
            ]
            for r in rows("pathways") if r["from_stop_id"] in locations and r["to_stop_id"] in locations
        ])
        levels = {r["level_id"]: [float(r["level_index"]), r["level_name"], number(r["level_elevation"])]
                  for r in rows("levels") if r["level_id"] in {v["level_id"] for v in locations.values()}}
        assert len(paths) == len({e[0] for e in paths})
        assert any(e[0] == "sstat-018" and e[6] == -26 for e in paths)
        assert {"door-sstat-main","70079","70080","74611"} <= locations.keys()
        nodes = {k: [number(v["stop_lon"]),number(v["stop_lat"]),v["level_id"] or None,
                     int(v["location_type"] or "0"), v["stop_desc"] or v["stop_name"]]
                 for k,v in sorted(locations.items())}
        meta = rows("feed_info")[0]
    with open(zip_path, "rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    return {"source":"https://cdn.mbta.com/MBTA_GTFS.zip","station":station,"feed":meta["feed_version"],
            "range":[meta["feed_start_date"],meta["feed_end_date"]],"zipSHA256":digest,
            "nodeColumns":["longitude","latitude","levelId","locationType","description"],
            "edgeColumns":["pathwayId","from","to","mode","bidirectional","walkMetres","risers","facility"],
            "levelColumns":["order","name","elevationMetres"],
            "counts":{"nodes":len(nodes),"edges":len(paths),"modes":dict(Counter(e[3] for e in paths))},
            "nodes":nodes,"edges":paths,"levels":levels}

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("gtfs",type=Path)
    p.add_argument("output",type=Path)
    a=p.parse_args()
    data=reduce_south(a.gtfs)
    a.output.write_text(json.dumps(data, ensure_ascii=False, separators=(",",":"))+"\n",encoding="utf-8")
    print(data["feed"],data["zipSHA256"],data["counts"])
