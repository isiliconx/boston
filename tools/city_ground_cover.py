"""Compact the Boston crop of NOAA's 2021 C-CAP impervious surface raster.

First crop the public Mass. GeoTIFF using the command in docs/city-ground.md.
Input: north-up tile-aligned 3 m byte-classified GeoTIFF; 0 porous, 1 hard.
No network calls, ML, reproduction of photography, or private input.
"""
import argparse
import base64
import hashlib
import json
from math import floor
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WEST, NORTH = -43, -24
SIZE, SUB, CELLS = 384, 128, 64
WIDTH, HEIGHT = 60, 70
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('raster', type=Path)
    parser.add_argument('--out', type=Path, default=ROOT / 'assets/city/ground-cover.js')
    args = parser.parse_args()
    with Image.open(args.raster) as im:
        assert im.size == (WIDTH * SUB, HEIGHT * SUB), im.size
        data = np.asarray(im)
        assert data.dtype == np.uint8 and all(x in (0, 1, 255) for x in np.unique(data))
    network = json.loads((ROOT/'data/network.json').read_text())
    bounds = set()
    radius = 1180
    for path in network['paths']:
        for lon, lat in path['points']:
            a, b = (lon+71.06)*82200, (42.356-lat)*111100
            for x in range(max(WEST, floor((a-radius)/SIZE)), min(WEST+WIDTH-1, floor((a+radius)/SIZE))+1):
                for z in range(max(NORTH, floor((b-radius)/SIZE)), min(NORTH+HEIGHT-1, floor((b+radius)/SIZE))+1):
                    bounds.add((x,z))
    result, sample_sum = {}, 0
    for x,z in sorted(bounds):
        i,j=(x-WEST)*SUB,(z-NORTH)*SUB
        cell = data[j:j+SUB,i:i+SUB].reshape(CELLS, 2, CELLS, 2)
        if np.count_nonzero(cell!=255)<SUB*SUB*.70:
            continue
        count = np.minimum(4, cell.sum(axis=(1,3), dtype=np.uint32))
        levels = np.round(count*.75).astype('uint8').reshape(-1,4)
        packed = levels[:,0] | (levels[:,1]<<2) | (levels[:,2]<<4) | (levels[:,3]<<6)
        result[f'{x},{z}'] = base64.b64encode(packed.tobytes()).decode('ascii')
        sample_sum += int(np.count_nonzero(count>=3))
    serial = json.dumps(result, separators=(',', ':'))
    digest = hashlib.sha256(serial.encode('ascii')).hexdigest()
    args.out.write_text('// NOAA 2021 C-CAP impervious surface. See docs/city-ground.md.\n'
                        + '// Packed Boston tile SHA256: '+digest+'\n'
                        + 'export const groundCover='+serial+';\n')
    print(len(result),'tiles;',sample_sum,'mostly paved cells;',len(serial),'encoded bytes;',digest)

if __name__ == '__main__':
    main()
