#!/usr/bin/env python3
"""Convert selected existing Boston Planning building shells to the local South Station view.

Input: official June 24, 2026 Boston Planning 3D Smart Model tile ZIPs;
outputs contain geometry only. Requires Node to read the same coordinate
frame as the game and GDAL to convert the Massachusetts Mainland grid.
No source/download/image/browser calls are made by this exporter.
"""
from argparse import ArgumentParser
from csv import DictReader
from hashlib import sha256
from io import BytesIO, TextIOWrapper
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile

PROJECT = Path(__file__).resolve().parents[1]
ROOT_URL = 'https://maps.bostonplans.org/3d/Bos3d_BldgModels_20260624_OBJ/'
CREDIT_URL = 'https://www.bostonplans.org/3d-data-maps/3d-smart-model/3d-data-download'
DOC_URL = 'https://maps.bostonplans.org/3d/3D_Data_Documentation.pdf'
FIXTURE = {
    'one-financial': ('H_4', 'BOS-EV5N9-UWHMV-656CB'),
    'federal-reserve': ('I_4', 'BOS-HSLJV-P62Q5-ETJFG'),
    '245-summer': ('I_4', 'BOS-939EO-VQPPY-W80A3'),
    '175-federal': ('H_4', 'BOS-KW84I-XLKB3-GKZXF'),
    '125-summer': ('H_4', 'BOS-4YAP5-MKI1F-NB88S'),
    '45-high': ('I_4', 'BOS-N4NYG-SYV42-C4O4Z'),
}
LOCAL_GRID_ORIGIN = (731100, 2902900)  # NAD83 / Massachusetts Mainland, US survey feet (EPSG:2249).
US_FT_M = 1200 / 3937


def frame():
    cmd = '''
      import {SOUTH_TERMINAL as S} from './src/south-terminal-motion.js';
      import {southNode} from './src/south-pathways.js';
      console.log(JSON.stringify({...S.transform,sill:S.sillProxyNAVD88,door:southNode('door-sstat-main').geo}));
    '''
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', cmd], cwd=PROJECT, text=True))


def mesh(source, item, basis):
    data = source.read(f'objz/{item}_OBJ.zip')
    with ZipFile(BytesIO(data)) as part:
        text = part.read(f'{item}.obj').decode('utf-8-sig')
    if 'EPSG","2249' not in text:
        raise ValueError(f'{item}: unknown source grid')
    coords, faces = [], []
    for line in text.splitlines():
        if line.startswith('v '):
            coords.append(tuple(map(float, line.split()[1:])))
        elif line.startswith('f '):
            a, b, c = [int(cell.split('/')[0])-1 for cell in line.split()[1:]]
            # Z-up OBJ to the flight's Y-up frame also reflects the handedness.
            faces.append([a, c, b])
    if not coords or len(faces)<8 or any(min(f)<0 or max(f)>=len(coords) for f in faces):
        raise ValueError(f'{item}: unexpected OBJ topology')
    lines = ''.join(f'{x+LOCAL_GRID_ORIGIN[0]:.9f} {y+LOCAL_GRID_ORIGIN[1]:.9f} {z:.9f}\n' for x,y,z in coords)
    out = subprocess.run(['gdaltransform','-s_srs','EPSG:2249','-t_srs','EPSG:4326'], input=lines, check=True, capture_output=True, text=True)
    geo = [list(map(float, a.split())) for a in out.stdout.splitlines()]
    if not len(coords) == len(geo):
        raise ValueError(f'{item}: incomplete coordinate transform')
    vertices = []
    for lo,la,z in geo:
        x=(lo-basis['door'][0])*82200-basis['x']; south=(basis['door'][1]-la)*111100-basis['z']
        vertices.append([round(basis['cos']*x+basis['sin']*south,3), round(z*US_FT_M-basis['sill'],3), round(basis['sin']*x-basis['cos']*south,3)])
    return vertices, faces, sha256(data).hexdigest()


def main():
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('tiles',type=Path,help='Directory holding the two original City of Boston archives, unchanged.')
    cli.add_argument('output',type=Path,help='Save the derived JSON here.')
    args=cli.parse_args()
    f=frame()
    records={}
    for section in sorted({k[0] for k in FIXTURE.values()}):
        name=f'BOS_{section}_BldgModels_OBJ.zip'
        path=args.tiles / f'BOS_{section}_BldgModels_20260624_OBJ.zip'
        with ZipFile(path) as source:
            with TextIOWrapper(source.open('catalog.csv'),encoding='utf-8-sig') as rows:
                index={r['Model_ID']:r for r in DictReader(rows)}
            digest=sha256(path.read_bytes()).hexdigest()
            for key,(tile,item) in FIXTURE.items():
                if tile!=section: continue
                meta=index[item]
                if meta['Status']!='Current' or float(meta['Model_LOD'])!=1.5:
                    raise ValueError(f'{item}: not existing LOD1.5 geometry')
                v,t,file_hash=mesh(source,item,f)
                bounds=[[min(k),max(k)] for k in zip(*v)]
                expected_top=float(meta['Z_Max_Ft'])*US_FT_M-f['sill']
                if abs(bounds[1][1]-expected_top)>.002:
                    raise ValueError(f'{item}: vertical datum disagrees with the source envelope')
                center=list(map(float,(meta['Centr_Lon'],meta['Centr_Lat'])))
                px=(center[0]-f['door'][0])*82200-f['x']; ps=(f['door'][1]-center[1])*111100-f['z']
                local_centroid=[f['cos']*px+f['sin']*ps,f['sin']*px-f['cos']*ps]
                if not all(bounds[j][0] <= c <= bounds[j][1] for j,c in zip((0,2),local_centroid)):
                    raise ValueError(f'{item}: shared grid and catalog center do not agree')
                evidence={k:meta[k] for k in ('Name','Model_ID','Status','Survey_Dt','Survey_Src','Model_LOD','Z_Max_Ft')}
                records[key]={'source':ROOT_URL+name,'archiveSHA256':digest,'modelSHA256':file_hash,**evidence,'bounds':bounds,'v':v,'tri':t}
    out={'credit':'Boston Planning Department GIS Lab · 3D Smart Model, tiles dated 2026-06-24',
         'download':CREDIT_URL,'license':'ODC-PDDL-1.0','coordinateDocumentation':DOC_URL,
         'sillProxyNAVD88':f['sill'],'projection':'EPSG:2249 + common Boston local origin → EPSG:4326 → South Station flight metres',
         'buildings':dict(sorted(records.items()))}
    args.output.write_text(json.dumps(out, separators=(',',':'))+'\n')
    print([(k,len(m['v']),len(m['tri'])) for k,m in out['buildings'].items()])


if __name__=='__main__':
    main()
