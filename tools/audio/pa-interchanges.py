#!/usr/bin/env python3
"""Add complete local interchanges to existing PA assets; no new voices or cloning."""
import argparse
import hashlib
import importlib.util
import json
import subprocess as sp
from pathlib import Path

import numpy as np
import torch

spec=importlib.util.spec_from_file_location("voicepack",Path(__file__).with_name("voicepack-pocket.py"))
b=importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

def script(item):
    t=[]
    for key in item["keys"]:
        if key=="parkElevator":
            t.append("For the elevator, use the center platform on the left.")
            continue
        if key in b.EXTRAS:
            t.append(b.EXTRAS[key])
            continue
        what,name=key.split(":",1)
        name=b.speech_name(name)
        name=name+" Station" if name=="Harvard" else name
        if what=="approach":
            # The operations rulebook calls this "Approaching"; announcements
            # vary by installed bank. Keep these scripted interchange calls
            # common rather than imitating the cadence of a named announcer.
            t.append(b.sentence(f"Approaching {name}"))
        elif what=="next":
            t.append(b.sentence(f"Next stop, {name}"))
        elif what=="arrive":
            t.append(b.sentence(name) if item["voice"]=="pcc" else b.sentence(f"This is {name}"))
        elif what=="to":
            unit="trolley" if item["voice"]=="pcc" else "train"
            t.append(b.sentence(f"The destination of this {unit} is {name}"))
        else:
            raise ValueError(f"Unhandled interchange phrase {key!r}")
    return " ".join(t)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--models",required=True,type=Path)
    p.add_argument("--cache",required=True,type=Path)
    p.add_argument("--assets",type=Path,default=Path("assets/audio"))
    p.add_argument("--style",required=True,choices=("rapid","light","pcc"))
    p.add_argument("--threads",type=int,default=2)
    a=p.parse_args()
    a.cache.mkdir(parents=True,exist_ok=True)
    items=json.loads(sp.check_output(["node","tools/audio/pa-interchanges.mjs"],text=True))
    items=[i for i in items if i["voice"]==a.style]
    index=a.assets/(a.style+".json")
    bank=json.loads(index.read_text())
    cues=bank["cues"]
    # Drop the old extra index for reruns only. All original entries and
    # chunk positions remain byte-for-byte unchanged.
    bank["chunks"]=[ch for ch in bank["chunks"] if "-junction-" not in ch]
    bank["cues"]={k:v for k,v in cues.items() if not k.startswith("full:")}
    torch.set_num_threads(a.threads)
    torch.set_num_interop_threads(1)
    voice=b.VOICE_PROFILES[a.style]
    model=b.load_model(a.models.resolve())
    state=model.get_state_for_audio_prompt(a.models.resolve()/f"{voice}.safetensors")
    clips=[b.PAD]
    report={}
    at=len(b.PAD)
    chunk=0
    def write():
        name=f"{a.style}-junction-{chunk:02d}"
        sp.run(["ffmpeg","-nostdin","-v","error","-f","f32le","-ar",str(b.RATE),"-ac","1","-i","pipe:",
                "-codec:a","libmp3lame","-b:a","40k","-write_xing","1","-y",str(a.assets/(name+".mp3"))],
                input=np.concatenate(clips).astype(np.float32).tobytes(),check=True)
        bank["chunks"].append(name)
    for item in items:
        key=item["key"]
        text=script(item)
        # Cached waveform only for this plain text and consented preset.
        hash=hashlib.sha256(f"headway-junction-1:{voice}:{text}".encode()).hexdigest()
        file=a.cache/(hash+".npy")
        if not file.exists():
            torch.manual_seed(int(hash[:8],16))
            sound=model.generate_audio(state,text,frames_after_eos=6,copy_state=True).numpy()
            if len(sound)/b.RATE>9.45:
                # Whole station + sides + elevator + transfer guidance may run
                # long. Keep the words, compress tempo slightly without pitch.
                tempo=min(1.20,len(sound)/b.RATE/9.45)
                pcm=sp.check_output(["ffmpeg","-nostdin","-v","error","-f","f32le","-ar",str(b.RATE),
                    "-ac","1","-i","pipe:","-af",f"atempo={tempo:g}","-f","f32le","pipe:"],
                    input=sound.astype(np.float32).tobytes())
                sound=np.frombuffer(pcm,np.float32)
            take=b.prepare(sound)
            np.save(file,take)
        else:
            take=np.load(file)
        if at+len(take)>b.RATE*38:
            write()
            chunk+=1
            clips=[b.PAD]
            at=len(b.PAD)
        duration=len(take)/b.RATE
        bank["cues"][key]=[len(bank["chunks"]),round(at/b.RATE,6),round(duration,6)]
        at+=len(take)+len(b.PAD)
        clips.extend((take,b.PAD))
        report[key]={"text":text,"duration":duration,"sha256":hash}
        print(a.style,key,round(duration,2),flush=True)
    write()
    index.write_text(json.dumps(bank,ensure_ascii=False,separators=(",",":"))+"\n")
    (a.cache/(a.style+"-junction-receipt.json")).write_text(json.dumps(report,indent=2)+"\n")

if __name__=="__main__":
    main()
