#!/usr/bin/env node
// Live AudioContext, not OfflineAudioContext, with production graph and source
// controls stepped by a jittery foreground renderer. Audio is captured by a
// worklet after the production limiter; no microphones or network source.
import assert from 'node:assert/strict';
import {mkdir,writeFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {frameAt} from './verify-porter.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,process.env.HEADWAY_AUDIO_QA_DIR||'.tmp/porter-audio');
await mkdir(out,{recursive:true});

const asset=await build({stdin:{contents:'import {createAudio} from "./src/audio.js";window.createAudio=createAudio;',
 resolveDir:root},bundle:true,write:false,minify:true,format:'iife'});
let executablePath=process.env.CHROMIUM;
if(!executablePath)try{await access('/tmp/chromium');executablePath='/tmp/chromium'}catch{}
const browser=await chromium.launch({executablePath,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
try{
 const page=await browser.newPage({offline:true});
 const fixture='https://porter-audio.test/';
 await page.route(fixture,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><button>Start local Web Audio check</button>'}));
 const errors=[],network=[];
 page.on('request',r=>{if(/^https?:/.test(r.url())&&r.url()!==fixture)network.push(r.url())});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(fixture);
 await page.addScriptTag({content:asset.outputFiles[0].text});
 const clips=Array.from({length:1632},(_,i)=>frameAt(i/60));
 const promise=page.evaluate(clips=>new Promise((done,fail)=>{
  document.querySelector('button').onclick=async()=>{
   let c;
   try{
    c=new AudioContext({sampleRate:24000,latencyHint:'interactive'});
    await c.resume();
    const module=new Blob([`
     class Meter extends AudioWorkletProcessor {
      constructor(){
       super();this.l=this.r=this.p=this.count=0;
      }
      process(input){
       const [L,R]=input[0], block=L?.length||128;
       for(let i=0;i<block;i++){
        const l=L?.[i]||0,r=(R??L)?.[i]||0;
        this.p=Math.max(this.p,Math.abs(l),Math.abs(r));this.l+=l*l;this.r+=r*r;
       }
       this.count+=block;
       if(this.count>=2400){
        this.port.postMessage({end:currentTime+block/sampleRate,
         l:this.l,r:this.r,peak:this.p,n:this.count});
        this.l=this.r=this.p=this.count=0;
       }
       return true;
      }
     }
     registerProcessor('test-meter',Meter);
    `],{type:'text/javascript'});
    const url=URL.createObjectURL(module);
    await c.audioWorklet.addModule(url);URL.revokeObjectURL(url);
    const spy=new AudioWorkletNode(c,'test-meter',{channelCount:2,numberOfInputs:1,numberOfOutputs:1});
    // Keep the meter's callback alive through game disposal for the zero
    // test; Chromium can suspend an unconnected worklet's render cycles.
    const anchor=c.createConstantSource(),zero=c.createGain();
    zero.gain.value=0;anchor.connect(zero).connect(spy);spy.connect(c.destination);anchor.start();
    const blocks=[];spy.port.onmessage=e=>blocks.push(e.data);
    const audio=window.createAudio({context:c,destination:spy});
    if(!await audio.resume()||!await audio.preload())throw Error('Web Audio graph is not ready.');
    const start=c.currentTime,cost=[];
    const cadence=[16,19,29,33,17,16,52,18,121,12,43];
    for(let i=0;c.currentTime-start<27;i++){
     const t=c.currentTime-start;
     const state=clips[Math.min(clips.length-1,Math.floor(t*60))];
     const from=performance.now();audio.update({...state,time:t});
     cost.push(performance.now()-from);
     await new Promise(r=>setTimeout(r,cadence[i%cadence.length]));
    }
    audio.dispose();
    await new Promise(r=>setTimeout(r,760));
    const response={sampleRate:c.sampleRate,start,blocks,state:c.state,cost};
    anchor.stop();anchor.disconnect();zero.disconnect();spy.port.close();spy.disconnect();await c.close();
    done(response);
   }catch(e){await c?.close?.().catch(()=>{});fail(e)}
  };
 }),clips);
 await page.click('button');
 const signal=await promise;
 assert.equal(signal.state,'running');
 assert.equal(signal.sampleRate,24000);
 assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
 const db=x=>20*Math.log10(Math.max(x,1e-12));
 function between(from,to){
  const rec=signal.blocks.filter(b=>b.end-signal.start>=from+.13&&b.end-signal.start<=to);
  const n=rec.reduce((a,b)=>a+b.n,0);
  assert.ok(n>4000,'Need real captured audio, not a stopped callback');
  return {peak:db(Math.max(...rec.map(b=>b.peak))),
   left:db(Math.sqrt(rec.reduce((a,b)=>a+b.l,0)/n)),
   right:db(Math.sqrt(rec.reduce((a,b)=>a+b.r,0)/n))};
 }
 const data={far:between(.6,1.9),ascent:between(8,10.75),top:between(11.7,13),
  muted:between(13.85,14.76),returning:between(16,17.8),disconnected:between(27.27,27.71),
  maxUpdateMs:Math.max(...signal.cost),updates:signal.cost.length,
  medianUpdateMs:signal.cost.slice().sort((a,b)=>a-b)[Math.floor(signal.cost.length*.5)]};
 console.log(JSON.stringify(data,null,2));
 assert.ok(data.ascent.peak>-43);
 assert.ok(data.top.left>data.far.left+3);
 assert.ok(data.returning.right>data.returning.left+.5);
 assert.ok(data.muted.peak<-90&&data.disconnected.peak<-100);
 await writeFile(resolve(out,'realtime-report.json'),JSON.stringify(data,null,2)+'\n');
}finally{await browser.close()}
