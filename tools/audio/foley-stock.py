#!/usr/bin/env python3
"""Extract two train-only running textures from identified, CC-licensed train footage."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
from urllib.parse import quote
import subprocess as sp

import numpy as np

spec=importlib.util.spec_from_file_location("base",Path(__file__).with_name("foley-platform.py"))
b=importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

SOURCES={
  "red18-running":("Southbound Red Line train leaving Quincy Center station, 2019","Byron A. Nash (Beantowndude316)","CC-BY-2.0",16.85,20.75,105,1250,.62,.32),
  "type9-running":("Type 9 MBTA Green Line Train","Edward Orde","CC-BY-SA-4.0",4.75,8.10,129,1580,.57,.33),
}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cache",type=Path,required=True)
    p.add_argument("--out",type=Path,default=Path("assets/audio"))
    a=p.parse_args()
    a.cache.mkdir(parents=True,exist_ok=True)
    a.out.mkdir(parents=True,exist_ok=True)
    index=a.out/"foley.json"
    meta=json.loads(index.read_text()) if index.exists() else {}
    for key,(title,creator,license,start,end,hp,lp,cross,peak) in SOURCES.items():
        name=title.replace(" ","_")+".webm"
        ref=quote(name)
        h=hashlib.md5(name.encode()).hexdigest()
        page="https://commons.wikimedia.org/wiki/File:"+ref
        url=f"https://upload.wikimedia.org/wikipedia/commons/transcoded/{h[0]}/{h[:2]}/{ref}/{ref}.240p.vp9.webm"
        src=a.cache/(key+".webm")
        if not src.exists():
            tmp=src.with_suffix(".part")
            sp.run(["curl","-fLsS","--retry","2","--max-time","150",url,"-o",str(tmp)],check=True)
            tmp.replace(src)
        sig=b.read(src,start,end,hp,lp)
        n=round(b.RATE*cross)
        u=np.linspace(0,1,n,dtype=np.float32)[:,None]
        out=np.concatenate((sig[-n:]*(1-u)+sig[:n]*u,sig[n:-n]))
        out*=peak/max(1e-6,np.max(np.abs(out)))
        b.output(out,key,a.out)
        meta[key]=dict(source=page,preview=url,creator=creator,title=title,license=license,start=start,end=end,
          highpass=hp,lowpass=lp,crossfade=cross,duration=round(len(out)/b.RATE,6),
          sha256=hashlib.sha256(src.read_bytes()).hexdigest())
    index.write_text(json.dumps(meta,indent=2)+"\n")

if __name__=="__main__":main()
