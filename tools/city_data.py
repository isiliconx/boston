#!/usr/bin/env python3
"""Build local geographic tiles from Massachusetts and Boston mapping services."""
import concurrent.futures, csv, gzip, io, json, math, os, subprocess, sys, zipfile
from collections import defaultdict, Counter
from pathlib import Path
import shapefile
from pyproj import Transformer
from shapely import from_wkb, make_valid, unary_union, transform as transform_array
from shapely.geometry import Polygon, Point, LineString, box, shape
from shapely.prepared import prep

ROOT=Path(__file__).resolve().parent.parent
CACHE=Path(os.getenv('CITY_CACHE','/tmp/rail-city-cache'))
CACHE.mkdir(parents=True,exist_ok=True)
GTFS='https://cdn.mbta.com/MBTA_GTFS.zip'
SIZE=384
SCALE=5
REGION=(-22000,-12400,12500,17700)
PLACES=[
 ('Boston',-71.060,42.349), ('Cambridge',-71.110,42.374), ('Somerville',-71.108,42.398),
 ('Brookline',-71.127,42.331), ('Newton',-71.208,42.351), ('Quincy',-71.003,42.250),
 ('Medford',-71.104,42.420), ('Revere',-71.001,42.403), ('Chelsea',-71.033,42.392),
 ('Everett',-71.056,42.407), ('Braintree',-71.005,42.217), ('Dorchester',-71.066,42.295),
 ('Roxbury',-71.088,42.322), ('East Boston',-71.030,42.373), ('Charlestown',-71.064,42.380),
 ('Jamaica Plain',-71.113,42.305), ('Fenway',-71.103,42.344), ('Back Bay',-71.079,42.353),
 ('Beacon Hill',-71.0665,42.3594), ('North End',-71.054,42.366), ('South Boston',-71.040,42.337),
 ('Boston Harbor',-71.019,42.343), ('Charles River',-71.0862,42.3603), ('Neponset River',-71.055,42.279),
 ('Boston Common',-71.0657,42.3550), ('Harvard University',-71.1150,42.3760),
]
MASS_CREDIT='Bureau of Geographic Information (MassGIS), Commonwealth of Massachusetts, Executive Office of Technology and Security Services'
CREDITS=[
 [MASS_CREDIT,'https://www.mass.gov/info-details/learn-about-massgis-data'],
 ['MassGIS Building Structures','https://www.mass.gov/info-details/massgis-data-building-structures-2-d'],
 ['City of Boston Planning Department GIS Lab: Boston Buildings with Roof Breaks','https://data.boston.gov/dataset/boston-buildings-with-roof-breaks'],
 ['City of Cambridge GIS: BASEMAP_Buildings (PDDL v1.0)','https://www.cambridgema.gov/gis/gisdatadictionary/basemap/basemap_buildings'],
 ['MassGIS and MassDOT: Road inventory','https://www.mass.gov/info-details/massgis-data-massgis-massdot-roads'],
 ['MassGIS, MassDEP, and USGS: Hydrography','https://www.mass.gov/info-details/massgis-data-massdep-hydrography-125000'],
 ['MassGIS and Executive Office of Energy and Environmental Affairs: OpenSpace','https://www.mass.gov/info-details/massgis-data-protected-and-recreational-openspace'],
 ['MassGIS: LiDAR Terrain Data','https://www.mass.gov/info-details/massgis-data-lidar-terrain-data']
]

