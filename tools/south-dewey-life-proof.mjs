import {chromium} from 'playwright';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {SOUTH_DEWEY_PEDESTRIANS as cast,southDeweyPedestrianAt as at,verifySouthDeweyPedestrians as verify} from '../src/south-dewey-walker-paths.js';
import {SOUTH_MEZZANINE as M} from '../src/south-mezzanine-layout.js';
import {southDeweyWay as Y} from '../src/south-dewey-walk.js';
import {southWalk as W} from '../src/south-terminal-motion.js';

const dir=resolve(process.argv[2]||'../south-dewey-sound-life');mkdirSync(dir,{recursive:true});
const url=pathToFileURL(resolve(process.argv[3]||dir+'/Headway-Boston-South-Station.html')).href;
const b=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',
 args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const intrinsic=verify();assert(intrinsic.errors.length===0&&intrinsic.minPair>2.79&&intrinsic.spatialSamples>26000);
const bench=await build({stdin:{contents:`
import {makeSouthStationSound as make,southAudioField} from '../src/south-station-spatial-audio.js';
window.measureSouthSound=async ()=>{
 const hz=22050,c=new OfflineAudioContext(2,hz*4,hz),device=make(c);
 device.update({x:-8.95,z:56.27,zone:'main-passage',yaw:.783},{fare:{phase:'closed',from:null}});
 device.update({x:-8.95,z:56.27,zone:'main-passage',yaw:.783},{fare:{phase:'opening',from:'unpaid'}});
 device.foot();
 const b=await c.startRendering(),n=b.length,L=b.getChannelData(0),R=b.getChannelData(1);
 let sum=0,max=0,diff=0,finite=0;
 for(let i=0;i<n;i++){
  sum+=(L[i]**2+R[i]**2)*.5;max=Math.max(max,Math.abs(L[i]),Math.abs(R[i]));
  diff+=(L[i]-R[i])**2;if(Number.isFinite(L[i])&&Number.isFinite(R[i]))finite++;
 }
 const to={x:3.4,z:78.2,zone:'dewey-surface',yaw:.77},below={x:0,z:38.5,zone:'main-passage',yaw:.77};
 return {n,finite,max,rms:Math.sqrt(sum/n),stereoDifference:Math.sqrt(diff/n),gates:device.state().gates,
 street:southAudioField(to),room:southAudioField(below)};
};`,resolveDir:resolve('qa'),sourcefile:'south-audio-qa.js'},write:false,bundle:true,format:'iife',target:'es2022'});
try{
 const p=await b.newPage({viewport:{width:950,height:670},offline:true,reducedMotion:'no-preference',
  hasTouch:process.env.SOUTH_TOUCH==='1',isMobile:process.env.SOUTH_TOUCH==='1'}),err=[];
 p.on('pageerror',e=>{err.push(e.message);console.error(e);});p.on('console',e=>{if(e.type()==='error'){err.push(e.text());console.error(e.text());}});
 await p.goto(url+'?qa=1&mezz=1&dewey=1'+(process.env.LIFE_NIGHT?'&night=1':''),{waitUntil:'load',timeout:135000});
 await p.waitForFunction(()=>!!window.terminal,{},{timeout:115000});
 const loaded=await p.evaluate(()=>terminal.walkersReady);assert(loaded);
 async function shot(name){
  const z=await p.evaluate(()=>{terminal.draw();return document.querySelector('canvas').toDataURL('image/jpeg',.93);});
  writeFileSync(dir+'/'+name+'.jpg',Buffer.from(z.split(',')[1],'base64'));
 }
 const start=await p.evaluate(()=>{terminal.draw();return terminal.pedestrians()});
 assert(start.length===(process.env.SOUTH_TOUCH==='1'?4:cast.length)&&start.every(p=>p.ready&&p.nightVisible));
 const hot=await p.evaluate(()=>{terminal.go(27);terminal.draw();return terminal.pedestrians()});
 assert(hot.every((q,i)=>Math.hypot(q.at[0]-start[i].at[0],q.at[2]-start[i].at[2])>.36));
 const place=at(0,.9),q=place.yaw;
 const pos=[place.x-3.05*Math.sin(q)-1.34*Math.cos(q),place.z-3.05*Math.cos(q)+1.34*Math.sin(q)];
 await p.evaluate(a=>terminal.inspect(a),[...pos,'dewey-surface',Math.atan2(place.x-pos[0],pos[1]-place.z),-.02,58]);
 if(!process.env.NO_PICS){
  await shot('walker-on-real-crossing');
  const y=Y.turnDewey,x=W.open;await p.evaluate(a=>terminal.inspect(a),[...y,'dewey-surface',Math.atan2(x[0]-y[0],y[1]-x[1]),.086,57]);
  await shot(process.env.LIFE_NIGHT?'terminal-fixtures-at-dusk':'dewey-terminal-day');
 }
 await p.emulateMedia({reducedMotion:'reduce'});
 const same=await p.evaluate(()=>{terminal.draw();return terminal.pedestrians()});
 const still=await p.evaluate(()=>{terminal.go(70);terminal.draw();return terminal.pedestrians()});
 assert.deepEqual(same.map(p=>p.at),still.map(p=>p.at));
 await p.emulateMedia({reducedMotion:'no-preference'});
 const again=await p.evaluate(()=>{terminal.draw();return terminal.pedestrians()});
 assert.deepEqual(still.map(q=>q.at),again.map(q=>q.at));
 const resume=await p.evaluate(()=>{terminal.go(17);terminal.draw();return terminal.pedestrians()});
 assert(resume.every((q,i)=>Math.hypot(q.at[0]-again[i].at[0],q.at[2]-again[i].at[2])>.24));

 // Interactive output is initially muted. Use actual DOM activation, not
 // autoplay flags, then verify the gate acceptance with normal input.
 await p.evaluate(()=>document.querySelector('aside').style.display='block');
 assert.equal(await p.locator('[data-sound]').getAttribute('aria-pressed'),'false');
 await p.locator('[data-sound]').click();await p.waitForFunction(()=>terminal.audioState().context==='running');
 const before=await p.evaluate(()=>terminal.audioState()),tap=M.gate.world(-.70,-.895);
 await p.evaluate(a=>terminal.inspect(a),[...tap,'main-passage',1.3,0,62]);
 await p.keyboard.press('e');
 const after=await p.evaluate(()=>{terminal.go(20);return terminal.audioState();});
 assert.equal(after.room.gates,before.room.gates+1);
 assert(after.room.field.open<.13&&after.room.field.tileWet>0.2);
 const walkMetrics=await p.evaluate(()=>{terminal.draw();return terminal.metrics();});
 await p.addScriptTag({content:bench.outputFiles[0].text});
 const audio=await p.evaluate(()=>window.measureSouthSound());
 assert(audio.finite===audio.n&&audio.max>0.008&&audio.max<.98&&audio.rms>.001&&audio.stereoDifference>.0003);
 assert.equal(audio.gates,1);assert(audio.street.cut>audio.room.cut*6&&audio.street.open>.95&&audio.room.open<.1);
 await p.locator('[data-sound]').click();assert.equal(await p.locator('[data-sound]').getAttribute('aria-pressed'),'false');
 assert.deepEqual(err,[]);
 const report={walkers:start.length,positionChanges:true,reducedMotionKeepsPosition:true,intrinsic,walkMetrics,audio,offline:true,errors:err};
 writeFileSync(dir+'/life-checks.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await b.close();}
