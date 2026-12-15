"""Build reproducible allowlisted offline, site and editable archives."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
import argparse
import os

os.chdir(Path(__file__).resolve().parents[1])
parser = argparse.ArgumentParser()
parser.add_argument('--preview', action='store_true',
                    help='package the isolated --preview build, leaving release and dist alone')
args = parser.parse_args()
release = Path('qa/preview' if args.preview else 'release')
dist = release / 'site' if args.preview else Path('dist')


def archive(dest, files, prefix='', base=Path('.')):
    with ZipFile(dest, 'w', compression=ZIP_DEFLATED, compresslevel=9) as z:
        for file in sorted(files):
            assert file.is_file() and not file.is_symlink() and '__pycache__' not in file.parts
            name = prefix + file.relative_to(base).as_posix()
            assert '..' not in Path(name).parts and not Path(name).is_absolute()
            info = ZipInfo(name, date_time=(2026, 12, 12, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            z.writestr(info, file.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(dest) as z:
        assert z.testzip() is None and len(z.namelist()) == len(files)
        for f in files:
            assert z.read(prefix + f.relative_to(base).as_posix()) == f.read_bytes()
    print(f'{dest.name}: {len(files)} files, {dest.stat().st_size:,} bytes, verified', flush=True)


html = release / 'Headway-Boston.html'
index, script = dist / 'index.html', dist / 'assets/sim.js'
assert html.is_file() and index.is_file() and script.is_file(), 'Build before packaging.'
assert b'__railTest' not in html.read_bytes() and b'__railTest' not in script.read_bytes()

# No scratch files, external reference material, build caches, prior release
# archives, downloaded HTML, captures or browser state enter the source tree.
files = {Path(n) for n in ['package.json', 'package-lock.json', 'README.md', 'GUIDE.md', '.gitignore', '.gitattributes', '.nvmrc']}
patterns = [
    'src/*.js', 'src/index.html', 'src/*.css', 'data/*.json', 'docs/*.md',
    'docs/third-party.txt', 'docs/meshoptimizer-MIT.txt', 'docs/mbta-signs-MIT.txt', 'assets/*.hdr',
    'assets/audio/*.mp3', 'assets/audio/*.json', 'assets/materials/*.webp',
    'assets/previews/*.webp', 'assets/city/*.js', 'assets/city/ground.pack',
    'assets/people/*.pack', 'assets/people/*.json', 'tools/*.js', 'tools/*.mjs',
    'tools/*.py', 'tools/medford-osm-ways.json', 'tools/audio/*.py', 'tools/audio/*.mjs', 'tools/readme/*.mjs',
    'tools/readme/*.py', 'test/*.js', 'qa/station/index.html', 'qa/station/main.js',
    'qa/station/nav.test.mjs', 'qa/city/index.html', 'qa/city/realism/*.js',
    'qa/city/realism/*.mjs', 'qa/city/realism/*.py', 'qa/city/realism/*-scenes.json',
    'qa/bridge-traffic/verify.mjs', 'qa/bridge-traffic/visual.mjs',
    'qa/bridge-traffic/preview.js', 'qa/bridge-traffic/index.html',
    'qa/transit/*.mjs', 'qa/transit/*.py', 'qa/people/*.mjs', 'qa/people/*.js',
    'media/*.jpg', 'media/*.webp', 'media/*.mp3', 'media/atlas.pdf',
    'media/atlas.svg', 'media/atlas.png'
]
for fixture in ['train-boarding', 'train-commuter-integration', 'integration']:
    patterns.extend(['qa/'+fixture+'/render.mjs', 'qa/'+fixture+'/view.js'])
for glob in patterns:
    files.update(Path('.').glob(glob))
archive(release/'Headway-Source.zip', files, 'Headway/')
names = ['city-map', 'city-context', 'city-terrain', 'city-world', 'transit-rail',
         'sky', 'ground', 'people', 'surfaces', 'audio-effects', 'audio-rapid',
         'audio-light', 'audio-pcc', 'audio-platform']
assets = {index, script, *(dist / 'assets' / (n + '.bin') for n in names)}
assert all(f.is_file() for f in assets)
archive(release/'Headway-Static.zip', assets, base=dist)
archive(release/'Headway-Play.zip', {html}, base=release)
manifest = release/'SHA256SUMS.txt'
manifest.write_text(''.join(sha256(f.read_bytes()).hexdigest()+'  '+f.name+'\n'
    for f in sorted(release.iterdir()) if f.name.startswith('Headway-') and
    f.suffix.lower() in {'.html', '.zip', '.mp4', '.jpg'}))
print(manifest, 'verified', flush=True)
