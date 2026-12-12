#!/usr/bin/env python3
"""Edit CC0 MBTA field recordings; URLs are the public preview copies listed by authors."""
import argparse
import json
import subprocess as sp
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfiltfilt

RATE=24000
SOURCES={
    "green-screech": dict(id=721251, author="jeddeo", profile=15650904,title="Green Line Screech"),
    "red-chime": dict(id=553048, author="itinerantmonk108", profile=2397507,title="Boston T train doors close beep"),
    "green-roll": dict(id=36481, author="Spandau", profile=25133,title="greenline3"),
    "green-brake": dict(id=36487, author="Spandau", profile=25133,title="tstopsqueal"),
}
COMMONS={
    "boylston":{"author":"Byron A. Nash (Beantowndude316)","license":"CC-BY-2.0","title":"C Branch train at Boylston station",
      "page":"https://commons.wikimedia.org/wiki/File:C_Branch_train_at_Boylston_station.webm",
      "url":"https://upload.wikimedia.org/wikipedia/commons/transcoded/6/65/C_Branch_train_at_Boylston_station.webm/C_Branch_train_at_Boylston_station.webm.240p.vp9.webm"},
    "type8-circle":{"author":"Byron A. Nash (Beantowndude316)","license":"CC-BY-2.0","title":"Type 8 arriving at Cleveland Circle station",
      "page":"https://commons.wikimedia.org/wiki/File:Type_8_arriving_at_Cleveland_Circle_station.webm",
      "url":"https://upload.wikimedia.org/wikipedia/commons/transcoded/5/5b/Type_8_arriving_at_Cleveland_Circle_station.webm/Type_8_arriving_at_Cleveland_Circle_station.webm.240p.vp9.webm"},
    "type9-eliot":{"author":"Byron A. Nash (Beantowndude316)","license":"CC-BY-2.0","title":"Inbound train leaving Eliot station, March 2021",
      "page":"https://commons.wikimedia.org/wiki/File:Inbound_train_leaving_Eliot_station,_March_2021.webm",
      "url":"https://upload.wikimedia.org/wikipedia/commons/transcoded/5/57/Inbound_train_leaving_Eliot_station%2C_March_2021.webm/Inbound_train_leaving_Eliot_station%2C_March_2021.webm.240p.vp9.webm"},
    "pcc-valley": {"author":"Pi.1415926535","license":"CC-BY-SA-4.0","title":"Outbound streetcar arriving at Valley Road, September 2024",
      "page":"https://commons.wikimedia.org/wiki/File:Outbound_streetcar_arriving_at_Valley_Road,_September_2024.webm",
      "url":"https://upload.wikimedia.org/wikipedia/commons/2/23/Outbound_streetcar_arriving_at_Valley_Road%2C_September_2024.webm"},
    "blue-orient": {"author":"Byron A. Nash (Beantowndude316)","license":"CC-BY-2.0","title":"Outbound train leaving Orient Heights station",
      "page":"https://commons.wikimedia.org/wiki/File:Outbound_train_leaving_Orient_Heights_station.webm",
      "url":"https://upload.wikimedia.org/wikipedia/commons/transcoded/f/f1/Outbound_train_leaving_Orient_Heights_station.webm/Outbound_train_leaving_Orient_Heights_station.webm.240p.vp9.webm"},
    "orange-wellington":{"author":"Byron A. Nash (Beantowndude316)","license":"CC-BY-2.0","title":"Outbound train at Wellington station, February 2021",
      "page":"https://commons.wikimedia.org/wiki/File:Outbound_train_at_Wellington_station,_February_2021.webm",
      "url":"https://upload.wikimedia.org/wikipedia/commons/transcoded/d/d5/Outbound_train_at_Wellington_station%2C_February_2021.webm/Outbound_train_at_Wellington_station%2C_February_2021.webm.360p.vp9.webm"}
}
EDITS=[
    ("green-screech","green-screech",.095,8.45,(360,7600),.420,.36),
    ("boylston-screech","boylston",15.86,21.52,(740,6700),.45,.51),
    ("type8-roll","type8-circle",8.56,12.71,(56,1400),.40,.34),
    ("type9-roll","type9-eliot",1.47,6.10,(59,2020),.44,.34),
    ("red-chime","red-chime",.041,1.145,(275,3700),0,.46),
    ("red-roll","red-chime",18.15,22.88,(52,1450),.510,.33),
    ("green-roll","green-roll",19.26,27.14,(48,2300),.56,.33),
    ("green-brake","green-brake",3.62,7.40,(530,5200),0,.44),
    ("pcc-roll","pcc-valley",1.45,5.44,(66,2300),.49,.32),
    ("pcc-brake","pcc-valley",5.35,5.815,(425,6600),0,.40),
    ("blue-roll","blue-orient",5.15,8.75,(68,2350),.39,.32),
    ("orange-roll","orange-wellington",59.28,63.15,(62,2200),.41,.33),
    ("crrc-locator","orange-wellington",26.73,27.10,(320,2800),0,.38),
    ("crrc-open","orange-wellington",21.80,22.90,(315,2800),0,.39),
    ("crrc-close","orange-wellington",40.39,42.18,(318,2700),0,.43),
]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cache",type=Path,required=True)
    p.add_argument("--out",type=Path,required=True)
    a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    a.cache.mkdir(parents=True,exist_ok=True)
    credits={}
    for key,source,start,end,(hp,lp),cross,peak in EDITS:
        if source in SOURCES:
            src=SOURCES[source]
            sid=src["id"]
            original=a.cache / f"{sid}.mp3"
            page=f"https://freesound.org/people/{src['author']}/sounds/{sid}/"
            url=f"https://cdn.freesound.org/previews/{sid//1000}/{sid}_{src['profile']}-hq.mp3"
        else:
            src=COMMONS[source]
            original=a.cache / f"{source}.webm"
            page=src["page"]
            url=src["url"]
        if not original.exists():
            tmp=original.with_suffix(".download")
            sp.run(["curl","-fLsS","--retry","2","--max-time","180",url,"-o",str(tmp)],check=True)
            tmp.replace(original)
        filt=f"highpass=f={hp}:p=2,lowpass=f={lp}:p=2"
        raw=sp.check_output(["ffmpeg","-nostdin","-v","error","-ss",str(start),"-i",str(original),"-t",str(end-start),"-map","0:a:0","-af",filt,"-ac","2","-ar",str(RATE),"-f","f32le","pipe:"])
        x=np.frombuffer(raw,np.float32).reshape(-1,2).copy()
        expected=int((end-start-.10)*RATE)
        if len(x)<expected:raise ValueError(f"Incomplete download: {original} ({len(x)} < {expected} samples)")
        if key.startswith("crrc-"):
            bins=[(588,29),(1176,31),(1764,45),(2352,63)]
            if key=="crrc-open":bins.extend([(392,24),(784,31),(1568,34)])
            x=np.sum([sosfiltfilt(butter(3,[f-q,f+q],fs=RATE,btype="band",output="sos"),x,axis=0) for f,q in bins],axis=0)
        if cross:
            n=round(RATE*cross)
            u=np.linspace(0,1,n,dtype=np.float32)[:,None]
            x=np.concatenate([x[-n:]*(1-u)+x[:n]*u,x[n:-n]])
        else:
            size1=round(.022*RATE)
            size2=round((.055 if key=="crrc-locator" else .13)*RATE)
            x[:size1] *= np.linspace(0,1,size1)[:,None]
            x[-size2:] *= np.linspace(1,0,size2)[:,None]
        x -= x.mean(axis=0)
        x *= peak/np.max(abs(x))
        # Preserve the seamless source in decoded samples; browser lacks a Vorbis guarantee on older Safari.
        sp.run(["ffmpeg","-nostdin","-v","error","-f","f32le","-ar",str(RATE),"-ac","2","-i","pipe:", "-codec:a","libmp3lame","-b:a","72k","-write_xing","1","-y",str(a.out / f"{key}.mp3")],
            input=x.astype(np.float32).tobytes(),check=True)
        credits[key]={"source":page,"preview":url,"creator":src["author"],"title":src["title"],"license":src.get("license","CC0-1.0"),"start":start,"end":end,"highpass":hp,"lowpass":lp,"crossfade":cross,"duration":round(len(x)/RATE,6)}
        print(key,len(x)/RATE,round(20*np.log10(np.sqrt(np.mean(x*x))),2))
    (a.out/"foley.json").write_text(json.dumps(credits,indent=2)+"\n")

if __name__=="__main__":main()
