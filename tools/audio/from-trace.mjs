#!/usr/bin/env node
import {readFile,writeFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve as pathResolve} from 'node:path';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {chromium} from 'playwright';

const root=pathResolve(dirname(fileURLToPath(import.meta.url)),'../..');
const sampleRate=48000;
const [input,output]=process.argv.slice(2);

function readTrace(text){
  const src=JSON.parse(text);
  const fps=Number(src?.fps),frames=src?.frames;
  if(!Number.isFinite(fps)||fps<1||fps>240||!Array.isArray(frames)||!frames.length||frames.length/fps>180) {
    throw new Error('Trace must contain fps (1–240) and an array of frames spanning 0–180 seconds.');
  }
  for(let i=0;i<frames.length;i++){
    const f=frames[i];
    if(!f||typeof f!=='object'||Array.isArray(f)||f.events!=null&&!Array.isArray(f.events)) {
      throw new Error(`Invalid telemetry at video frame ${i}.`);
    }
    if(f.controls!=null&&!Array.isArray(f.controls))throw new Error(`Invalid controls at video frame ${i}.`);
    for(const e of f.controls||[]){
      if(!e||typeof e.kind!=='string')throw new Error(`Invalid audio control at video frame ${i}.`);
    }
    for(const e of f.events||[]){
      if(!e||typeof e.kind!=='string')throw new Error(`Invalid PA event at video frame ${i}.`);
    }
  }
  return {fps,frames};
}

async function browserPath(){
  if(process.env.CHROMIUM)return process.env.CHROMIUM;
  for(const p of ['/tmp/chromium',chromium.executablePath(),'/usr/bin/chromium','/usr/bin/google-chrome']){
    try{await access(p);return p}catch{}
  }
  throw new Error('Chromium was not found. Set CHROMIUM to a Playwright-compatible Chromium executable.');
}

function wav24(samples,rate){
  if(samples.length%6)throw new Error('Offline renderer returned an invalid stereo PCM byte count.');
  const hdr=Buffer.alloc(44);
  hdr.write('RIFF',0);hdr.writeUInt32LE(36+samples.length,4);hdr.write('WAVEfmt ',8);
  hdr.writeUInt32LE(16,16);hdr.writeUInt16LE(1,20);hdr.writeUInt16LE(2,22);hdr.writeUInt32LE(rate,24);
  hdr.writeUInt32LE(rate*6,28);hdr.writeUInt16LE(6,32);hdr.writeUInt16LE(24,34);
  hdr.write('data',36);hdr.writeUInt32LE(samples.length,40);
  return Buffer.concat([hdr,samples]);
}

