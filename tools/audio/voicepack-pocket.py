#!/usr/bin/env python3
"""Render Headway's station PA bank offline from consented, built-in Pocket TTS presets.

Use only the public 'pocket-tts-without-voice-cloning' English checkpoint and its
predefined embeddings. Never supply somebody's voice recording to this script.
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter

import numpy as np
import torch
import yaml
import pocket_tts
from pocket_tts import TTSModel
from scipy.signal import butter,sosfilt

RATE=24000
PAD=np.zeros(round(.096*RATE),np.float32)
VOICE_PROFILES={
    "rapid":"bill_boerst", "light":"eve", "pcc":"marius", "platform":"mary"
}
PRON={
    "Alewife":"Ayle Wife","Bowdoin":"Bowden","Magoun Square":"Ma-goon Square",
    "Wollaston":"Wullaston","Lechmere":"Leechmere","Waban":"Wahbun",
    "Brigham Circle":"Brigum Circle","JFK/UMass":"J. F. K. U. Mass.",
    "Kendall/MIT":"Kendall M. I. T.","Charles/MGH":"Charles M. G. H.",
    "Science Park/West End":"Science Park, West End","Medford/Tufts":"Medford, Tufts",
    "Quincy Center":"Quinzee Center","North Quincy":"North Quinzee","Quincy Adams":"Quinzee Adams",
    "Chiswick Road":"Chizick Road","Copley":"Cop-lee","Butler":"Butler",
    "Boston University Central":"B. U. Central","Boston University East":"B. U. East",
    "Braintree":"Brain Tree","Suffolk Downs":"Suffick Downs","Capen Street":"Caypen Street","Mattapan":"Matta-pan",
}
EXTRAS={
    "left":"The doors will open on the left.",
    "right":"The doors will open on the right.",
    "both":"The doors will open on both sides.",
    "close":"Please stand clear of the closing doors.",
    "parkElevator":"For elevator access, exit on the left, onto the center platform.",
    "parkElevatorLight":"For elevator access, exit on the right.",
    "eBranch":"Passengers for the E Branch, change trains here.",
    "northGreen":"Change here for the Orange Line, commuter rail, and Amtrak.",
    "northOrange":"Change here for the Green Line, commuter rail, and Amtrak.",
    "end":"This is the last stop. Please take your belongings with you when you exit the train.",
    "board":"Welcome aboard.",
    "airport":"Change here for free shuttle buses to all airport terminals.",
    "mattapan":"Change here for the Mattapan trolley.",
    "rail":"Change here for commuter rail and Amtrak.",
    "commuter":"Change here for commuter rail.",
    "south":"Change here for the Silver Line, commuter rail, and Amtrak.",
    "xred":"Change here for the Red Line.",
    "xorange":"Change here for the Orange Line.",
    "xblue":"Change here for the Blue Line.",
    "xgreen":"Change here for the Green Line.",
}
SIDE={-1:"left",0:"both",1:"right"}

def speech_name(s):
    return PRON.get(s,s).rstrip(".")
def sentence(s):
    return s.rstrip(".")+"."
def style_of(route):
    return "light" if route.startswith("Green-") else "pcc" if route=="Mattapan" else "rapid"

def utterances(paths,style):
    if style=="platform":
        for route,goal in sorted({(p["route"],p["headsign"]) for p in paths}):
            # Approach and boarding are different events. A person waiting
            # at a through stop normally hears just the first of these.
            if route.startswith("Green-"):
                branch={"B":"Bee","C":"See","D":"Dee","E":"E"}[route[-1]]
                label=f"{branch} train to {speech_name(goal)}"
            else:
                label=f"{speech_name(goal)} train"
            phrase=f"Attention, passengers. The next {label} is now approaching"
            caution="Please stand back from the platform edge."
            # This pause avoids a repeated word in the Alewife safety line.
            lead=phrase.replace("Attention, passengers.","Attention passengers.") if route=="Red" and goal=="Alewife" else phrase
            yield f"platformApproach:{route}:{goal}",f"{lead}. {caution}"
            yield f"platformArrive:{route}:{goal}",f"The next {label} is now boarding."
            # Both inbound tracks at JFK/UMass go to Alewife, so the
            # destination alone doesn't tell a rider which edge to stand by.
            if route=="Red" and goal=="Alewife":
                for platform in ("Ashmont","Braintree"):
                    tag=f"platformApproach:{route}:{goal}:{platform}"
                    yield tag,f"{phrase} on the {speech_name(platform)} platform. {caution}"
        yield "platformNotice","Attention, passengers. Please stand behind the yellow line."
        return
    ps=[p for p in paths if style_of(p["route"])==style]
    stations={}
    for path in ps:
        for s in path["stops"]:
            datum=stations.setdefault(s["name"],{"sides":set(),"routes":set()})
            if s.get("side") in SIDE:datum["sides"].add(SIDE[s["side"]])
            datum["routes"].add(path["route"])
    for station,ss in sorted(stations.items()):
        name=speech_name(station)
        next_line=sentence(f"Next stop, {name}")
        verb="Approaching" if style=="light" or ss["routes"]=={"Orange"} else "Entering"
        approach_line=sentence(f"{verb} {name}")
        yield f"next:{station}",next_line
        if style!="pcc":
            yield f"approach:{station}",approach_line
            for side in sorted(ss["sides"]):
                # Integrated sentences preserve the utterance's stress and breath between the stop and the door side.
                yield f"next:{station}:{side}",next_line+" "+EXTRAS[side]
                yield f"approach:{station}:{side}",approach_line+" "+EXTRAS[side]
        yield f"arrive:{station}",sentence(name) if style=="pcc" else sentence(f"This is {name}")
    for goal in sorted({p["headsign"] for p in ps}):
        unit="trolley" if style=="pcc" else "train"
        yield f"to:{goal}",sentence(f"This {unit} is going to {speech_name(goal)}")
    yield from EXTRAS.items()

def prepare(x):
    x=np.asarray(x,dtype=np.float32)
    x=sosfilt(butter(2,47,fs=RATE,output="sos",btype="highpass"),x).astype(np.float32)
    amplitude=float(np.max(np.abs(x)))
    if not .005<amplitude<1.2:
        raise ValueError(f"Silent or invalid speech (peak {amplitude})")
    # Trim generated silence, keep breath and natural release, and level on active frames only.
    window=240
    pad=(-len(x))%window
    levels=np.sqrt(np.mean(np.pad(x,(0,pad)).reshape(-1,window)**2,axis=1))
    voiced=np.flatnonzero(levels>max(.0009,min(.006,amplitude*.019)))
    x=x[max(0,int(voiced[0])*window-672):min(len(x),(int(voiced[-1])+1)*window+1584)]
    active=levels[levels>max(.002,amplitude*.062)]
    anchor=np.percentile(active,64) if len(active) else np.sqrt(np.mean(x*x))
    x*=float(min(.122/max(.001,anchor), .88/max(.01,np.max(np.abs(x)))))
    x[:116]*=np.linspace(0,1,116,dtype=np.float32)
    x[-212:]*=np.linspace(1,0,212,dtype=np.float32)
    if not .23<len(x)/RATE<10.0:
        raise ValueError(f"Unexpected speech duration {len(x)/RATE:.3f}")
    return x

def load_model(models):
    cfg_file=Path(pocket_tts.__file__).parent/"config/english.yaml"
    cfg=yaml.safe_load(cfg_file.read_text())
    cfg["weights_path"]=str(models/"model.safetensors")
    cfg["flow_lm"]["lookup_table"]["tokenizer_path"]=str(models/"tokenizer.json")
    with TemporaryDirectory(prefix="headway-pocket-") as tmp:
        fixed=Path(tmp)/"headway.yaml"
        fixed.write_text(yaml.safe_dump(cfg))
        model=TTSModel.load_model(config=fixed,temp=.29,quantize=True)
    model.has_voice_cloning=False
    if model.sample_rate!=RATE:
        raise ValueError("The expected Pocket TTS sample rate is 24 kHz.")
    return model

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--network",default=Path("data/network.json"),type=Path)
    p.add_argument("--models",required=True,type=Path)
    p.add_argument("--cache",required=True,type=Path)
    p.add_argument("--out",required=True,type=Path)
    p.add_argument("--style",choices=tuple(VOICE_PROFILES))
    p.add_argument("--threads",default=2,type=int)
    args=p.parse_args()
    paths=json.loads(args.network.read_text())["paths"]
    args.cache.mkdir(parents=True,exist_ok=True)
    args.out.mkdir(parents=True,exist_ok=True)
    torch.set_num_threads(args.threads);torch.set_num_interop_threads(1)
    model=load_model(args.models.resolve())
    for style in ((args.style,) if args.style else tuple(VOICE_PROFILES)):
        voice=VOICE_PROFILES[style]
        state=model.get_state_for_audio_prompt(args.models.resolve()/f"{voice}.safetensors")
        clips=[PAD]
        cue={}
        chunks=[]
        at=len(PAD)
        start=perf_counter()
        end_seed=6 if style=="pcc" else 5
        def write_chunk():
            name=f"{style}-{len(chunks):02d}"
            dst=args.out/(name+".mp3")
            signal=np.concatenate(clips)
            subprocess.run(["ffmpeg","-nostdin","-v","error","-f","f32le","-ar",str(RATE),"-ac","1","-i","pipe:",
              "-codec:a","libmp3lame","-b:a","36k","-write_xing","1","-y",str(dst)],
              input=signal.tobytes(),check=True)
            chunks.append(name)
        for i,(key,txt) in enumerate(utterances(paths,style)):
            digest=hashlib.sha256(f"pocket-2026-10:r2:{voice}:{end_seed}:{txt}".encode()).hexdigest()
            cache=args.cache/(digest+".npy")
            if cache.exists():
                take=np.load(cache)
            else:
                torch.manual_seed(int(digest[:8],16))
                sound=model.generate_audio(state,txt,frames_after_eos=end_seed,copy_state=True)
                take=prepare(sound.numpy())
                np.save(cache,take)
            if at+len(take)>RATE*40:
                write_chunk();clips=[PAD];at=len(PAD)
            cue[key]=[len(chunks),round(at/RATE,6),round(len(take)/RATE,6)]
            clips.extend((take,PAD));at+=len(take)+len(PAD)
            if i%30==0:
                print(style,i,key,len(take)/RATE,round(perf_counter()-start,1),flush=True)
        write_chunk()
        (args.out/(style+".json")).write_text(json.dumps({"cues":cue,"chunks":chunks},ensure_ascii=False,separators=(",",":"))+"\n")
        print(style,len(cue),len(chunks),"done",round(perf_counter()-start,1),flush=True)

if __name__=="__main__":main()