def world(lon,lat,z=None): return ((lon+71.06)*82200,(42.356-lat)*111100)
def geo(x,z): return (round(x/82200-71.06,6),round(42.356-z/111100,6))
def read_rail():
 p=archive('gtfs.zip',GTFS)
 groups=defaultdict(list)
 with zipfile.ZipFile(p) as f:
  refs={r['shape_id'] for r in csv.DictReader(io.TextIOWrapper(f.open('trips.txt'),'utf-8-sig')) if r['route_id'] in ('Red','Orange','Blue','Green-B','Green-C','Green-D','Green-E','Mattapan','Mattapan-Trolley','MattapanTrolley','Mattapan-1','Mattapan01','Mattapan-104','742')}
  for r in csv.DictReader(io.TextIOWrapper(f.open('shapes.txt'),'utf-8-sig')):
   if r['shape_id'] in refs: groups[r['shape_id']].append((int(r['shape_pt_sequence']),*world(float(r['shape_pt_lon']),float(r['shape_pt_lat']))))
 lines=unary_union([LineString([(x,z) for _,x,z in sorted(g)]).simplify(24) for g in groups.values() if len(g)>1])
 print('Rail GTFS geometry',len(groups),'paths. World envelope',lines.bounds,flush=True)
 return lines

def parts(g,wants):
 if g.geom_type==wants and not g.is_empty: yield g
 elif g.geom_type.startswith('Multi') or g.geom_type=='GeometryCollection':
  for p in g.geoms: yield from parts(p,wants)
def geo_shape(f):
 if '_projected' in f:return f['_projected']
 if not f.get('geometry'): return Polygon()
 g=transform_array(shape(f['geometry']),world,interleaved=False)
 return (g if g.is_valid else make_valid(g))
def key(f): return f.get('id',f['properties'].get('OBJECTID'))
def grid(minn,maxx,step): return range(math.floor(minn/step),math.ceil(maxx/step))
def flat(coordinates,fn,closed=False):
 pts=[fn(x,z) for x,z,*_ in (list(coordinates)[:-1] if closed else coordinates)]
 out=[]
 for xy in pts:
  if tuple(out[-2:]) != xy: out.extend(xy)
 if closed and len(out)>2 and out[:2]==out[-2:]: del out[-2:]
 return out
def rings(g,fn):
 out=[flat(r.coords,fn,True) for r in (g.exterior,*g.interiors)]
 return [out[0],*[r for r in out[1:] if len(r)>=6]] if len(out[0])>=6 else []
def write(path,d):
 p=ROOT/'data'/path
 t=p.with_suffix('.writing')
 with t.open('w') as f:json.dump(d,f,separators=(',',':'),ensure_ascii=False)
 t.replace(p)
def name_color_code(p,height,g):
 code=str(p.get('BRA_Land_Use') or p.get('PART_BRA_U') or '').strip().lower()
 west=g.centroid.x
 if height>=31: return 3 if height>49 or key({'properties':p})%4==0 else 2
 if 'industrial' in code or 'transport' in code:return 5
 if height<15 and (west < -3600 or g.centroid.y>4300): return 4 if p['OBJECTID']%6 else 0
 return 0 if height<23 else 2

S3='https://s3.us-east-1.amazonaws.com/download.massgis.digital.mass.gov/shapefiles/'
CAM_ZIP='https://gis.cambridgema.gov/download/shp/BASEMAP_Buildings.shp.zip'
CAM_ID=91000000
BOSTON_ZIP='https://data.boston.gov/dataset/08fd5249-2d75-42ef-ac23-951f3e0ec259/resource/57026638-b4e8-4dfa-8644-0e2cfe925a46/download/boston_buildings_with_roof_breaks_geojson.zip'
MA_TO_GEO=Transformer.from_crs(26986,4326,always_xy=True)
GEO_TO_MA=Transformer.from_crs(4326,26986,always_xy=True)
STATIC={
 'towns':('townssurvey.zip',S3+'state/townssurvey_shp.zip','TOWNSSURVEY_POLYM',['TOWN','TOWN_ID']),
 'roads':('roads-shp.zip',S3+'state/MassDOT_Roads_SHP.zip','EOTROADS_ARC',['CLASS','F_CLASS','STREETNAME','NUM_LANES','SURFACE_WD','RT_NUMBER','RDTYPE']),
 'parks':('openspace.zip',S3+'state/openspace.zip','OPENSPACE_POLY',['SITE_NAME','PRIM_PURP','PUB_ACCESS']),
 'water':('hydro25k.zip',S3+'state/hydro25k.zip','HYDRO25K_POLY',['NAME','MINOR_NUM','MINOR_TOT','POLY_CODE']),
}
def archive(name,url):
 p=CACHE/name
 if not zipfile.is_zipfile(p):
  tmp=p.with_suffix('.download')
  subprocess.run(['curl','-fLsS','--max-time','220','--retry','3',url,'-o',str(tmp)],check=True)
  if not zipfile.is_zipfile(tmp):raise RuntimeError(f'Invalid archive {name}')
  tmp.replace(p)
 return p

