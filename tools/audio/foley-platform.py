#!/usr/bin/env python3
"""Cut the platform-life field additions and extend assets/audio/foley.json."""
import argparse
import hashlib
import json
import subprocess as sp
from pathlib import Path
from urllib.parse import quote

import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.signal import find_peaks

RATE = 24000
NASH = "Byron A. Nash (Beantowndude316)"
def fs(user, label, title):
    sid, pid = label
    return (user,title,'CC0-1.0',f'https://freesound.org/people/{user}/sounds/{sid}/',
            f'https://cdn.freesound.org/previews/{sid//1000}/{sid}_{pid}-hq.mp3','.mp3')
def wc(title):
    name=title.replace(' ','_')+'.webm'
    s=quote(name)
    h=hashlib.md5(name.encode()).hexdigest()
    return (NASH,title,'CC-BY-2.0','https://commons.wikimedia.org/wiki/File:'+s,
            f'https://upload.wikimedia.org/wikipedia/commons/transcoded/{h[0]}/{h[:2]}/{s}/{s}.240p.vp9.webm','.webm')
SOURCES = {
    'pa-boston':fs('poler125',(697893,13002154),'Processed Boston MBTA 2021 Orange Line Train Announcement Beep.wav'),
    'tplatform':fs('itinerantmonk108',(612661,2397507),'Subway train arriving ambiance.wav'),
    'street-platform':fs('alienistcog',(125679,296888),'t-station-fields1.aif'),
    'red-inside':fs('itinerantmonk108',(705144,2397507),'Red line Subway moving'),
    'red-door-new':fs('itinerantmonk108',(705146,2397507),'Subway door closing'),
    'steps-tile':fs('qubodup',(816018,71257),'Footsteps w Clothes Loop'),
    'steps-stone':fs('Fission9',(521590,9395330),'Hiking Boot Footsteps on Stone'),
    'steps-rubber':fs('sturmankin',(272263,4181170),'concrete_10a_startassneakers_walk.wav'),
    'blue-inbound':wc('Inbound train arriving at Orient Heights station'),
    'blue-power':wc('Power changes at Airport station'),
    'green-depart':wc('Inbound train leaving Boston College station'),
    'pcc-move':wc('PCC streetcar near Butler station'),
}
# Output, input, source slice, EQ, loop overlap, peak. Only the named PA tone, not spoken originals.
SLICES=[
    ('orange-pa-tone','pa-boston',.071,.94,(286,1910),0,.37),
    ('ambient-platform','tplatform',.10,7.01,(65,530),.56,.28),
    ('ambient-boston','street-platform',24.65,40.63,(115,1230),.82,.24),
    ('red-cabin-roll','red-inside',8.30,14.92,(59,2600),.52,.38),
    ('red-door-mech','red-door-new',2.165,2.94,(72,4300),0,.40),
    ('red-close-alt','red-door-new',.683,1.943,(415,5900),0,.39),
    ('blue-heavy-brake','blue-inbound',40.34,42.83,(425,7050),0,.41),
    ('blue-door-mech','blue-power',35.985,37.005,(78,4800),0,.35),
    ('blue-traction','blue-power',27.17,30.90,(105,1965),.51,.33),
    ('green-traction','green-depart',26.65,31.81,(79,1550),.62,.36),
    ('pcc-traction','pcc-move',9.27,12.05,(82,2100),.46,.34),
]
STEPS=[('steps-tile',0,4.61, .39),('steps-stone',0,3.56, .38),('steps-rubber',2.00,20.00, .34)]
def read(src,start,end,lo,hi,channels=2):
    raw=sp.check_output(['ffmpeg','-nostdin','-v','error','-ss',str(start),'-i',str(src),'-t',str(end-start),
                         '-map','0:a:0','-af',f'highpass=f={lo}:p=2,lowpass=f={hi}:p=2','-ac',str(channels),'-ar',str(RATE),'-f','f32le','pipe:'])
    x=np.frombuffer(raw,np.float32).reshape(-1,channels).copy()
    if len(x) < (end-start-.09)*RATE:
        raise ValueError(f'Incomplete excerpt {src}')
    return x

