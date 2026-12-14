#!/usr/bin/env node
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,'qa/audio/platform-life');
const fps=24,rate=48000,total=25;
const frames=Array.from({length:total*fps},(_,i)=>{
  const time=i/fps,delta=113-12*time;
  const st={time,route:'Orange',variant:'orange1400',view:'platform',station:'North Station',door:0,tunnel:1,wet:0,
    section:'tunnel',trainId:'qa-1',speed:12,curve:0,trainDistance:Math.hypot(5,delta),trainPan:Math.tanh(delta/28),trainRadialVelocity:12*delta/Math.hypot(5,delta),
    acceleration:0,walkSpeed:0,crowd:.72,events:[],controls:[]};
  if(time<4)Object.assign(st,{trainDistance:110,trainPan:0,trainRadialVelocity:0,speed:0});
  if(time>=1.8&&time<4)Object.assign(st,{walkSpeed:1.75,surface:'tile'});
  if(i===112)st.events.push({kind:'platformApproach',headsign:'Oak Grove'});
  if(time>=13){
    Object.assign(st,{view:'cab',trainId:'qa-2',door:0,speed:0,gear:'F',throttle:0,trainDistance:0,trainRadialVelocity:0,trainPan:0});
    if(i===321)st.controls.push({kind:'switch'});
    if(i===338)st.controls.push({kind:'horn',on:true});
    if(i===360)st.controls.push({kind:'horn',on:false});
    if(i===393)st.controls.push({kind:'compressor',duration:2});
    if(time>=18&&time<19.8)Object.assign(st,{view:'passenger',walkSpeed:1.6,surface:'rubber'});
    if(time>=20)Object.assign(st,{route:'Mattapan',variant:'pcc',tunnel:0,section:'surface',trainId:'qa-3'});
    if(i===487)st.controls.push({kind:'bell'});
    if(i===497)st.events.push({kind:'arrive',station:'Milton',headsign:'Mattapan'});
    if(time>=22.1)st.paused=true;
    if(i===537)st.controls.push({kind:'horn'});
    if(i===550)st.events.push({kind:'arrive',station:'Milton',headsign:'Mattapan'});
  }
  return st;
});
await mkdir(out,{recursive:true});
async function render(input,suffix=''){
  const trace=resolve(out,'trace'+suffix+'.json'), wav=resolve(out,'ride'+suffix+'.wav');
  await writeFile(trace,JSON.stringify({fps,frames:input}));
  const report=JSON.parse(execFileSync(process.execPath,[resolve(root,'tools/audio/from-trace.mjs'),trace,wav],
    {cwd:root,encoding:'utf8',timeout:180000}));
  assert.equal(report.warnings.length,0);
  assert.equal(report.networkCalls,0);
  assert.ok(report.maxFrameErrorMs<=128/rate*1000);
  return {report,pcm:await readFile(wav)};
}
const {pcm,report}=await render(frames);
// Only remove the platform voice, keeping the entire 25-second trajectory
// and every control. The longer edge warning overlaps the leftward pass;
// a fixed loudspeaker is not evidence about direction of train movement.
const dry=await render(frames.map(f=>({...f,events:f.events.filter(e=>e.kind!=='platformApproach')})),'-no-platform-pa');
assert.deepEqual(dry.report.controls,report.controls);
assert.deepEqual(dry.report.events,report.events.filter(e=>e.kind!=='platformApproach'));
assert.equal(dry.pcm.length,pcm.length);
assert.equal(dry.report.exportGain,report.exportGain);
assert.deepEqual(report.controls.map(s=>s.accepted),[true,true,true,true,true,false]);
assert.deepEqual(report.events.map(s=>s.accepted),[true,true,false]);

function windowStats(start,stop,source=pcm){
  let L=0,R=0,peak=0;
  const n=Math.round(stop*rate)-Math.round(start*rate);
  for(let i=Math.round(start*rate);i<Math.round(stop*rate);i++){
    const byte=44+i*6,l=source.readIntLE(byte,3)/8388608,r=source.readIntLE(byte+3,3)/8388608;
    L+=l*l;R+=r*r;peak=Math.max(peak,Math.abs(l),Math.abs(r));
  }
  const db=x=>20*Math.log10(Math.max(1e-12,x));
  return{leftDb:db(Math.sqrt(L/n)),rightDb:db(Math.sqrt(R/n)),rmsDb:db(Math.sqrt((L+R)/(n*2))),peakDb:db(peak)};
}
const windows={
  stillPlatform:windowStats(.7,1.64),
  platformSteps:windowStats(2,3.98),
  beforeCall:windowStats(0.5,4.6),beforeCallControl:windowStats(0.5,4.6,dry.pcm),
  passingNear:windowStats(8.7,9.93),
  withVoiceRight:windowStats(7.5,8.5),
  withVoiceLeft:windowStats(10.33,11.33),
  voiceStart:windowStats(4.95,5.95),voiceStartControl:windowStats(4.95,5.95,dry.pcm),
  noVoicePassing:windowStats(8.7,9.93,dry.pcm),
  nearRight:windowStats(7.5,8.5,dry.pcm),
  nearLeft:windowStats(10.33,11.33,dry.pcm),
  switchHit:windowStats(13.38,13.54),
  hornOn:windowStats(14.26,14.83),
  hornOff:windowStats(15.6,16.23),
  compressor:windowStats(16.76,17.72),
  passengerSteps:windowStats(18.23,19.7),
  bell:windowStats(20.37,20.64),
  paused:windowStats(22.7,24.96)
};
assert.ok(windows.platformSteps.rmsDb>windows.stillPlatform.rmsDb+2,JSON.stringify(windows));
assert.ok(windows.passingNear.rmsDb>windows.stillPlatform.rmsDb+6,JSON.stringify(windows));
assert.ok(Math.abs(windows.beforeCall.rmsDb-windows.beforeCallControl.rmsDb)<.1,JSON.stringify(windows));
assert.ok(windows.voiceStart.rmsDb>windows.voiceStartControl.rmsDb+3,JSON.stringify(windows));
assert.ok(windows.noVoicePassing.rmsDb>windows.stillPlatform.rmsDb+6,JSON.stringify(windows));
assert.ok(windows.nearRight.rightDb>windows.nearRight.leftDb+1);
assert.ok(windows.nearLeft.leftDb>windows.nearLeft.rightDb+1);
assert.ok(windows.hornOn.rmsDb>windows.hornOff.rmsDb+17,JSON.stringify(windows));
assert.ok(windows.compressor.rmsDb>windows.hornOff.rmsDb+12,JSON.stringify(windows));
assert.ok(windows.passengerSteps.rmsDb>windows.hornOff.rmsDb+7,JSON.stringify(windows));
assert.ok(windows.bell.peakDb>-24);
assert.ok(windows.paused.peakDb<-85);
assert.ok(report.peakDbFS<=-.99);
const verified={...report,windows,controlWithoutPlatformPA:dry.report};
await writeFile(resolve(out,'report.json'),JSON.stringify(verified,null,2)+'\n');
console.log(JSON.stringify(verified,null,2));