def ma_world(x,y):
 lon,lat=MA_TO_GEO.transform(x,y)
 return world(lon,lat)

def zipped_shapes(src,stem,fields):
 decoded=CACHE/(src.stem+'-geometry-v2.json.gz')
 if decoded.exists() and decoded.stat().st_mtime>=src.stat().st_mtime:
  with gzip.open(decoded,'rt') as f:
   return {int(q['OBJECTID']):{'_projected':from_wkb(wkb),'properties':q} for q,wkb in json.load(f)}

 folder=CACHE/(src.stem+'-shp')
 target=folder/stem
 if not all(target.with_suffix('.'+ext).exists() for ext in ('shp','shx','dbf')):
  folder.mkdir(exist_ok=True)
  with zipfile.ZipFile(src) as f:
   names={Path(n).name.lower():n for n in f.namelist()}
   for ext in ('shp','shx','dbf'):
    name=names.get(stem.lower()+'.'+ext)
    if name is None:
     variants=[n for n in names if n.startswith('structures') and n.endswith('.'+ext)]
     if len(variants)==1:name=names[variants[0]]
     else:raise RuntimeError(f'Missing {stem}.{ext} in {src.name}: {list(names)[:15]}')
    src_handle=f.open(name)
    with src_handle,open(target.with_suffix('.'+ext),'wb') as o:
     while b:=src_handle.read(1<<20):o.write(b)
 w,s=geo(REGION[0],REGION[3]);e,n=geo(REGION[2],REGION[1])
 bbox=GEO_TO_MA.transform_bounds(w,s,e,n,densify_pts=10)
 result={}
 with shapefile.Reader(str(target),encoding='utf-8',encodingErrors='replace') as r:
  for i,sr in enumerate(r.iterShapeRecords(bbox=bbox,fields=fields or ['STRUCT_ID'])):
   if sr.shape.shapeType not in (shapefile.POLYGON,shapefile.POLYLINE):continue
   h=shape(sr.shape.__geo_interface__)
   h=transform_array(h,ma_world,interleaved=False)
   if not h.is_valid:h=make_valid(h)
   q=sr.record.as_dict()
   q['OBJECTID']=int(sr.record.oid if sr.record.oid is not None else i)
   result[q['OBJECTID']]={'_projected':h,'properties':q}
 tmp=decoded.with_suffix('.writing')
 with gzip.open(tmp,'wt',compresslevel=3) as f:
  json.dump([(a['properties'],a['_projected'].wkb_hex) for a in result.values()],f,separators=(',',':'))
 tmp.replace(decoded)
 print(f'{src.name} {len(result)} clipped source records',flush=True)
 return result

def load_boston(search):
 f=archive('bos-bldgs.zip',BOSTON_ZIP)
 with zipfile.ZipFile(f) as z, z.open(z.namelist()[0]) as src:
  d=json.load(src)
 result={}
 x0,z0,x1,z1=search.bounds
 for q in d['features']:
  g=q['geometry']
  if g is None:continue
  oo=g['coordinates']
  if g['type'] not in ('Polygon','MultiPolygon') or not oo:continue
  v=(oo if g['type']=='Polygon' else oo[0])[0][0]
  x,z=world(v[0],v[1])
  if x0-400<x<x1+400 and z0-400<z<z1+400:result[q['properties']['OBJECTID']]=q
 print(f'City of Boston {len(result)} candidate roofbreak records',flush=True)
 return result

