"""Bundle a single browser file for downloading from a Git host, then verify."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

release = Path(__file__).resolve().parents[2] / 'release'
html = release / 'Headway-Boston.html'
archive = release / 'Headway-Play.zip'
body = html.read_bytes()
assert b'__railTest' not in body and b'bin-city-map' in body
with ZipFile(archive, 'w') as zip_file:
    info = ZipInfo(html.name, (2026, 12, 12, 0, 0, 0))
    info.external_attr = 0o100644 << 16
    zip_file.writestr(info, body, compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(archive) as zip_file:
    assert zip_file.namelist() == [html.name] and zip_file.read(html.name) == body
manifest = release / 'SHA256SUMS.txt'
files = sorted(f for f in release.iterdir() if f.name.startswith('Headway-') and f.suffix in {'.zip','.html','.jpg','.mp4'})
manifest.write_text(''.join(f'{sha256(f.read_bytes()).hexdigest()}  {f.name}\n' for f in files))
print('Verified', archive.name, archive.stat().st_size, 'bytes;', len(files), 'checksums')
