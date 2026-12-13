#!/usr/bin/env python3
"""Improve only visible low-resolution scenic tour tiles using MassGIS 2025."""
import argparse, concurrent.futures, importlib.util, struct
from pathlib import Path

spec=importlib.util.spec_from_file_location('repair',Path(__file__).with_name('repair-ortho.py'))
repair=importlib.util.module_from_spec(spec);spec.loader.exec_module(repair)
g=repair.g
scenes=[
 ('Milton / Lower Mills',[-3,-2,-1],[23,24,25],18,672),
 ('Boston University / Commonwealth Ave',[-12,-11,-10],[0,1,2],18,672),
 ('Cedar Grove / first cab view',[-2,-1],[21,22],17,432),
 ('Brookline Hills / green median hillside',[-16,-15],[6,7],17,432),
]
def main():
 ap=argparse.ArgumentParser();ap.add_argument('old');ap.add_argument('out');ap.add_argument('--jobs',type=int,default=16)
 args=ap.parse_args();old=Path(args.old);tiles,canopy=repair.read(old)
 todo={};labels={}
 for name,xs,zs,zoom,px in scenes:
  for x in xs:
   for z in zs:
    if (x,z) in tiles:
     todo[x,z]=repair.make_job(x,z,zoom,px);labels[x,z]=name
 keys=sorted({key for job in todo.values() for key in job[-1]})
 print(len(todo),'target tiles from',len(keys),'MassGIS source files',flush=True)
 with concurrent.futures.ThreadPoolExecutor(args.jobs) as jobs:
  paths=dict(jobs.map(g.pull,keys))
 changed={};miss=[]
 for pair,job in todo.items():
  result=g.tile(job,paths)
  if not result:
   if labels[pair].startswith(('Milton','Boston University')):raise SystemExit('Missing priority source coverage: '+str(pair))
   miss.append(pair);continue
  delta=len(result[2])-len(tiles[pair])
  tiles[pair]=result[2];changed[pair]=delta
  print(labels[pair],pair,job[3],round(delta/1024,2),'KiB difference',flush=True)
 result=bytearray(b'HWO1'+struct.pack('<HHI',g.size,g.pad,len(tiles)))
 for (x,z),data in sorted(tiles.items()):result+=struct.pack('<hhI',x,z,len(data))+data
 result+=canopy;delta=len(result)-old.stat().st_size
 if delta>2_000_000:raise SystemExit('Additional bytes above target: '+str(delta))
 dest=Path(args.out);tmp=dest.with_suffix('.new');tmp.write_bytes(result);tmp.replace(dest)
 print('Changed',len(changed),'bytes',len(result),'delta',delta,'untouched canopy',len(canopy),'miss',miss,flush=True)

if __name__=='__main__':main()