def add_cambridge(blocks,search,totals):
 f=archive('cambridge.zip',CAM_ZIP)
 cproj=Transformer.from_crs(2249,4326,always_xy=True)
 def xy(x,y):
  lon,lat=cproj.transform(x,y)
  return world(lon,lat)
 roi=prep(search)
 with shapefile.Reader(str(f)+'/BASEMAP_Buildings.shp',encoding='utf-8',encodingErrors='replace') as src:
  for i in range(len(src)):
   try:sr=src.shapeRecord(i)
   except ValueError as err:
    if str(err) != 'min() iterable argument is empty':raise
    continue
   q=sr.record
   if q['TYPE'] not in ('BLDG','OUTBLDG','MOBILE','BLDGUND'):continue
   if sr.shape.shapeType!=shapefile.POLYGONZ:continue
   geom=transform_array(shape(sr.shape.__geo_interface__),xy,interleaved=False)
   if not geom.is_valid:geom=make_valid(geom)
   uid=CAM_ID+int(q.oid)
   for p in parts(geom,'Polygon'):
    if p.area<14 or not roi.intersects(p):continue
    anchor=p.representative_point();x,z=anchor.x,anchor.y
    ix,iz=math.floor(x/SIZE),math.floor(z/SIZE)
    poly=p.simplify(.31,preserve_topology=True)
    pack=rings(poly,lambda x,z:(round((x-ix*SIZE)*SCALE),round((z-iz*SIZE)*SCALE)))
    if not pack:continue
    feet=.3048006096012192
    e=max(1.5,(q['ELEV_GL'] or 0)*feet)
    top=max(e,(q['TOP_GL'] or 0)*feet)
    base=float(q['BASE_ELEV'] or 0)
    roofz=sorted((z-base)*feet for z in sr.shape.z if z is not None and 2.2<(z-base)*feet<175)
    if len(roofz)>=4:
     eave=roofz[min(len(roofz)-1,int(len(roofz)*.83))]
     # Some campus complexes repeat one building's peak attribute for all
     # connected roof parcels; local photogrammetric vertices disambiguate.
     if e>eave+2.7 or eave>top+2.4:
      e=eave;top=max(e,roofz[-1])
    known=int(1.8<=top<=160 and (q['ELEV_GL'] or 0)>3)
    if not known:e=top=max(2.9,min(19,3.6+math.sqrt(p.area)*.13))
    # Measured form, but facade types are contextual synthesis, not material survey.
    lab=-3560<x<540 and -2790<z<100
    pick=(uid*47117%1193)/1193
    if lab and top>19:
     style=3 if pick<.57 else 2 if pick<.86 else 5
    elif top>42:style=3 if pick<.71 else 2
    elif top>19:style=2 if pick<.47 else 1 if pick<.82 else 3
    elif top-e>1.3 and not lab:style=4 if pick<.77 else 0
    elif top<5.4:style=5 if pick<.6 else 4
    else:style=0 if pick<.35 else 1 if pick<.66 else 2 if pick<.85 else 4
    # y envelope is terrain-adjusted at runtime. Chest-high foundation ruins are not buildings.
    rise=max(0,min(8,top-e))
    blocks[(ix,iz)].setdefault('b',[]).append([round(top*SCALE),style,known,uid,pack,round(rise*SCALE)])
    totals['cambridge']+=1;totals['height_measured']+=known;totals['cambridge_measured']+=known

