"""Prepare the CC0 diffuse / tangent-space / roughness fields used in game.

Reference-only footage and local photos are not inputs. The metadata and
original JPEGs stay in .tmp; the only distributed files are the WebP layers.
Run from the repo root using Python 3 and Pillow after reviewing the licence:
https://polyhaven.com/license
"""
from pathlib import Path
from hashlib import md5, sha256
from urllib.request import Request, urlopen
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from io import BytesIO
import json
import time

CACHE = Path('.tmp/daylight/fabric')
OUT = Path('assets/materials')
ASSETS = {
    'red_brick_03': 'meetinghouse',     # Rob Tuytel, 1 x 1 m
    'red_brick': 'waterfront',          # Rob Tuytel, 1.4 x 1.4 m
    'brick_pavement_04': 'harborwalk',  # Charlotte Baglioni, 2 x 2 m
    'concrete_pavement_03': 'slabs',    # Charlotte Baglioni, 2.1 x 2.1 m
}


def fetch(url):
    request = Request(url, headers={'User-Agent': 'HeadwayBoston/10 non-commercial material preparation'})
    for i in range(3):
        try:
            with urlopen(request, timeout=45) as r:
                return r.read()
        except OSError:
            if i == 2:
                raise
            time.sleep(1+i)


def convert(name):
    manifest = CACHE / (name + '.json')
    if not manifest.exists():
        manifest.write_bytes(fetch('https://api.polyhaven.com/files/' + name))
    files = json.loads(manifest.read_bytes())
    prefix = OUT / ('street_' + ASSETS[name])
    receipts = []
    for category, suffix, width, q in [('Diffuse', '', 1024, 84), ('nor_gl', '_n', 640, 86), ('arm', '_arm', 512, 82)]:
        spec = files[category]['1k']['jpg']
        filename = name + ('' if not suffix else suffix) + '.jpg'
        source = CACHE / filename
        if not source.exists() or md5(source.read_bytes()).hexdigest() != spec['md5']:
            source.write_bytes(fetch(spec['url']))
        data = source.read_bytes()
        assert md5(data).hexdigest() == spec['md5'], 'Upstream checksum: ' + filename
        out = Path(str(prefix) + suffix + '.webp')
        with Image.open(BytesIO(data)) as texture:
            rgb = texture.convert('RGB')
            if rgb.size != (width,width):
                rgb = rgb.resize((width,width), Image.Resampling.LANCZOS)
            rgb.save(out, 'WEBP', quality=q, method=6)
        receipts.append((str(out), out.stat().st_size, spec['url'], sha256(data).hexdigest()))
    return receipts


if __name__ == '__main__':
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(3) as pool:
        receipts = [item for result in pool.map(convert, ASSETS) for item in result]
    for item in receipts:
        print(*item)
    print('Bytes:', sum(x[1] for x in receipts))
