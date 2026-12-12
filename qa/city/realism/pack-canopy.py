#!/usr/bin/env python3
"""Download and compact Boston and Cambridge municipal lidar tree centroids."""
import concurrent.futures as futures, json, math, os, gzip, struct, subprocess, sys, urllib.parse
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
C=Path(os.getenv('HEADWAY_CANOPY_CACHE','/tmp/headway-city-survey'))
C.mkdir(parents=True,exist_ok=True)
BOSTON='https://gisportal.boston.gov/arcgis/rest/services/BPRD/Tree_Canopy_Data_2024/MapServer/12/query'
CAMBRIDGE='https://gis.cambridgema.gov/download/shp/ENVIRONMENTAL_TreeCanopy2024.shp.zip'
SIZE=384
BANKS=[(-3350,-1200,320,1200),(-5500,1200,-1400,3950),(-2700,-4190,480,-1200),(-1600,3950,2550,13300),(-730,1260,2430,3950)]
def world(lon,lat):return ((lon+71.06)*82200,(42.356-lat)*111100)
def geo(x,z):return (round(x/82200-71.06,7),round(42.356-z/111100,7))
def bore():
 src=C/'cambridge-trees.geojson'
 if not src.exists():
  archive=C/'cambridge-trees.zip'
  if not archive.exists():
   subprocess.run(['curl','-fLsS','--connect-timeout','20','--max-time','180',CAMBRIDGE,'-o',str(archive)],check=True)
  subprocess.run(['ogr2ogr','-f','GeoJSON','-t_srs','EPSG:4326',str(src),'/vsizip/'+str(archive),'-dialect','SQLite','-sql','SELECT RADIUS,HEIGHT_FT,ST_Centroid(geometry) AS geometry FROM ENVIRONMENTAL_TreeCanopy2024 WHERE HEIGHT_FT > 8','-lco','COORDINATE_PRECISION=6'],check=True)
 return json.loads(src.read_text())['features']
def bos(x,z,dim):
 key=f'bos-{x}-{z}-{dim}'
 dest=C/(key+'.json')
 if dest.exists():return json.loads(dest.read_text())
 w,n=geo(x,z);e,s=geo(x+dim,z+dim)
 q=dict(f='geojson',where='1=1',outFields='height,radius',geometry=f'{w},{s},{e},{n}',inSR='4326',outSR='4326',geometryType='esriGeometryEnvelope',resultRecordCount=32000,resultType='standard')
 r=subprocess.run(['curl','-fLsS','--connect-timeout','20','--max-time','50','--retry','2',BOSTON+'?'+urllib.parse.urlencode(q)],capture_output=True)
 if r.returncode:raise RuntimeError((key,r.stderr.decode()))
 d=json.loads(r.stdout)
 if 'error' in d:raise RuntimeError((key,d['error']))
 if d.get('exceededTransferLimit') or d.get('properties',{}).get('exceededTransferLimit'):
  if dim<96:raise RuntimeError('Point cap at '+key)
  h=dim//2
  d={'features':sum((bos(x+i*h,z+j*h,h)['features'] for i in range(2) for j in range(2)),[])}
 dest.write_text(json.dumps(d,separators=(',',':')))
 return d
def nearby(x,z):
 # Site and route envelope; the map uses no tree layer.
 return any(a<=x<b and c<=z<d for a,c,b,d in BANKS)
if __name__=='__main__':
 cam=bore();print('Cambridge features',len(cam),flush=True)
 dimension=1536
 keys=sorted({(x,z) for a,c,b,d in BANKS for x in range(a//dimension*dimension,b//dimension*dimension+1,dimension) for z in range(c//dimension*dimension,d//dimension*dimension+1,dimension)})
 with futures.ThreadPoolExecutor(max_workers=8) as pool:
  bos_trees=sum((p['features'] for p in pool.map(lambda k:bos(*k,dimension),keys)),[])
 print('Boston features',len(bos_trees),flush=True)
 city=json.loads((ROOT/'data/city-world.json').read_text())['tiles']
 records={}
 seen=set()
 for group,name in [(bos_trees,'Boston'),(cam,'Cambridge')]:
  count=0
  for f in group:
   geom=f.get('geometry')
   if not geom:continue
   x,z=world(*geom['coordinates'][:2]); p={k.lower():v for k,v in f['properties'].items()}
   try: h=float(p.get('height') or p.get('height_ft'))*.304800609601
   except (ValueError,TypeError):continue
   if not 3.4<h<45 or name=='Boston' and not nearby(x,z):continue
   r=min(11.5,max(1.1,float(p.get('radius') or 2.4*h)*.304800609601))
   ix,iz=math.floor(x/SIZE),math.floor(z/SIZE)
   if f'{ix},{iz}' not in city:continue
   u,v=round((x-ix*SIZE)*4),round((z-iz*SIZE)*4)
   a,b,c,d=u,v,min(255,round(h*5)),min(255,round(r*8))
   key=ix,iz,a,b
   if key in seen:continue
   seen.add(key)
   records.setdefault((ix,iz),[]).append((a,b,c,d));count+=1
  print(name,count,flush=True)
 dst=Path(os.getenv('HEADWAY_CANOPY_OUT','/tmp/headway-canopy.section'))
 with dst.open('wb') as o:
  o.write(b'HWT1'+struct.pack('<H',len(records)))
  for (ix,iz),rows in sorted(records.items()):
   o.write(struct.pack('<hhH',ix,iz,len(rows)))
   for a,b,c,d in rows:o.write(struct.pack('<HHBB',a,b,c,d))
 print('Canopy record bytes',dst.stat().st_size,flush=True)