def add_hydrology(features,search,blocks,totals):
 bounds=box(*REGION)
 prsearch=prep(search)
 def distribute(g,tag,pack,kind):
  for ix in grid(g.bounds[0],g.bounds[2],SIZE):
   for iz in grid(g.bounds[1],g.bounds[3],SIZE):
    sub=g.intersection(box(ix*SIZE,iz*SIZE,(ix+1)*SIZE,(iz+1)*SIZE))
    for piece in parts(sub,kind):
     packed=pack(piece,lambda x,z:(round((x-ix*SIZE)*SCALE),round((z-iz*SIZE)*SCALE)))
     if packed:blocks[(ix,iz)].setdefault(tag,[]).append(packed)
 water=[]
 watergeom=[]
 for f in sorted(features['water'].values(),key=key):
  p=f['properties']
  if int(p.get('POLY_CODE') or 0) not in (1,3,6,7,8,9):continue
  g=geo_shape(f).intersection(bounds)
  for q in parts(g,'Polygon'):
   if q.area>=60:watergeom.append(q)
 # Municipal shoreline is a second source for the harbor if Hydrography stops at the coast.
 land=unary_union([geo_shape(f).intersection(bounds) for f in features['towns'].values()])
 ocean=bounds.difference(land)
 watergeom.extend(p for p in parts(ocean,'Polygon') if p.area>1000)
 waterUnion=unary_union(watergeom).simplify(1.2)
 for q in parts(waterUnion,'Polygon'):
  if q.area>50:
   rr=rings(q.simplify(4),geo)
   if rr:water.append(rr)
   distribute(q,'w',rings,'Polygon')
   totals['water']+=1
 parks=[]
 parksUnion=unary_union([geo_shape(f).intersection(bounds) for f in features['parks'].values()]).difference(waterUnion).simplify(1.0)
 for q in parts(parksUnion,'Polygon'):
  if q.area<100:continue
  rr=rings(q.simplify(4),geo)
  if rr:parks.append(rr)
  if prsearch.intersects(q):distribute(q,'p',rings,'Polygon')
  totals['parks']+=1
 # Clip ground around water within each render tile. An omitted land entry means no water crosses that terrain tile.
 for (ix,iz),t in list(blocks.items()):
  if 'w' not in t: continue
  b=box(ix*SIZE,iz*SIZE,(ix+1)*SIZE,(iz+1)*SIZE)
  t['l']=[r for p in parts(b.difference(waterUnion),'Polygon') if p.area>1 and (r:=rings(p,lambda x,z:(round((x-ix*SIZE)*SCALE),round((z-iz*SIZE)*SCALE))))]
 return water,parks

