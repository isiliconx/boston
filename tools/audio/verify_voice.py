#!/usr/bin/env python3
"""Optional local independent ASR intelligibility check. Does not run in normal builds."""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

def main():
    opts=argparse.ArgumentParser(description=__doc__)
    opts.add_argument("--model",required=True,type=Path)
    opts.add_argument("--assets",type=Path,default=Path("assets/audio"))
    opts.add_argument("--out",type=Path,default=Path("qa/audio/pa-recognition.json"))
    opts.add_argument("--banks",nargs="+",choices=["rapid","light","pcc","platform"])
    opts.add_argument("--all-cues",action="store_true",help="Check all clips in each requested bank")
    args=opts.parse_args()
    matrix={
        "rapid":[
            "next:Bowdoin","approach:Charles/MGH","arrive:Kendall/MIT","to:Braintree",
            "approach:JFK/UMass","next:Wollaston","arrive:North Station","approach:Tufts Medical Center",
            "to:Alewife","to:Ashmont","both","parkElevator"
        ],
        "light":[
            "approach:Boylston","arrive:Lechmere","arrive:Medford/Tufts","arrive:Brigham Circle",
            "next:Waban","approach:Chiswick Road","next:Magoun Square","next:Science Park/West End",
            "arrive:Copley","approach:Longwood Medical Area","approach:Beaconsfield","approach:Hawes Street"
        ],
        "pcc":["arrive:Milton","arrive:Ashmont","arrive:Cedar Grove","arrive:Capen Street","to:Mattapan"],
        "platform":["platformApproach:Orange:Oak Grove","platformArrive:Red:Alewife","platformArrive:Green-E:Medford/Tufts","platformApproach:Mattapan:Ashmont","platformNotice"]
    }
    model=WhisperModel(str(args.model),device="cpu",compute_type="int8",cpu_threads=2)
    rate=16000
    report={}
    for bank,keys in matrix.items():
        if args.banks and bank not in args.banks:continue
        index=json.loads((args.assets/(bank+".json")).read_text())
        if args.all_cues:keys=index["cues"]
        chunks={}
        for key in keys:
            i,s,d=index["cues"][key]
            if i not in chunks:
               mp3=args.assets/(index["chunks"][i]+".mp3")
               buf=subprocess.check_output(["ffmpeg","-nostdin","-v","error","-i",str(mp3),"-ac","1","-ar",str(rate),"-f","f32le","pipe:"])
               chunks[i]=np.frombuffer(buf,np.float32)
            sound=chunks[i][int(s*rate):int((s+d)*rate)]
            trans, _ = model.transcribe(sound,beam_size=3,condition_on_previous_text=False,temperature=0,language='en')
            text=' '.join(x.text.strip() for x in trans)
            report[f"{bank}/{key}"]=text
            print(bank,key,text,flush=True)
    args.out.write_text(json.dumps(report,indent=2)+"\n")

if __name__=="__main__":main()
