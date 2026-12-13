#!/usr/bin/env node
// Render a timed service fixture through the same passing-stock audio graph
// as the game. The second take has identical room tone, without visible stock.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {passageAcoustics} from '../../src/passage-acoustics.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,process.env.HEADWAY_AUDIO_QA_DIR||'qa/audio/passage');
const fps=24,sampleRate=48000,seconds=20;
const run={vehicle:{id:'qa-red-1902'},path:{route:'Red'},live:true};
const train={total:125,fleet:'red19'};
const passage={hall:{length:25,profile:{pieceAt:d=>({risers:d>4&&d<14?12:0}),at:d=>d}},
 option:{},approach:{landing:{d:100,x:2}}};
const frames=Array.from({length:fps*seconds},(_,i)=>{
 const now=i/fps;
 // Depart through a stop while the rider climbs. The consist is long enough
 // that the last car is still alongside the landing as the rider moves away.
 const pull=Math.max(0,now-1.2);
 // A second still-visible live consist intentionally goes stale at t=13.
 const approaching=now<11&&now>7;
 // 45s boundary exactly at t=13; source is then kept in this fixture just as
 // a delayed rendering layer might keep a visible vehicle. The helper drops it.
 const incoming={train,info:{phase:'approach',mode:'live',visible:now>=9,
  path:run.path,vehicle:{id:'qa-late-feed',updated:-32},d:100,speed:8.4}};
 const state=passageAcoustics({passage:{...passage,step:now<9?Math.min(18,Math.max(0,(now-2)*2.3)):
   Math.max(1.7,16.1-(now-9)*4.7),x:0},
  run:{...run,liveReportAge:pull,d:100+pull**2*.72,speed:pull*1.15,ended:now>=10.4},
  train,incoming,stop:{d:100},now,pan:approaching?Math.PI*.5:-Math.PI*.5});
 return {route:'Red',variant:'red19',station:'Park Street',view:'platform',
  section:'tunnel',tunnel:1,trainId:'passage',speed:0,door:0,acceleration:0,
  muted:now>=17.8,time:now,...state};
});
assert.equal(frames[0].nearby.length,0);
assert.equal(frames[2*fps].nearby[0].id,run.vehicle.id);
assert.deepEqual(frames[12*fps].nearby.map(x=>x.id),['qa-late-feed']);
assert.equal(frames[13*fps].nearby.length,0);

await mkdir(out,{recursive:true});
const render=async(n,f)=>{
 const trace=resolve(out,n+'.json'),target=resolve(out,n+'.wav');
 await writeFile(trace,JSON.stringify({fps,frames:f}));
 const report=JSON.parse(execFileSync(process.execPath,[resolve(root,'tools/audio/from-trace.mjs'),trace,target],{
  cwd:root,encoding:'utf8',timeout:180000}));
 assert.equal(report.networkCalls,0);assert.deepEqual(report.warnings,[]);
 assert.ok(report.maxFrameErrorMs<=128/sampleRate*1000);
 assert.equal(report.exportGain,1);
 return {report,pcm:await readFile(target)};
};
const control=await render('room-only',frames.map(f=>({...f,nearby:[]})));
const ride=await render('platform-opening',frames);
function windowRms(start,end,diff=false){
 const a=Math.ceil(start*sampleRate),b=Math.floor(end*sampleRate);
 let l=0,r=0,peak=0;
 for(let i=a;i<b;i++){
  const offset=44+i*6;
  const raw=(o)=>(ride.pcm.readIntLE(offset+o,3)-(diff?control.pcm.readIntLE(offset+o,3):0))/8388608;
  const ll=raw(0),rr=raw(3);
  l+=ll*ll;r+=rr*rr;peak=Math.max(peak,Math.abs(ll),Math.abs(rr));
 }
 const db=x=>20*Math.log10(Math.max(1e-12,x));
 return {left:db(Math.sqrt(l/(b-a))),right:db(Math.sqrt(r/(b-a))),
  rms:db(Math.sqrt((l+r)/((b-a)*2))),peak:db(peak)};
}
const measured={
 early:windowRms(.5,1,true),departure:windowRms(3.05,4.22,true),deep:windowRms(7.8,8.8,true),
 back:windowRms(11.84,12.88,true),stale:windowRms(14.3,17,true),muted:windowRms(18.7,19.9)
};
assert.ok(measured.early.rms<-105);
assert.ok(measured.departure.rms>-48);
assert.ok(measured.deep.rms<measured.departure.rms-7);
assert.ok(measured.back.right>measured.back.left+5);
assert.ok(measured.back.rms>measured.deep.rms+13);
assert.ok(measured.stale.rms<-95);
assert.ok(measured.muted.peak<-93);
console.log(JSON.stringify({...ride.report,measured},null,2));
