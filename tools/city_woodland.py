"""Reduce the MA EOEEA Tree Canopy C-CAP 2021 layer to a Boston rail buffer.

Usage: python3 tools/city_woodland.py /path/to/local-cache [--fetch]
Requires Pillow and NumPy. --fetch retrieves only missing public tiles.
Never reads a private photograph, map key, or player location.
"""
import argparse
import base64
import concurrent.futures
import hashlib
import json
from math import pi, radians, tan, asinh, floor, hypot
from pathlib import Path
import subprocess
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ('https://tiles.arcgis.com/tiles/7iJyYTjCtKsZS1LR/arcgis/rest/services/'
          'MA_2021_CCAP_1m_Tree_Canopy/MapServer/tile/')
ZOOM = 15
TILE = 384
CELL = 8
RADIUS = 465
SAMPLE = 3


def source_cell(x, z):
    u = (x / 82200 + 180 - 71.06) / 360 * (2 ** ZOOM)
    v = (1 - asinh(tan(radians(42.356 - z / 111100))) / pi) * (2 ** (ZOOM - 1))
    return u, v


def environment():
    network = json.loads((ROOT / 'data/network.json').read_text())
    selected = set()
    for path in network['paths']:
        prev = None
        for lon, lat in path['points']:
            point = ((lon + 71.06) * 82200, (42.356 - lat) * 111100)
            x0, z0 = prev or point
            dx, dz = point[0] - x0, point[1] - z0
            n = max(1, int(hypot(dx, dz) / 78) + 1)
            for j in range(n):
                x, z = x0 + (j + 1) * dx / n, z0 + (j + 1) * dz / n
                for i in range(floor((x - RADIUS) / TILE), floor((x + RADIUS) / TILE) + 1):
                    for k in range(floor((z - RADIUS) / TILE), floor((z + RADIUS) / TILE) + 1):
                        selected.add((i, k))
            prev = point
    return sorted(selected)


def coverage(selected):
    for i, k in selected:
        x0, z0 = source_cell(i * TILE, k * TILE)
        x1, z1 = source_cell((i + 1) * TILE, (k + 1) * TILE)
        for x in range(floor(x0), floor(x1) + 1):
            for z in range(floor(z0), floor(z1) + 1):
                yield x, z


def retrieve(cache, coords, fetch):
    x, y = coords
    path = cache / f'{ZOOM}-{y}-{x}.png'
    if not path.exists():
        if not fetch:
            raise FileNotFoundError(path)
        cmd = ['curl', '-fsSL', '--max-time', '28', '--max-filesize', '300000',
               '--retry', '1', '--retry-delay', '3', '--proto', '=https',
               f'{SOURCE}{ZOOM}/{y}/{x}', '-o', str(path)]
        result = subprocess.run(cmd, capture_output=True)
        if result.returncode:
            raise RuntimeError(f'{path}: {result.stderr.decode().strip()[:100]}')
    with Image.open(path) as im:
        assert im.size == (256, 256) and im.format == 'PNG', str(path)
        rgba = np.asarray(im.convert('RGBA'))
        mask = rgba[:, :, 3] > 127
        green = rgba[:, :, 1] > rgba[:, :, 0]
        assert (green | ~mask).all(), 'Unexpected classification palette ' + str(path)
        return mask, hashlib.sha256(path.read_bytes()).hexdigest()


def reduce(selected, data):
    # An eight-metre cell is present if at least four of nine samples indicate
    # canopy. These are grouped hints, not surveyed trunks or tree species.
    table = {}
    step = TILE // CELL
    v = (np.arange(step * SAMPLE) + .5) * CELL / SAMPLE
    for i, k in selected:
        screen = np.array([source_cell(i * TILE + n, k * TILE + n) for n in v])
        xx, yy = np.floor(screen.T * 256).astype(np.int32)
        local = np.zeros((len(xx), len(yy)), dtype=bool)
        for x in set(xx // 256):
            for y in set(yy // 256):
                a, b = xx // 256 == x, yy // 256 == y
                local[np.ix_(b, a)] = data[(x, y)][0][np.ix_(yy[b] % 256, xx[a] % 256)]
        chunks = local.reshape(step, SAMPLE, step, SAMPLE)
        counts = chunks.sum(axis=(1, 3))
        mask = counts >= 4
        if not mask.any():
            continue
        table[f'{i},{k}'] = base64.b64encode(np.packbits(mask, bitorder='little').tobytes()).decode('ascii')
    return table


def main():
    p = argparse.ArgumentParser()
    p.add_argument('cache', type=Path)
    p.add_argument('--fetch', action='store_true')
    p.add_argument('--report-only', action='store_true')
    args = p.parse_args()
    selected = environment()
    target = sorted(set(coverage(selected)))
    print(f'{len(selected)} game cells; {len(target)} canopy tiles', flush=True)
    if args.report_only:
        return
    assert len(target) <= 450
    args.cache.mkdir(parents=True, exist_ok=True)
    data = {}
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        futures = {pool.submit(retrieve, args.cache, c, args.fetch): c for c in target}
        for future in concurrent.futures.as_completed(futures):
            c = futures[future]
            try:
                data[c] = future.result()
            except Exception as exc:
                print(str(exc)[:160], flush=True)
            if len(data) and len(data) % 40 == 0:
                print(len(data), 'ready', flush=True)
    if len(data) != len(target):
        raise RuntimeError(f'{len(target) - len(data)} canopy tiles unavailable. Existing output not changed.')
    table = reduce(selected, data)
    digest = hashlib.sha256(''.join(data[t][1] for t in target).encode('ascii')).hexdigest()
    contents = ('// NOAA C-CAP 2021 / Massachusetts EOEEA. See docs/woodland.md.\n'
                f'// Ordered tile digest: {digest}\nexport const canopyCells='
                + json.dumps(table, separators=(',', ':')) + ';\n')
    (ROOT / 'assets/city/woodland-data.js').write_text(contents)
    print(len(table), 'game cells with cover;', len(contents), 'bytes;', digest)


if __name__ == '__main__':
    main()