def main():
 line=read_rail()
 search=line.buffer(1370).union(Point(-470,360).buffer(3720))
 features=defaultdict(dict)
 with concurrent.futures.ThreadPoolExecutor(5) as pool:
  def data(item):
   k,(name,url,layer,cols)=item
   return k,zipped_shapes(archive(name,url),layer,cols)
  results={pool.submit(data,item):item[0] for item in STATIC.items()}
  city=pool.submit(load_boston,search)
  for fut in concurrent.futures.as_completed(results):
   key0,fs=fut.result();features[key0]=fs
  b=features['towns']
  town_slices=sorted([f['properties']['TOWN_ID'] for f in b.values() if f['properties']['TOWN'] not in ('BOSTON','CAMBRIDGE') and f['_projected'].intersects(search)])
  def building_town(n):
   name=f'structures_poly_{n}.zip'
   return n,zipped_shapes(archive(name,S3+'structures/'+name),f'structures_poly_{n}',['STRUCT_ID','TOWN_ID'])
  with concurrent.futures.ThreadPoolExecutor(8) as p:
   for n,result in p.map(building_town,town_slices):
    for idx,f in result.items():
     uid=n*100000+idx
     f['properties']['OBJECTID']=uid;features['mass'][uid]=f
  features['boston']=city.result()
 prsearch=prep(search)
 sribbon=prep(line.buffer(960))
 totals=Counter()
 bounds=box(*REGION)
 b_town=None
 for f in features['towns'].values():
  if f['properties']['TOWN']=='BOSTON':
   b_town=prep(geo_shape(f))
   break
 blocks=defaultdict(lambda:{})
 def append(chunk,tag,data):blocks[chunk].setdefault(tag,[]).append(data)
 for name in ('boston','mass'):
  for f in sorted(features[name].values(),key=key):
   p=f['properties'];g=geo_shape(f)
   for part in parts(g,'Polygon'):
    if part.area<13 or not prsearch.intersects(part):continue
    cent=part.representative_point()
    if name=='mass' and b_town and b_town.contains(cent): continue
    if name=='mass' and not sribbon.intersects(part) and part.area<340:continue
    x,z=cent.x,cent.y
    chunk=(math.floor(x/SIZE),math.floor(z/SIZE))
    x0,z0=chunk[0]*SIZE,chunk[1]*SIZE
    relative=lambda x,z:(round((x-x0)*SCALE),round((z-z0)*SCALE))
    poly=part.simplify(.44,preserve_topology=True)
    h=p.get('BLDG_HGT_2010',0) or 0
    if h > 7 and h < 920:
     h=h*.3048
     known=1
    else:
     h=max(3.6,min(26,4.3+math.sqrt(part.area)*.16))+((key(f)%397)/396-.5)*3.9
     known=0
    rr=rings(poly,relative)
    if rr:
     append(chunk,'b',[round(h*SCALE),name_color_code(p,h,part),known,key(f),rr])
     totals[name]+=1; totals['height_measured']+=known

 def distribute(g,tag,pack,kind):
  for ix in grid(g.bounds[0],g.bounds[2],SIZE):
   for iz in grid(g.bounds[1],g.bounds[3],SIZE):
    sub=g.intersection(box(ix*SIZE,iz*SIZE,(ix+1)*SIZE,(iz+1)*SIZE))
    for piece in parts(sub,kind):
     packed=pack(piece,lambda x,z:(round((x-ix*SIZE)*SCALE),round((z-iz*SIZE)*SCALE)))
     if packed:append((ix,iz),tag,packed)

 add_cambridge(blocks,search,totals)
 print('Roofprints and heights normalized:',dict(totals),flush=True)
 maproads=[]
 # Functional classifications: 1–2 freeway/expressway, 3–5 principal/minor artery and major collector.
 wl=sorted(features['roads'].values(),key=key)
 for f in wl:
  p=f['properties']
  cl,fcl=p.get('CLASS'),p.get('F_CLASS')
  roadcls=0 if cl in (1,2) or fcl in (1,2) else 1 if cl in (3,4) or fcl in (3,4,5) else 2
  stated=p.get('SURFACE_WD') or 0
  lanes=p.get('NUM_LANES') or 0
  if stated>=12 and stated<=120: width=stated*.3048
  else: width=max(roadcls==2 and 5.7 or 7.2,min(22,lanes*3.15))
  if roadcls==0 and width<7.2: width=9
  g=geo_shape(f).intersection(bounds)
  for r in parts(g,'LineString'):
   if r.length>=5 and prsearch.intersects(r):
    name=(p.get('STREETNAME') or '').strip()
    rn=name.upper()
    lon,lat=geo(r.centroid.x,r.centroid.y)
    elevated=int(rn in ('CHARLES RIVER DAM ROAD','HARVARD BRIDGE','MASSACHUSETTS AVENUE BRIDGE'))
    rt=str(p.get('RT_NUMBER') or '').replace(' ','').upper()
    if rn=='LONGFELLOW BRIDGE' or 'ZAKIM' in rn or rt in ('I93','I-93','93') and -71.0654<lon<-71.0593 and 42.3661<lat<42.3707: elevated=2
    if 'TUNNEL' in rn or rt in ('I93','I-93','93') and -71.067<lon<-71.044 and 42.346<lat<42.366: elevated=3
    distribute(r.simplify(.65),'r',lambda q,fn:[roadcls,round(width*SCALE),elevated,flat(q.coords,fn)] if q.length>=1 else None,'LineString')
    totals['roads']+=1
   if roadcls<=1 or r.length>=35 and sribbon.intersects(r):
    pack=flat(r.simplify(3 if roadcls<2 else 4.5).coords,geo)
    if len(pack)>=4:maproads.append([roadcls,pack])
 print('Road centerlines normalized:',totals['roads'],flush=True)
 water,parks=add_hydrology(features,search,blocks,totals)
 for tile in blocks.values():
  for k,a in tile.items():
   if k=='r':a[:]=[r for r in a if len(r[3])>=4]
 write('city-map.json',{'roads':maproads,'water':water,'parks':parks,'places':PLACES,'credits':CREDITS})
 write('city-world.json',{'version':1,'tileSize':SIZE,'scale':SCALE,'bounds':REGION,
       'tiles':{f'{k[0]},{k[1]}':v for k,v in sorted(blocks.items())},
       'counts':dict(totals),'credits':CREDITS})
 print('Derived geographic features:',totals,'unique source records:',{k:len(v) for k,v in features.items()},'tiles:',len(blocks),flush=True)