async function render(){
  if(!input||!output){
    throw new Error('Usage: node tools/audio/from-trace.mjs path/to/trace.json path/to/output.wav');
  }
  const text=await readFile(input,'utf8');
  const {fps,frames}=readTrace(text),sampleCount=Math.round(frames.length/fps*sampleRate);
  const engine=process.env.HEADWAY_AUDIO_ENTRY?pathResolve(root,process.env.HEADWAY_AUDIO_ENTRY):'./src/audio.js';
  const asset=await build({stdin:{contents:`import {createAudio} from ${JSON.stringify(engine)}; window.createTrainAudio=createAudio;`,resolveDir:root},bundle:true,write:false,minify:true,format:'iife'});
  const browser=await chromium.launch({executablePath:await browserPath(),args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage({offline:true});
    const warnings=[],errors=[],requests=[];
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
    page.on('console',m=>{if(m.type()==='warning')warnings.push(m.text())});
    page.on('pageerror',e=>errors.push(String(e)));
    await page.setContent('<!doctype html><meta charset="utf-8"><title>MBTA sample-locked offline audio render</title>');
    await page.addScriptTag({content:asset.outputFiles[0].text});
    const {pcm,...report}=await page.evaluate(async({fps,frames,sampleRate,sampleCount})=>{
      const ctx=new OfflineAudioContext({numberOfChannels:2,length:sampleCount,sampleRate});
      const audio=window.createTrainAudio({context:ctx});
      audio.update({...frames[0],time:0});
      if(!await audio.resume()||!await audio.preload())throw new Error('The MBTA audio engine could not preload its field assets.');
      const events=[],controls=[];
      let maxFrameError=0;
      async function step(i){
        const expected=i/fps,current=ctx.currentTime,state=frames[i];
        maxFrameError=Math.max(maxFrameError,Math.abs(current-expected));
        audio.update({...state,time:expected});
        for(const evt of state.controls||[]){
          const e={route:state.route,...evt},accepted=audio.control?.(e)===true;
          controls.push({frame:i,videoTime:expected,audioTime:current,kind:e.kind,route:e.route,accepted});
        }
        // Preloaded field-sample Promise callbacks must run before the engine proceeds.
        await Promise.resolve();
        for(const evt of state.events||[]){
          const e={station:state.station,route:state.route,side:state.side,...evt};
          const accepted=await audio.announce(e);
          events.push({frame:i,videoTime:expected,audioTime:current,kind:e.kind,station:e.station,route:e.route,accepted});
        }
      }
      await step(0);
      let paused=frames.length>1?ctx.suspend(1/fps):null;
      const done=ctx.startRendering();
      for(let i=1;i<frames.length;i++){
        await paused;
        await step(i);
        paused=i<frames.length-1?ctx.suspend((i+1)/fps):null;
        await ctx.resume();
      }
      const buf=await done;
      const a=buf.getChannelData(0),b=buf.getChannelData(1);
      let peak=0,rms=0,side=0;
      for(let i=0;i<a.length;i++){
        if(!Number.isFinite(a[i])||!Number.isFinite(b[i]))throw new Error(`Nonfinite PCM at sample ${i}.`);
        peak=Math.max(peak,Math.abs(a[i]),Math.abs(b[i]));
        rms+=(a[i]*a[i]+b[i]*b[i])*.5;
        side+=(a[i]-b[i])**2;
      }
      const gain=Math.min(1,.891250938/Math.max(peak,1e-9));
      const byte=new Uint8Array(a.length*6);
      for(let i=0;i<a.length;i++){
        const aa=Math.round(a[i]*gain*8388607),bb=Math.round(b[i]*gain*8388607),j=i*6;
        byte[j]=aa;byte[j+1]=aa>>8;byte[j+2]=aa>>16;
        byte[j+3]=bb;byte[j+4]=bb>>8;byte[j+5]=bb>>16;
      }
      const chunks=[];
      for(let i=0;i<byte.length;i+=24576)chunks.push(String.fromCharCode(...byte.subarray(i,i+24576)));
      const db=x=>20*Math.log10(Math.max(1e-12,x));
      return{pcm:btoa(chunks.join('')),duration:buf.length/sampleRate,channels:2,frames:frames.length,sampleCount:buf.length,sampleRate,
        maxFrameErrorMs:maxFrameError*1000, peakDbFS:db(peak*gain), rmsDbFS:db(Math.sqrt(rms/a.length)*gain), sourceStereoDifferenceDb:db(Math.sqrt(side/a.length)),
        exportGain:gain,events,controls};
    },{fps,frames,sampleRate,sampleCount});
    if(report.maxFrameErrorMs>128/sampleRate*1000+0.0001)throw new Error(`Audio clock drift: ${report.maxFrameErrorMs} ms.`);
    if(requests.length||errors.length)throw new Error(JSON.stringify({requests,errors}));
    const wav=wav24(Buffer.from(pcm,'base64'),sampleRate);
    if(wav.length!==44+sampleCount*6)throw new Error('Unexpected PCM length.');
    await writeFile(output,wav);
    console.log(JSON.stringify({...report,fps,output,warnings,networkCalls:requests.length,
      traceSha256:createHash('sha256').update(text).digest('hex'),audioSha256:createHash('sha256').update(wav).digest('hex')},null,2));
  }finally{
    await browser.close();
  }
}

render().catch(e=>{console.error(e);process.exitCode=1});
