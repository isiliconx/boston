#!/usr/bin/env python3
"""Compare a platform departure render with its preserved baseline (not a human listening test)."""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import find_peaks, periodogram

RATE = 24000
BANDS = [(40, 250), (250, 640), (640, 1400), (1400, 3501)]
db = lambda x: round(20*np.log10(max(1e-9, float(x))), 2)

def measure(path, start, stop):
    result = subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-i', str(path), '-ss', str(start), '-t', str(stop-start),
        '-ac', '2', '-ar', str(RATE), '-f', 'f32le', 'pipe:',
    ])
    x = np.frombuffer(result, np.float32).reshape(-1,2).mean(axis=1)
    window = RATE//4
    if len(x) < window*5 or not np.isfinite(x).all():
        raise ValueError(f'Expected at least five windows of finite time-aligned PCM: {path}')
    narrow, bands, ridge = [], [], []
    for i in range(0, len(x)-window+1, RATE//10):
        f, p = periodogram(x[i:i+window], RATE, window='hann')
        total = p[(40 <= f)&(f <= 3500)].sum()
        if total <= 0:
            raise ValueError(f'Silent departure window at {start+i/RATE:.3f}s in {path}')
        peaks, _ = find_peaks(p)
        top = sorted((j for j in peaks if 45 < f[j] < 1700), key=lambda j: -p[j])[:3]
        near = np.any(np.abs(f[:,None] - f[np.array(top)][None,:]) <= 10, axis=1)
        narrow.append(p[near].sum()/total)
        bands.append([p[(lo <= f)&(f < hi)].sum()/total for lo, hi in BANDS])
        # Report the rising low-order motor ridge separately from the loudest total peak,
        # which may be a wheel resonance. This fixture is the moving 1900 platform capture.
        band = np.flatnonzero((76 <= f)&(f <= 124))
        ridge.append(f[band[np.argmax(p[band])]])
    return {
        'rmsDbFS': db(np.sqrt(np.mean(x*x))),
        'peakDbFS': db(np.max(np.abs(x))),
        'threePeakMedianPct': round(100*float(np.median(narrow)), 2),
        'bandMedianPct': (100*np.median(bands,axis=0)).astype(float).round(2).tolist(),
        'lowRidgeHeadTailHz': [float(np.median(ridge[:6])), float(np.median(ridge[-6:]))],
    }

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline', type=Path)
    parser.add_argument('revised', type=Path)
    parser.add_argument('--start', type=float, default=13.0)
    parser.add_argument('--stop', type=float, default=16.7)
    args = parser.parse_args()
    before = measure(args.baseline, args.start, args.stop)
    after = measure(args.revised, args.start, args.stop)
    report = dict(segmentSeconds=[args.start,args.stop],bandsHz=BANDS,before=before,after=after)
    print(json.dumps(report,indent=2))
    assert before['threePeakMedianPct'] - after['threePeakMedianPct'] >= 15, 'Departure tones still over-dominate this trace'
    assert sum(after['bandMedianPct'][2:]) > sum(before['bandMedianPct'][2:])*1.8, 'Departure lost broadband mechanical detail'
    assert abs(after['rmsDbFS']-before['rmsDbFS']) < 3, 'Departure level changed by 3 dB or more'
    assert after['lowRidgeHeadTailHz'][1] > after['lowRidgeHeadTailHz'][0]+10, 'Expected rising low motor ridge not detected'

if __name__ == '__main__':
    main()
