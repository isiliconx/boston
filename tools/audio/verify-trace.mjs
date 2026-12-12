#!/usr/bin/env node
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,'qa/audio');
const fps=24,rate=48000,n=360;
const frames=[];
for(let i=0;i<n;i++){
  const time=i/fps;
  const r={route:'Orange',variant:'orange',station:'North Station',view:'passenger',door:0,side:-1,
    speed:0,acceleration:0,curve:0,tunnel:1,wet:0,nearby:[],trainId:'orange-1710',section:'tunnel',
    muted:time<.5||time>=14,time,events:[]};
  if(i>=24&&i<114){
    r.door=Math.min(1,(i-23)/18);
    if(i<37)r.doorCommand='open';
    if(i===37)r.events.push({kind:'arrive',headsign:'Oak Grove'});
  }else if(i>=114&&i<156){
    r.door=Math.max(0,1-(i-118)/12);r.doorCommand='close';
    if(i>129){r.speed=(i-129)/24*4.2;r.acceleration=1.08}
    if(i===140)r.events.push({kind:'depart',station:'Community College',headsign:'Oak Grove',side:-1});
  }else if(i>=156&&i<246){
    const along=27-(i-184)*.8;
    Object.assign(r,{route:'Green-C',variant:'type8',station:'Boylston',trainId:'green-3842',
      speed:i<217?9.2:Math.max(.08,(248-i)*.3),acceleration:i<217?.08:-1.16,curve:i>=192?.047:0,side:1,
      nearby:[{id:'green-opposed',route:'Green-E',variant:'type7',distance:Math.hypot(4.34,along),pan:-4.34/Math.hypot(4.34,along),speed:10,radialVelocity:-20*along/Math.hypot(4.34,along)}]});
    if(i===161)r.events.push({kind:'approach',headsign:'Cleveland Circle'});
  }else if(i>=246){
    Object.assign(r,{route:'Mattapan',variant:'pcc',station:'Milton',view:'cab',speed:0,
      curve:.007,tunnel:0,wet:.8,trainId:'pcc-3260',section:'surface',side:1});
    if(i===249)r.events.push({kind:'arrive',headsign:'Mattapan'});
    if(i===331)r.events.push({kind:'depart',station:'Central Avenue',headsign:'Mattapan'});
  }
  frames.push(r);
}

await mkdir(out,{recursive:true});
await writeFile(resolve(out,'sync-trace.synthetic.json'),JSON.stringify({fps,frames}));
const cli=resolve(root,'tools/audio/from-trace.mjs');
const trace=resolve(out,'sync-trace.synthetic.json');
const target=resolve(out,'sync-render.synthetic.wav');
const result=JSON.parse(execFileSync(process.execPath,[cli,trace,target],{cwd:root,encoding:'utf8',timeout:180000}));
assert.equal(result.duration,n/fps);
assert.equal(result.sampleCount,rate*n/fps);
assert.equal(result.frames,n);
assert.equal(result.channels,2);
assert.equal(result.networkCalls,0);
assert.ok(result.maxFrameErrorMs<=128/rate*1000);
assert.equal(result.events.length,5);
assert.ok(result.events.every(e=>e.accepted),JSON.stringify(result.events));
assert.ok(result.peakDbFS<=-.99&&result.peakDbFS>-15,JSON.stringify(result));
for(const e of result.events)assert.ok(Math.abs(e.videoTime-e.audioTime)<.0027);

const wav=await readFile(target);
assert.equal(wav.length,44+result.sampleCount*6);
assert.equal(wav.toString('ascii',0,4),'RIFF');
assert.equal(wav.toString('ascii',8,12),'WAVE');
assert.equal(wav.readUInt32LE(24),rate);
assert.equal(wav.readUInt16LE(34),24);

const rms=(t,e)=>{
  const first=Math.round(t*rate),end=Math.round(e*rate);
  let sum=0;
  for(let i=first;i<end;i++){
    const j=44+6*i,l=wav.readIntLE(j,3)/2**23,r=wav.readIntLE(j+3,3)/2**23;
    sum+=l*l+r*r;
  }
  return Math.sqrt(sum/(end-first)/2);
};
assert.equal(rms(.035,.40),0);
assert.ok(rms(1.12,1.49)>rms(.70,.96)*2);
assert.ok(rms(2.0,2.55)>.035);
assert.ok(rms(8.5,9.0)>rms(7.5,7.84));
assert.ok(rms(14.85,14.98)<.0003);
const metrics={...result,quietBeforeChime:rms(.7,.96),chime:rms(1.12,1.49),quietMutedAfter:rms(14.85,14.98)};
await writeFile(resolve(out,'sync-test.synthetic.json'),JSON.stringify(metrics,null,2)+'\n');
console.log(JSON.stringify(metrics,null,2));
