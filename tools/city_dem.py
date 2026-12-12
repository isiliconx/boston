#!/usr/bin/env python3
"""Sample the MassGIS lidar-derived bare-earth DEM on the simulator's local grid."""
import base64, json, os, subprocess, tempfile
from pathlib import Path
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parent.parent
CACHE=Path(os.getenv('CITY_CACHE','/tmp/rail-city-cache'))
URL='https://arcgisserver.digital.mass.gov/arcgisserver/rest/services/LiDAR/DEM_lidar_2013to2021_32bitFloat/ImageServer/exportImage'
B=(-71.32764,42.196684,-70.907932,42.467611)
W,H=1500,1314
src=CACHE/'elevations.tif'
CACHE.mkdir(parents=True,exist_ok=True)
if not src.exists():
 p={'bbox':','.join(map(str,B)),'bboxSR':4326,'imageSR':4326,'size':f'{W},{H}','format':'tiff','pixelType':'F32','interpolation':'RSP_BilinearInterpolation','adjustAspectRatio':'false','f':'image'}
 cmd=['curl','-G','--max-time','120','--retry','2','-fLsS',URL]
 for k,v in p.items():cmd.extend(['--data-urlencode',f'{k}={v}'])
 subprocess.run([*cmd,'-o',src],check=True)
with tempfile.TemporaryDirectory() as td:
 p=Path(td)/'elev.tif'
 subprocess.run(['gdal_translate','-q','-b','1',src,p],check=True)
 a=np.asarray(Image.open(p),dtype=np.float32)
 assert a.shape==(H,W) and np.nanmax(a)>150 and np.nanmax(a)<250
 # 2×2 robust reduction to approximately 46 metres, clamp seabed to reference water.
 a=np.median(a.reshape(H//2,2,W//2,2),axis=(1,3))
 a=np.nan_to_num(a,nan=0,posinf=0,neginf=0).clip(0,500)
 y=np.rint(a*10).astype('<i2')
with open(ROOT/'data'/'city-terrain.json','w') as f:
 json.dump({
 'w':W//2,'h':H//2,'bounds':[(B[0]+71.06)*82200,(42.356-B[3])*111100,(B[2]+71.06)*82200,(42.356-B[1])*111100],
 'factor':.1,'referenceWaterY':-2,
 'heights':base64.b64encode(y.tobytes()).decode(),
 'source':'https://www.mass.gov/info-details/massgis-data-lidar-terrain-data'
 },f,separators=(',',':'))
print('Terrain grid',y.shape[::-1],'min/max elevation',y.min()/10,y.max()/10)
