#!/usr/bin/env python3
"""Reproject and pack Massachusetts' spring 2025 orthophoto tiles into the rail scene grid."""
import concurrent.futures as futures
import math, io, os, json, struct, sys, subprocess
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter

root=Path(__file__).resolve().parents[3]
size=384
pad=8
cache=Path(os.environ.get('HEADWAY_ORTHO_CACHE','/tmp/headway-ortho-2025'))
cache.mkdir(parents=True,exist_ok=True)
source='https://tiles.arcgis.com/tiles/hGdibHYSPO59RG1h/arcgis/rest/services/Massachusetts_Aerial_Imagery_2025/MapServer/tile'
out=root/'assets/city/ground.pack'
output=os.environ.get('HEADWAY_ORTHO_OUT',str(out))

def rail():
    n=json.loads((root/'data/network.json').read_text())
    points=set()
    for p in n['paths']:
        coords=[((a+71.06)*82200,(42.356-b)*111100) for a,b in p['points']]
        sections=p['sections']
        d=0
        for (x,z),(u,v) in zip(coords,coords[1:]):
            length=math.hypot(u-x,v-z)
            for i in range(0,max(1,math.ceil(length/75))):
                f=i/max(1,math.ceil(length/75))
                distance=d+f*length
                for s in sections:
                    if s['start']-55<=distance<=s['end']+55 and (s['type']!='tunnel' or 0<s['start'] and distance<s['start']+90 or s['end']<p['length']-1 and distance>s['end']-90):
                        points.add((round((x+(u-x)*f)/32)*32,round((z+(v-z)*f)/32)*32))
                        break
            d+=length
    return sorted(points)

def xyz(x,z,zoom):
    lon=x/82200-71.06
    lat=math.radians(42.356-z/111100)
    n=256*(2**zoom)
    return ((lon+180)/360*n,(1-math.asinh(math.tan(lat))/math.pi)/2*n)

def classify(x,z):
    if -3450<x<-580 and -1200<z<1180 or -5030<x<-1960 and 1350<z<2950:
        return 18,672
    if -1920<x<760 and -1550<z<1570 or -875<x<1190 and 1300<z<3100:
        return 16,256
    d=math.sqrt(min((x-u)**2+(z-v)**2 for u,v in railways))
    if d<590:return 16,224
    if d<940:return 15,128
    return None

def jobs():
    city=json.loads((root/'data/city-world.json').read_text())
    jobs=[]
    for tile,t in city['tiles'].items():
        if t.get('l')==[] or not (t.get('b') or t.get('r') or t.get('p')):continue
        ix,iz=map(int,tile.split(','))
        q=classify((ix+.5)*size,(iz+.5)*size)
        if not q:continue
        zm,res=q
        a,b=xyz(ix*size-pad,iz*size-pad,zm)
        c,d=xyz((ix+1)*size+pad,(iz+1)*size+pad,zm)
        needed=[(zm,x,y) for y in range(int(b)//256,int(d)//256+1) for x in range(int(a)//256,int(c)//256+1)]
        jobs.append((ix,iz,zm,res,(a,b,c,d),needed))
    if '--preview' in sys.argv:
        jobs=[j for j in jobs if -9<=j[0]<=-3 and -3<=j[1]<=7]
    return sorted(jobs)

def pull(p):
    z,x,y=p
    f=cache/f'{z}_{x}_{y}.jpg'
    if f.is_file() and f.stat().st_size>150:
        return p,f
    tmp=f.with_suffix(f'.{os.getpid()}.temp')
    for retry in range(3):
        answer=subprocess.run(['curl','-fLsS','--connect-timeout','12','--max-time','35',f'{source}/{z}/{y}/{x}','-o',str(tmp)],capture_output=True)
        if answer.returncode==0:
            try:
                with Image.open(tmp) as im:im.verify()
                tmp.replace(f)
                return p,f
            except Exception:pass
    return p,None

def tile(job,tiles):
    ix,iz,z,n,(a,b,c,d),keys=job
    if any(tiles[k] is None for k in keys):return None
    minX,minY=int(a)//256,int(b)//256
    nx,ny=int(c)//256-minX+1,int(d)//256-minY+1
    merged=Image.new('RGB',(nx*256,ny*256))
    for key in keys:
        with Image.open(tiles[key]) as im:
            merged.paste(im.convert('RGB'),((key[1]-minX)*256,(key[2]-minY)*256))
    bounds=(a-256*minX,b-256*minY,c-256*minX,d-256*minY)
    image=merged.transform((n,n),Image.Transform.EXTENT,bounds,Image.Resampling.BICUBIC)
    # Survey color rather than a directional image: moderate lifted shadow contrast.
    image=ImageEnhance.Contrast(image).enhance(.86)
    image=ImageEnhance.Color(image).enhance(.85)
    encoded=io.BytesIO()
    image.save(encoded,'WEBP',quality=74 if n>=512 else 67,method=5)
    return ix,iz,encoded.getvalue()

if __name__=='__main__':
    railways=rail()
    todo=jobs()
    need=sorted({key for j in todo for key in j[-1]},reverse=True)
    cached='--cached' in sys.argv
    print(f'{len(todo)} scene tiles; {len(need)} distinct source tiles',flush=True)
    paths={}
    def cached_tile(p):
        f=cache/('_'.join(map(str,p))+'.jpg')
        return (p,f if f.is_file() else None)
    with futures.ThreadPoolExecutor(max_workers=16) as pool:
        fs={pool.submit(cached_tile if cached else pull,p) for p in need}
        for i,done in enumerate(futures.as_completed(fs)):
            k,p=done.result()
            paths[k]=p
            if (i+1)%50==0 or i+1==len(need):print(f'{i+1}/{len(need)} downloaded; missing {sum(p is None for p in paths.values())}',flush=True)
    with futures.ThreadPoolExecutor(max_workers=8) as pool:
        records=[q for q in pool.map(lambda j:tile(j,paths),todo) if q is not None]
    if not cached and len(records)<len(todo)*.92:
        raise SystemExit(f'Over 8% of included scene tiles unavailable: {len(records)}/{len(todo)}')
    destination=Path(output);destination.parent.mkdir(parents=True,exist_ok=True)
    tmp=destination.with_suffix('.temp')
    with tmp.open('wb') as f:
        f.write(b'HWO1'+struct.pack('<HHI',size,pad,len(records)))
        for ix,iz,data in records:f.write(struct.pack('<hhI',ix,iz,len(data))+data)
        canopy=Path(os.environ.get('HEADWAY_CANOPY_OUT','/tmp/headway-canopy.section'))
        if canopy.is_file():f.write(canopy.read_bytes())
    tmp.replace(destination)
    print(f'{len(records)} tiles, {destination.stat().st_size:,} bytes → {destination}',flush=True)
