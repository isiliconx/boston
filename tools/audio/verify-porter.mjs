#!/usr/bin/env node
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {passageAcoustics} from '../../src/passage-acoustics.js';
import {visitProfile} from '../../src/visit-profile.js';
import {stationVisits} from '../../src/station-visits.js';
import network from '../../data/network.json' with {type:'json'};

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,process.env.HEADWAY_AUDIO_QA_DIR||'.tmp/porter-audio');
const fps=24,sampleRate=48000,seconds=27;
const path=network.paths.find(p=>p.id==='Red-3-0'),stop=path.stops.find(s=>s.parentId==='place-portr');
const option=stationVisits(path,stop).find(v=>v.steps.some(e=>e.id==='portr-041'));
const profile=visitProfile(option),{shaft}=profile;
const {d0,d1}=shaft,length=d1+43,span=d1-d0;
// The near positions use the game's actual shaft. Add an inert corridor
// extension only for the explicit out-of-hearing-range probe.
const testProfile={...profile,at:d=>d<=profile.length?profile.at(d):profile.at(profile.length)+(d-profile.length)};

export function frameAt(t,control=false){
 const mid=d0+span*.52;
 let d=0, x=0, pan=0, lane=null, stage='align',foot=0,displacement=0;
 if(t<2)d=d1+35;
 else if(t<7){d=d0+.45}
 else if(t<11){d=mid;x=-2.79;lane=0;stage='ride'}
 else if(t<14.8){d=d1;x=-2.79;lane=0;stage='leave'}
 else if(t<18){d=d1;x=-2.79;lane=2;pan=Math.PI;stage='align'}
 else if(t<21){d=mid;x=-5.31;lane=2;pan=Math.PI;stage='ride'}
 else if(t<23.3){d=d0;x=-2.79;lane=2;pan=Math.PI;stage='cross';foot=1.15;displacement=(t-21)*foot}
 else {d=d1+35}
 const muted=t>=13.1&&t<14.8;
 const field=passageAcoustics({passage:{hall:{length,profile:testProfile},step:d,x,shaftClock:t,flight:{stage,lane,dir:lane===2?-1:1}},pan});
 if(control)delete field.porter;
 return {time:t,view:'platform',tunnel:1,section:'tunnel',route:'Red',station:'Porter',
  trainId:'passage',speed:0,door:0,walkSpeed:foot,stepDistance:displacement,muted,events:[],...field};
}

const run=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(run){
 const frames=Array.from({length:seconds*fps},(_,i)=>frameAt(i/fps));
 await mkdir(out,{recursive:true});
 const render=async(n,f)=>{
  const path=resolve(out,n+'.json'),target=resolve(out,n+'.wav');
  await writeFile(path,JSON.stringify({fps,frames:f}));
  const stats=JSON.parse(execFileSync(process.execPath,[resolve(root,'tools/audio/from-trace.mjs'),path,target],{
   cwd:root,timeout:180000,encoding:'utf8'}));
  assert.equal(stats.networkCalls,0);assert.deepEqual(stats.warnings,[]);
  assert.ok(stats.maxFrameErrorMs<=128/sampleRate*1000);
  assert.equal(stats.exportGain,1);assert.ok(stats.peakDbFS<-14);
  return {stats,pcm:await readFile(target)};
 };
 const quiet=await render('room-only',frames.map((_,i)=>frameAt(i/fps,true)));
 const active=await render('porter-room',frames);
 // Remove the same diffuse station bed, leaving only what Porter adds. Use
 // stereo RMS plus smooth low-band RMS rather than a spectral snapshot.
 function window(a,b,delta=true){
  const start=Math.floor(a*sampleRate),end=Math.floor(b*sampleRate);
  let l=0,r=0,peak=0,low=0,fL=0,fR=0;
  const coef=1-Math.exp(-2*Math.PI*126/sampleRate);
  for(let i=start;i<end;i++){
   const off=44+i*6;
   const pcm=(o)=>(active.pcm.readIntLE(off+o,3)-(delta?quiet.pcm.readIntLE(off+o,3):0))/8388608;
   const L=pcm(0),R=pcm(3);
   fL+=(L-fL)*coef;fR+=(R-fR)*coef;
   low+=(fL*fL+fR*fR)*.5;
   l+=L*L;r+=R*R;peak=Math.max(peak,Math.abs(L),Math.abs(R));
  }
  const db=x=>20*Math.log10(Math.max(1e-12,x));
  return {left:db(Math.sqrt(l/(end-start))),right:db(Math.sqrt(r/(end-start))),
   rms:db(Math.sqrt((l+r)/(2*(end-start)))),low:db(Math.sqrt(low/(end-start))),peak:db(peak)};
 }
 const measured={
  far:window(.7,1.8),approach:window(3.2,6.9),riding:window(7.9,10.9),top:window(11.65,12.95),
  muted:window(14.05,14.7,false),turn:window(16,17.9),down:window(19,20.9),
  footsteps:window(21.8,23.2,false),left:window(25.4,26.9)
 };
 console.log(JSON.stringify({measured,peak:active.stats.peakDbFS,network:active.stats.networkCalls,clock:active.stats.maxFrameErrorMs},null,2));
 const p=measured;
 assert.ok(p.approach.left>p.approach.right+2);
 assert.ok(p.riding.rms>-49&&p.riding.rms<-29);
 assert.ok(p.top.low>p.riding.low+3.5);
 assert.ok(p.top.left>p.top.right+1);
 assert.ok(p.turn.right>p.turn.left+1);
 assert.ok(Math.abs(p.riding.rms-p.down.rms)<3.8);
 assert.ok(p.footsteps.peak>-32);
 assert.ok(p.far.peak<-95&&p.left.peak<-95);
 assert.ok(p.muted.peak<-125);
}
