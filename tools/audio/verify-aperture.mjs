#!/usr/bin/env node
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,process.env.HEADWAY_AUDIO_QA_DIR||'qa/audio/aperture');
const fps=24,rate=48000,duration=29;
const frames=Array.from({length:duration*fps},(_,i)=>{
  const time=i/fps;
  const f={time,route:'Blue',variant:'blue',station:'State',trainId:'qa-aperture',gear:'F',view:'passenger',
    speed:0,acceleration:0,curve:0,side:0,tunnel:1,wet:0,section:'tunnel',door:0,events:[]};
  if(time>=2.6667){
    f.door=Math.min(1,(time-2.6667)/1.25,Math.max(0,(25.2-time)/1.4));
    f.doorCommand=time<23.8?'open':'close';
    f.doorDistance=time>=12&&time<16?10:1;
    f.doorPan=(time<8?-1:time<12?1:time<16?-1:0)*.88;
  }
  if(time>=17&&time<21.5){f.view='platform';f.trainDistance=4;f.trainPan=-.15;f.crowd=.48;}
  if(i===436)f.events.push({kind:'platformApproach',headsign:'Wonderland'});
  if(i===520)f.events.push({kind:'arrive',headsign:'Wonderland'});
  if(time>=25.4)f.doorCommand='';
  if(time>=27.4)f.paused=true;
  return f;
});
await mkdir(out,{recursive:true});
const trace=resolve(out,'trace.json'),target=resolve(out,'ride.wav');
await writeFile(trace,JSON.stringify({fps,frames}));
const report=JSON.parse(execFileSync(process.execPath,[resolve(root,'tools/audio/from-trace.mjs'),trace,target],{
  cwd:root,encoding:'utf8',timeout:180000
}));
assert.equal(report.networkCalls,0);
assert.equal(report.warnings.length,0);
assert.ok(report.maxFrameErrorMs<=128/rate*1000);
assert.equal(report.events.length,2);
assert.ok(report.events.every(e=>e.accepted));
assert.ok(report.peakDbFS<-.99&&report.exportGain>.94);
const pcm=await readFile(target);
function windows(w){
 const stats=(start,end)=>{
  let left=0,right=0,peak=0;
  const a=Math.round(rate*start),b=Math.round(rate*end);
  const db=x=>20*Math.log10(Math.max(1e-12,x));
  for(let k=a;k<b;k++){
   const l=w.readIntLE(44+k*6,3)/8388608,r=w.readIntLE(47+k*6,3)/8388608;
   left+=l*l;right+=r*r;peak=Math.max(peak,Math.abs(l),Math.abs(r));
  }
  return {leftDb:db(Math.sqrt(left/(b-a))),rightDb:db(Math.sqrt(right/(b-a))),
    rmsDb:db(Math.sqrt((left+right)/((b-a)*2))),peakDb:db(peak)};
 };
 return {
  sealed:stats(.65,2.44),openLeft:stats(5.05,7.60),openRight:stats(9.42,11.68),
  farDoor:stats(13.10,15.44),platformPA:stats(18.86,20.65),onboardPA:stats(22.17,23.69),
  closed:stats(26.4,27.18),paused:stats(28.32,28.94)
 };
}
const a=windows(pcm);
assert.ok(a.openLeft.leftDb>a.openLeft.rightDb+3,JSON.stringify(a));
assert.ok(a.openRight.rightDb>a.openRight.leftDb+3,JSON.stringify(a));
assert.ok(a.openLeft.rmsDb>a.farDoor.rmsDb+5,JSON.stringify(a));
assert.ok(a.openRight.rmsDb>a.sealed.rmsDb+9,JSON.stringify(a));
assert.ok(a.openRight.rmsDb>a.closed.rmsDb+7,JSON.stringify(a));
assert.ok(a.platformPA.peakDb>-25&&a.onboardPA.peakDb>-25,JSON.stringify(a));
assert.ok(a.paused.peakDb<-85);
const results={...report,windows:a};
await writeFile(resolve(out,'report.json'),JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify(results,null,2));
