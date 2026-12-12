import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Driver} from '../../src/driver.js';
import {wiperEnvelope} from '../../src/audio-wipers.js';

assert.equal(wiperEnvelope(0,0,0,0,.04),null);
assert.equal(wiperEnvelope(.49,.51,1,0,.04).turn,true);
assert.equal(wiperEnvelope(.98,0,2,.8,.04).park,true);
assert.equal(wiperEnvelope(.98,0,0,.05,.04).park,true);
assert.equal(wiperEnvelope(.98,0,0,.8,.04).park,false);
assert.equal(wiperEnvelope(.98,.02,1,.8,.04).park,false);
assert.equal(wiperEnvelope(.4,.19,0,0,.04),null);
assert.equal(wiperEnvelope(.8,.802,0,0,0),null);

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,'qa/audio/wipers');
const fps=48,rate=48000,total=19;
const d=new Driver({lever:0,interlock:false});
let parks=[],turns=[];
const frames=Array.from({length:total*fps},(_,i)=>{
 const time=i/fps;
 const wet=time>=1.8&&time<8||time>=14&&time<16||time>=17? .82:0;
 const view=time>=14&&time<16?'passenger':'cab';
 const paused=time>=17.6;
 d.wipers=time<5.6?0:time<8?2:time<12?1:time<16?2:1;
 const old=d.wiperPhase;
 d.advance(time,wet);
 const phase=d.wiperPhase;
 if(old>.70&&phase===0&&d.wipers===2)parks.push(time);
 if(old<.5&&phase>=.5)turns.push(time);
 return {time,route:'Orange',variant:'orange',view,trainId:'wiper-01',speed:0,acceleration:0,door:0,tunnel:0,
    wet,windshieldRain:wet,wiperMode:d.wipers,wiperPhase:phase,gear:'F',paused};
});
assert.equal(parks.length,2);
assert.ok(turns.length>=7);
await mkdir(out,{recursive:true});
const cli=resolve(root,'tools/audio/from-trace.mjs');
async function render(key,states){
 const trace=resolve(out,key+'.json'),wav=resolve(out,key+'.wav');
 await writeFile(trace,JSON.stringify({fps,frames:states}));
 const report=JSON.parse(execFileSync(process.execPath,[cli,trace,wav],{cwd:root,encoding:'utf8',timeout:180000}));
 assert.equal(report.networkCalls,0);
 assert.equal(report.warnings.length,0);
 return await readFile(wav);
}
const actual=await render('cab',frames);
const noSweep=await render('without-blade',frames.map(x=>({...x,wiperPhase:0})));
const noGlass=await render('without-glass',frames.map(x=>({...x,wiperPhase:0,windshieldRain:0})));
function level(a,b,from,to){
 let p=0,max=0,count=0;
 for(let t=Math.round(from*rate);t<Math.round(to*rate);t++)for(let stereo=0;stereo<2;stereo++){
  const j=44+(t*2+stereo)*3,v=(a.readIntLE(j,3)-(b?b.readIntLE(j,3):0))/8388608;
  max=Math.max(max,Math.abs(v));p+=v*v;count++;
 }
 return {peakDb:20*Math.log10(Math.max(1e-12,max)),rmsDb:20*Math.log10(Math.max(1e-12,Math.sqrt(p/count)))};
}
const measurements={
  dryAuto:level(actual,noSweep,.4,1.65),
  wetAuto:level(actual,noSweep,2.1,5.5),
  offWhileReturning:level(actual,noSweep,5.92,6.16),
  wetParkImpact:level(actual,noSweep,parks[0]-.012,parks[0]+.115),
  wetParkComparedWindow:level(actual,noSweep,parks[0]-.20,parks[0]-.115),
  wetParked:level(actual,noSweep,7.18,7.87),
  wetGlass:level(noSweep,noGlass,7.12,7.89),
  dryOn:level(actual,noSweep,8.5,11.9),
  dryParkImpact:level(actual,noSweep,parks[1]-.012,parks[1]+.115),
  dryOff:level(actual,noSweep,13.35,13.92),
  passenger:level(actual,noGlass,14.55,15.90),
  paused:level(actual,null,18.1,18.95)
};
console.log(JSON.stringify({parks,turns,measurements},null,2));
for(const name of ['dryAuto','wetParked','dryOff','passenger','paused'])assert.ok(measurements[name].rmsDb<-90&&measurements[name].peakDb<-74,name);
for(const name of ['wetAuto','offWhileReturning','wetParkImpact','dryOn','dryParkImpact'])assert.ok(measurements[name].peakDb>-44,name);
assert.ok(measurements.wetParkImpact.peakDb>measurements.wetParkComparedWindow.peakDb+2);
assert.ok(measurements.wetGlass.rmsDb>-64&&measurements.wetGlass.rmsDb<-37);
