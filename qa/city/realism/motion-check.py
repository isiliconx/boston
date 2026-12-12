#!/usr/bin/env python3
"""Check the river-only swatch for abrupt colour flips during a smooth move."""
from pathlib import Path
import argparse
import statistics
from PIL import Image, ImageStat

ap = argparse.ArgumentParser()
ap.add_argument('--dir', default='qa/city/realism')
ap.add_argument('--region', type=int, nargs=4, default=(28, 352, 82, 391))
ap.add_argument('--max-shift', type=float, default=12)
o = ap.parse_args()
frames = sorted(Path(o.dir).glob('motion-[0-9][0-9].jpg'))
assert len(frames)==12
values=[]
for frame in frames:
    with Image.open(frame) as im:
        values.append(ImageStat.Stat(im.convert('RGB').crop(o.region)).mean)
shifts=[max(abs(x-y) for x,y in zip(a,b)) for a,b in zip(values,values[1:])]
print('regional average RGB: max Δ',round(max(shifts),2),'median Δ',round(statistics.median(shifts),2))
assert max(shifts)<=o.max_shift, 'abrupt color shift in the selected region'
