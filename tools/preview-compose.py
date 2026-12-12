"""Check a complete Headway capture, replay its telemetry, and mux the scored video."""
from pathlib import Path
from hashlib import sha256
import json, os, subprocess, sys
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
FILM=Path('qa/film'); RELEASE=Path('release');RELEASE.mkdir(exist_ok=True)
CLIPS=[('longfellow',96),('rain',60),('north',120),('boylston',96),('aquarium',90)]
FPS=24
samples=[]; images=[]; count=0
for name,n in CLIPS:
    states=[]
    for i in range(count,count+n):
        base=FILM/name/('%04d'%i)
        picture=base.with_suffix('.jpg')
        if not picture.is_file():sys.exit(f'Incomplete capture; missing {picture}')
        image=picture.read_bytes();assert image.startswith(b'\xff\xd8') and image.endswith(b'\xff\xd9')
        state=json.loads(base.with_suffix('.json').read_text())
        assert abs(state['time']-i/FPS)<.0001 and state['speed']>=0
        states.append(state);images.append(picture);samples.append(state)
    base=states[0]['d']
    print(f'{name}: {n} WebGL renders, {states[-1]["d"]-base:.2f} m, events:',[e['kind']for s in states for e in s['events']])
    count+=n
trace=FILM/'trace.json';trace.write_text(json.dumps(dict(fps=FPS,frames=samples),separators=(',',':'))+'\n')
wav=FILM/'sound.wav'
with (FILM/'audio-report.json').open('w') as log:
    subprocess.run(['node','tools/audio/from-trace.mjs',str(trace),str(wav)],check=True,stdout=log)
sound=json.loads((FILM/'audio-report.json').read_text())
foley=json.loads(Path('assets/audio/foley.json').read_text())
credits=['Transit data provided by MassDOT / MBTA. © OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright . Original simulation; not an MBTA recording. Edited, looped and mixed field sounds:']
seen=set()
for k,v in foley.items():
    if k.startswith('pcc-') or v['source'] in seen: continue
    seen.add(v['source']);credits.append(v['title']+' / '+v['creator']+' ('+v['license']+') '+v['source'])
credits+=['CC BY 2.0: https://creativecommons.org/licenses/by/2.0/ — CC0: https://creativecommons.org/publicdomain/zero/1.0/','See Headway source documentation for all geographic data, recordings, materials and attributions.']
mp4=RELEASE/'Headway-Preview.mp4'
command=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',str(FPS),'-vcodec','mjpeg','-i','pipe:0','-i',str(wav),
         '-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','medium','-crf','15','-pix_fmt','yuv420p',
         '-vf','scale=iw:ih:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos,setsar=1',
         '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-color_range','tv','-threads','4',
         '-c:a','aac','-ar','48000','-b:a','192k','-af',f'afade=t=in:st=0:d=0.04,afade=t=out:st={count/FPS-.23}:d=.23'.replace('d=.23','d=0.23'),
         '-metadata','title=Headway · Boston | In-engine scenes','-metadata','comment='+'\n'.join(credits),'-movflags','+faststart',str(mp4)]
with subprocess.Popen(command,stdin=subprocess.PIPE) as ff:
    for pic in images:ff.stdin.write(pic.read_bytes())
    ff.stdin.close()
    assert ff.wait()==0
summary=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=index,codec_type,codec_name,width,height,channels,sample_rate,nb_frames,duration,avg_frame_rate','-of','json',str(mp4)]))
v,a=summary['streams']
assert v['codec_name']=='h264' and int(v['nb_frames'])==count and v['avg_frame_rate']==f'{FPS}/1'
assert a['codec_name']=='aac' and a['channels']==2 and int(a['sample_rate'])==48000
assert max(abs(float(s['duration'])-count/FPS)for s in (v,a))<.002
subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(mp4),'-map','0','-f','null','-'],check=True)
summary['media_sha256']=sha256(mp4.read_bytes()).hexdigest()
summary['input_frames']=count;summary['audio_validation']=sound
(FILM/'verification.json').write_text(json.dumps(summary,indent=2)+'\n')
print(json.dumps(summary['streams'],indent=2));print('Verified',mp4,mp4.stat().st_size,'bytes')