def fade(x,attack=.016,release=.115):
    for a,s in [(attack,1),(release,-1)]:
        n=min(round(a*RATE),len(x)//2)
        if n:x[::s][:n]*=np.linspace(0,1,n)[:,None]
    return x

def output(x,key,root):
    x-=np.mean(x,axis=0,dtype=np.float64)
    sp.run(['ffmpeg','-nostdin','-v','error','-f','f32le','-ar',str(RATE),'-ac',str(x.shape[1]),'-i','pipe:',
            '-codec:a','libmp3lame','-b:a','48k' if x.shape[1]==1 else '72k','-write_xing','1','-y',str(root/(key+'.mp3'))],
           input=x.astype(np.float32).tobytes(),check=True)
    print(key,round(len(x)/RATE,3),round(20*np.log10(np.sqrt(np.mean(x*x))),1))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--cache',type=Path,required=True)
    p.add_argument('--out',type=Path,default=Path('assets/audio'))
    a=p.parse_args()
    a.cache.mkdir(parents=True,exist_ok=True)
    a.out.mkdir(parents=True,exist_ok=True)
    index=a.out/'foley.json'
    meta=json.loads(index.read_text()) if index.exists() else {}
    def get(k):
        author,title,license,page,url,suffix=SOURCES[k]
        src=a.cache/(k+suffix)
        if not src.exists():
            tmp=src.with_suffix('.download')
            sp.run(['curl','-fLsS','--retry','2','--max-time','150',url,'-o',str(tmp)],check=True)
            tmp.replace(src)
        return src,dict(source=page,preview=url,creator=author,title=title,license=license)
    for key,src,a0,a1,(hp,lp),cross,peak in SLICES:
        src,receipt=get(src)
        x=read(src,a0,a1,hp,lp)
        if cross:
            n=round(RATE*cross)
            u=np.linspace(0,1,n,dtype=np.float32)[:,None]
            x=np.concatenate([x[-n:]*(1-u)+x[:n]*u,x[n:-n]])
        else:
            fade(x)
        x*=peak/np.max(abs(x))
        output(x,key,a.out)
        meta[key]=dict(**receipt,start=a0,end=a1,highpass=hp,lowpass=lp,crossfade=cross,duration=round(len(x)/RATE,6))
    for key,a0,a1,peak in STEPS:
        src,receipt=get(key)
        x=read(src,a0,a1,82,8800,1)
        energy=uniform_filter1d(x[:,0]**2,size=round(.035*RATE))
        indices,props=find_peaks(energy,distance=int(.28*RATE),prominence=float(max(energy)*.014))
        bystrength=sorted(indices,key=lambda i:-energy[i])
        if len(bystrength)<4:raise ValueError(f'Not enough separate footsteps for {key}: {len(bystrength)}')
        chosen=sorted((bystrength*2)[:6])
        y=np.zeros((6*RATE//2,1),np.float32)
        for i,j in enumerate(chosen):
            # Back up to the quiet lead-in of the heel transient.
            start=max(0,j-round(.073*RATE))
            hit=fade(x[start:start+round(.39*RATE)].copy(),.011,.080)
            hit*=peak/(1e-10+np.max(abs(hit)))
            if i%2:hit*=.92
            y[i*RATE//2:i*RATE//2+len(hit)]=hit
        output(y,key,a.out)
        if key=='steps-tile':receipt['underlying']='https://freesound.org/people/jtnewlin13/sounds/349865/'
        meta[key]=dict(**receipt,start=a0,end=a1,highpass=82,lowpass=8800,duration=3.0,stepCentres=[round(a0+j/RATE,5) for j in chosen])
    index.write_text(json.dumps(meta,indent=2)+'\n')

if __name__=='__main__':
    main()
