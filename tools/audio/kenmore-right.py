#!/usr/bin/env python3
"""Build two Kenmore B right-side calls from the game's existing synthetic Green Line voice.

No human or agency recording is used. The station sentence and the right-side
sentence are from the same Pocket TTS preset. Run tools/audio/embed.py afterwards.
"""
from pathlib import Path
import subprocess as sp
import json, array, math
from functools import lru_cache
root=Path(__file__).resolve().parents[2]/'assets'/'audio'
manifest=root/'light.json'
bank=json.loads(manifest.read_text())
sr=24000
name='light-kenmore-right'

def silent(seconds):
    return array.array('h',[0])*round(sr*seconds)
@lru_cache(maxsize=2)
def decode(index):
    raw=sp.check_output(['ffmpeg','-v','error','-i',str(root/(bank['chunks'][index]+'.mp3')),'-f','s16le','-ac','1','-ar',str(sr),'-'])
    result=array.array('h');result.frombytes(raw)
    return result

def word(key):
    i,at,length=bank['cues'][key]
    x=decode(i)[round(sr*at):round(sr*(at+length))]
    assert abs(len(x)-round(sr*length))<=1,key
    pad=round(.008*sr)
    for j in range(pad):
        w=.5-.5*math.cos(j*math.pi/pad)
        x[j]=round(x[j]*w);x[-1-j]=round(x[-1-j]*w)
    assert max(map(abs,x))>1024,key
    return x

if name not in bank['chunks']:bank['chunks'].append(name)
idx=bank['chunks'].index(name)
pack=silent(.096)
for prefix in ['next','approach']:
    phrase=prefix+':Kenmore'
    x=word(phrase)+silent(.222)+word('right')
    bank['cues'][phrase+':right']=[idx,round(len(pack)/sr,6),round(len(x)/sr,6)]
    pack+=x+silent(.096)
sp.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(sr),'-ac','1','-i','-','-codec:a','libmp3lame','-b:a','64k','-ar',str(sr),str(root/(name+'.mp3'))],input=pack.tobytes(),check=True)
assert len(decode(idx))==len(pack)
manifest.write_text(json.dumps(bank,ensure_ascii=False,separators=(',',':'))+'\n')
print(f'Kenmore B, right: {len(pack)/sr:.3f}s including cue guards')
