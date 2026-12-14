#!/usr/bin/env node
// Compare the shipped WebAudio graph against the exact same train with speech
// disabled. Source WAVs and voice models are never used in the player.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createPassengerTalkPlan,passengerTalkField} from '../../src/passenger-talk.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,process.env.HEADWAY_AUDIO_QA_DIR||'qa/audio/passenger-voices');
const fps=24,sampleRate=48000,seconds=46;
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
const circle=[{id:1,x:-1.44,y:0,z:0,distance:1.44,pan:-1},
 {id:2,x:1.77,y:0,z:.89,distance:1.98,pan:1.77/1.98}];
const frames=Array.from({length:fps*seconds},(_,i)=>{
 const time=i/fps,go=Math.max(0,Math.min(1,(time-8)/13));
 const candidates=time>=32?[]:circle;
 return {route:'Red',variant:'red19',station:'Kendall/MIT',view:time>=33?'platform':'passenger',
  section:'tunnel',tunnel:1,trainId:'crowded-kendall',door:0,muted:time>=42,time,
  speed:go*12.8,acceleration:time>=8&&time<21?12.8/13:0,
  murmur:{level:.63,pan:.18,talk:{car:'1439',candidates}},
  ...(i===24*13?{events:[{kind:'approach',station:'Central',headsign:'Alewife',side:1}]}:{})
 };
});
await mkdir(out,{recursive:true});
async function render(name,list){
 const trace=resolve(out,name+'.json'),target=resolve(out,name+'.wav');
 await writeFile(trace,JSON.stringify({fps,frames:list}));
 const report=JSON.parse(execFileSync(process.execPath,[resolve(root,'tools/audio/from-trace.mjs'),trace,target],
  {cwd:root,encoding:'utf8',timeout:210000,maxBuffer:1024*1024}));
 assert.deepEqual(report.warnings,[]);
 assert.equal(report.networkCalls,0);assert.equal(report.exportGain,1);
 assert.equal(report.maxFrameErrorMs<=128/sampleRate*1e3,true);
 assert.equal(report.channels,2);
 return {report,pcm:await readFile(target)};
}
const standard=await render('occupied-cabin',frames);
const quiet=await render('no-dialogue',frames.map(({murmur,...f})=>({...f,murmur:{level:murmur.level,pan:murmur.pan}})));
const opposed=await render('facing-the-other-way',frames.map(({murmur,...f})=>({...f,murmur:{
 ...murmur,talk:{...murmur.talk,candidates:murmur.talk.candidates.map(x=>({...x,pan:-x.pan}))}}})));
const db=x=>20*Math.log10(Math.max(x,1e-12));
function level(capture,from,to,relative=null){
 const a=Math.floor(from*sampleRate),b=Math.floor(to*sampleRate);
 let fan=[0,0],peak=0;
 for(let i=a;i<b;i++)for(let ch=0;ch<2;ch++){
  const addr=44+i*6+ch*3;
  const value=(capture.readIntLE(addr,3)-(relative?.readIntLE(addr,3)??0))/8388608;
  fan[ch]+=value*value;peak=Math.max(peak,Math.abs(value));
 }
 return {left:db(Math.sqrt(fan[0]/(b-a))),right:db(Math.sqrt(fan[1]/(b-a))),
  rms:db(Math.sqrt((fan[0]+fan[1])/((b-a)*2))),peak:db(peak)};
}
// Same deterministic startup clock as audio.js.
const plan=createPassengerTalkPlan(random(1835885));
const lines=[];
for(const f of frames.slice(0,12*fps)){
 const line=plan.step(f.time,passengerTalkField(f));
 if(line){lines.push({...line,t:f.time});plan.delay(1/fps+.012)}
}
assert.ok(lines.length>=2);
const [lead,answer]=lines;
const m=standard.pcm,q=quiet.pcm,o=opposed.pcm;
const windows={
 before:level(m,.8,2.5,q),
 first:level(m,lead.t+.18,lead.t+lead.length-.075,q),
 firstOpposed:level(o,lead.t+.18,lead.t+lead.length-.075,q),
 reply:level(m,answer.t+.15,answer.t+answer.length-.045,q),
 replyOpposed:level(o,answer.t+.15,answer.t+answer.length-.045,q),
 trackMix:level(q,lead.t+.18,lead.t+lead.length-.075),
 announced:level(m,14,15.5,q),
 removed:level(m,36,39,q),muted:level(m,43.5,45.5)
};
const flank=x=>x.left-x.right;
assert.ok(windows.before.rms<-110);
assert.ok(windows.first.rms>-40&&windows.reply.rms>-42,JSON.stringify(windows));
assert.ok((windows.first.rms-windows.trackMix.rms)<10,'Dialogue should not drown out all mechanical sound.');
assert.ok(Math.sign(flank(windows.first))!==Math.sign(flank(windows.reply)),JSON.stringify(windows));
assert.ok(flank(windows.first)*flank(windows.firstOpposed)<-16&&flank(windows.reply)*flank(windows.replyOpposed)<-16);
assert.ok(windows.announced.rms<-62,JSON.stringify(windows));
assert.ok(windows.removed.rms<-95&&windows.muted.peak<-105);
assert.ok(standard.report.events.some(e=>e.kind==='approach'&&e.accepted));
const receipt={windows,first:{lead,answer},peakDbFS:standard.report.peakDbFS,
 rmsDbFS:standard.report.rmsDbFS,report:standard.report};
await writeFile(resolve(out,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt,null,2));
