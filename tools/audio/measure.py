#!/usr/bin/env python3
"""Technical evaluation of the captured Chromium AudioContext output."""
import argparse
import json
import math
import subprocess
from pathlib import Path

import numpy as np

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument("file",type=Path,nargs="?",default=Path("qa/audio/browser-ride.webm"))
    a.add_argument("--out",type=Path,default=Path("qa/audio/browser-metrics.json"))
    opt=a.parse_args()
    rate=24000
    b=subprocess.check_output(["ffmpeg","-nostdin","-v","error","-i",str(opt.file),"-af","asetpts=N/SR/TB","-f","f32le","-ar",str(rate),"-ac","2","pipe:"])
    x=np.frombuffer(b,np.float32).reshape(-1,2)
    def level(a,b):
        s=x[int(a*rate):int(b*rate)]
        rms=float(np.sqrt(np.mean(s*s)))
        peak=float(np.max(abs(s)))
        side=float(np.sqrt(np.mean((s[:,1]-s[:,0])**2)))
        return {"rmsDbFS":round(20*math.log10(max(1e-9,rms)),2),"peakDbFS":round(20*math.log10(max(1e-9,peak)),2),
                "midSideRelativeDb":round(20*math.log10(max(1e-9,side)/max(1e-9,rms)),2)}
    report={"duration":round(len(x)/rate,3),"sampleRate":rate,
            "overall":level(0,len(x)/rate),
            "standstill":level(.35,.69),
            "openingChime":level(.93,1.40),
            "arrivalPABurst":level(.75,3.95),
            "closingChime":level(5.4,6.65),
            "orangeSpool":level(8.,10.8),
            "greenStraight":level(11.7,14.0),
            "boylstonCurveAndPassing": level(15.3,16.8),
            "brakingGreen":level(18.4,21.25),
            "blueExterior":level(22.6,24.17),
            "pccCab":level(25.67,26.24),
            "redLegacyChime":level(31.15,32.18),
            "muted":level(37.8,38.75)}
    p=report["overall"]["peakDbFS"]
    assert len(x)/rate>38.7 and not np.any(np.isnan(x)),report
    assert -16<p<.01,report
    # Hardware-independent proof that no DC, background ambience or PA leaks into a fully muted graph.
    assert report["muted"]["rmsDbFS"] < -63,report
    assert report["boylstonCurveAndPassing"]["midSideRelativeDb"]>-28,report
    assert report["orangeSpool"]["rmsDbFS"]>report["standstill"]["rmsDbFS"]+12
    assert report["openingChime"]["peakDbFS"]>report["standstill"]["peakDbFS"]+10,report
    opt.out.write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))

if __name__=="__main__":main()