def hydrology_only():
 m=json.loads((ROOT/'data/city-map.json').read_text())
 w=json.loads((ROOT/'data/city-world.json').read_text())
 features={}
 for k in ('water','parks','towns'):
  name,url,layer,cols=STATIC[k]
  features[k]=zipped_shapes(archive(name,url),layer,cols)
 blocks=defaultdict(dict)
 for key,v in w['tiles'].items():
  a={k:z for k,z in v.items() if k in ('r','b')}
  if a:blocks[tuple(map(int,key.split(',')))]=a
 rail=read_rail()
 search=rail.buffer(1370).union(Point(-470,360).buffer(3720))
 totals=Counter({k:v for k,v in w['counts'].items() if k not in ('water','parks')})
 m['water'],m['parks']=add_hydrology(features,search,blocks,totals)
 w['tiles']={f'{a},{b}':item for (a,b),item in sorted(blocks.items())}
 w['counts']=dict(totals)
 m['credits']=w['credits']=CREDITS
 write('city-map.json',m);write('city-world.json',w)
 print('Geography including corrected hydrography:', dict(totals),len(blocks),flush=True)
def cambridge_only():
 p=ROOT/'data/city-world.json'
 w=json.loads(p.read_text())
 blocks=defaultdict(dict)
 removed=known_removed=0
 for key,item in w['tiles'].items():
  at=tuple(map(int,key.split(',')))
  rows=[]
  for b in item.get('b',[]):
   if 4900000<=b[3]<5000000:
    removed+=1;continue
   if CAM_ID<=b[3]<CAM_ID+100000:
    known_removed+=b[2];continue
   rows.append(b)
  if rows:item['b']=rows
  elif 'b' in item:del item['b']
  if item:blocks[at]=item
 line=read_rail();search=line.buffer(1370).union(Point(-470,360).buffer(3720))
 totals=Counter({k:v for k,v in w['counts'].items() if not k.startswith('cambridge')})
 totals['mass']-=removed;totals['height_measured']-=known_removed
 add_cambridge(blocks,search,totals)
 w['tiles']={f'{a},{b}':v for (a,b),v in sorted(blocks.items())}
 w['counts']=dict(totals);w['credits']=CREDITS
 write('city-world.json',w)
 m=json.loads((ROOT/'data/city-map.json').read_text());m['credits']=CREDITS
 write('city-map.json',m)
 print(f'Cambridge official buildings replaced {removed} estimated state records.',totals,flush=True)
if __name__=='__main__':
 if '--hydrology-only' in sys.argv:hydrology_only()
 elif '--cambridge-only' in sys.argv:cambridge_only()
 else:main()
