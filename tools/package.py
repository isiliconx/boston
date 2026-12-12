"""Build separate, allowlisted archives. Run npm run build first."""
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
from hashlib import sha256
from pathlib import Path
import os, json
os.chdir(Path(__file__).resolve().parents[1])
def archive(dest,files,prefix='',base=Path('.')):
    with ZipFile(dest,'w',compression=ZIP_DEFLATED,compresslevel=9) as z:
        for file in sorted(files):
            assert file.is_file() and not file.is_symlink() and '__pycache__' not in file.parts
            name=prefix+file.relative_to(base).as_posix()
            info=ZipInfo(name,date_time=(2026,12,12,0,0,0))
            info.external_attr=(0o100644 << 16)
            z.writestr(info,file.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(dest)as z:
        assert z.testzip() is None and len(z.namelist())==len(files)
        for f in files:assert z.read(prefix+f.relative_to(base).as_posix())==f.read_bytes()
    print(f'{dest.name}: {len(files)} files, {dest.stat().st_size:,} bytes, verified')
release=Path('release');release.mkdir(exist_ok=True)
allfiles={Path('package.json'),Path('package-lock.json'),Path('README.md')}
patterns=['src/*.js','src/index.html','src/styles.css','data/*.json','docs/*.md','docs/third-party.txt','assets/*.hdr','assets/*/*.mp3','assets/*/*.json','assets/*/*.webp','tools/*.js','tools/*.mjs','tools/*.py','tools/audio/*.py','tools/audio/*.mjs','test/*.js','qa/station/index.html','qa/station/main.js','qa/city/index.html','qa/bridge-traffic/verify.mjs','qa/bridge-traffic/visual.mjs','qa/bridge-traffic/preview.js','qa/bridge-traffic/index.html','qa/transit/*.mjs','qa/transit/*.py']
for fixture in ['train-boarding','train-commuter-integration','integration']:
    patterns.extend(['qa/'+fixture+'/render.mjs','qa/'+fixture+'/view.js'])
for p in patterns:allfiles.update(Path('.').glob(p))
source=release/'Headway-Source.zip';archive(source,allfiles,'Headway/')
static=release/'Headway-Static.zip';dist=Path('dist')
assets={dist/'index.html',dist/'assets/sim.js',*(dist/'assets').glob('*.bin')}
assert len(assets)==8
archive(static,assets,base=dist)
html=release/'Headway-Boston.html'
assert b'__railTest' not in html.read_bytes()
assert b'__railTest' not in (dist/'assets/sim.js').read_bytes()
(release/'SHA256SUMS.txt').write_text(''.join(sha256(f.read_bytes()).hexdigest()+'  '+f.name+'\n' for f in sorted(release.iterdir()) if f.suffix.lower() in {'.html','.zip','.mp4','.jpg'}))
print('All three application packages under 25,000,000 bytes:',max(i.stat().st_size for i in [html,source,static])<25_000_000)
