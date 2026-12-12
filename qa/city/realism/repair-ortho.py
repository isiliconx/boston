#!/usr/bin/env python3
"""Fill uncovered rail-side imagery from the original MassGIS 2025 source.

Existing WebPs and the tree segment are kept byte-for-byte, except for the
explicitly upgraded Assembly tiles. Network is only used in this offline tool.
"""
import argparse
import concurrent.futures as cf
import importlib.util
import json
from pathlib import Path
import struct

spec=importlib.util.spec_from_file_location('pack',Path(__file__).with_name('pack-ground.py'))
g=importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)

def read(path):
    a=Path(path).read_bytes()
    if a[:4]!=b'HWO1' or struct.unpack_from('<HH',a,4)!=(g.size,g.pad):
        raise ValueError('Wrong pack format')
    count,=struct.unpack_from('<I',a,8)
    at=12
    tiles={}
    for i in range(count):
        x,z,n=struct.unpack_from('<hhI',a,at)
        tiles[x,z]=a[at+8:at+8+n]
        at+=8+n
    return tiles,a[at:]

def make_job(ix,iz,zoom,resolution):
    a,b=g.xyz(ix*g.size-g.pad,iz*g.size-g.pad,zoom)
    c,d=g.xyz((ix+1)*g.size+g.pad,(iz+1)*g.size+g.pad,zoom)
    keys=[(zoom,x,y) for y in range(int(b)//256,int(d)//256+1) for x in range(int(a)//256,int(c)//256+1)]
    return ix,iz,zoom,resolution,(a,b,c,d),keys

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('pack')
    ap.add_argument('station_audit')
    ap.add_argument('output')
    ap.add_argument('--full-corridor',action='store_true')
    ap.add_argument('--jobs',type=int,default=12)
    o=ap.parse_args()
    existing,canopy=read(o.pack)
    raw=json.loads(Path(o.station_audit).read_text())
    world=json.loads((g.root/'data/city-world.json').read_text())
    needed={tuple(map(int,k.split(','))) for s in raw['sites'] for k in s['localMissing']}
    known={tuple(map(int,k.split(','))) for k in world['tiles']}
    # Cover Assembly Row, the Mystic bank and the approach in both directions.
    # The high resolution matters at a walker's eye height.
    assembly={(x,z) for x in range(-6,-2) for z in range(-13,-9)}
    jobs={}
    if o.full_corridor:
        g.railways=g.rail()
        jobs.update({j[:2]:j for j in g.jobs() if j[:2] not in existing})
    else:
        jobs.update({xz:make_job(*xz,16,256) for xz in needed if xz in known})
        for xz in assembly.intersection(known):
            jobs[xz]=make_job(*xz,17,432)
    # More finely preserve history at the two nearby Boston focal stops.
    for xz in {(-10,5),(-10,6)}.intersection(jobs):
        jobs[xz]=make_job(*xz,18,672)
    count0=len(existing)
    changed=0
    for num in range(3):
        if not jobs:break
        keys=sorted({k for j in jobs.values() for k in j[-1]})
        print('pass',num+1,'destinations',len(jobs),'source tiles',len(keys),flush=True)
        with cf.ThreadPoolExecutor(max_workers=o.jobs) as p:
            paths=dict(p.map(g.pull,keys))
        next_jobs={}
        for xz,j in jobs.items():
            packed=g.tile(j,paths)
            if packed:
                existing[xz]=packed[2]
                changed+=1
            elif j[2]>15:
                next_jobs[xz]=make_job(*xz,j[2]-1,min(296 if j[2]>=18 else 228,j[3]))
            else:
                next_jobs[xz]=j
        jobs=next_jobs
    missing_cores=[list(k) for k in sorted(needed.difference(existing))]
    print('Still unavailable:',list(jobs),flush=True)
    if missing_cores:
        raise SystemExit('Unable to fill audited station tiles: '+str(missing_cores))
    result=bytearray(b'HWO1'+struct.pack('<HHI',g.size,g.pad,len(existing)))
    for (x,z),a in sorted(existing.items()):result+=struct.pack('<hhI',x,z,len(a))+a
    result+=canopy
    if len(result)>17_000_000:raise SystemExit('Aerial pack exceeds 17 MB')
    out=Path(o.output)
    tmp=out.with_suffix('.new')
    tmp.write_bytes(result)
    tmp.replace(out)
    print(count0,'→',len(existing),'records;',changed,'written;',len(result),'bytes; untouched canopy bytes:',len(canopy),flush=True)

if __name__=='__main__':
    main()
