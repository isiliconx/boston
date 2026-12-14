import {build} from 'esbuild';
import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../../',import.meta.url));process.chdir(root);
const entry=await build({
 stdin:{contents:"import {createLandmarkSound} from './src/landmark-audio.js';window.createLandmarkSound=createLandmarkSound",resolveDir:root},
 bundle:true,minify:true,write:false,format:'iife'
});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
const errors=[],output=process.env.OUT||'.tmp/landmark-audio';
const page=await browser.newPage({offline:true});page.on('pageerror',e=>errors.push(String(e)));
page.on('console',e=>{if(e.type()==='error'||e.type()==='warning')errors.push(e.text())});
const streams=await Promise.all([0,1,2,3].map(i=>readFile('assets/audio/passenger-talk-'+i+'.mp3','base64')));
await mkdir(output,{recursive:true});
try {
 await page.setContent('<!doctype html><title>Headway Boston · city sound test</title>');
 await page.addScriptTag({content:entry.outputFiles[0].text});
 for(const id of ['state','common','wharf','copley','wharf-rain','turn']){
  const result=await page.evaluate(async({id,streams})=>{
   const testTurn=id==='turn',district=id.startsWith('wharf')?'wharf':testTurn?'copley':id;
   const sr=24000,seconds=testTurn?10:42;
   const c=new OfflineAudioContext(2,seconds*sr,sr);
   const voices=await Promise.all(streams.map(s=>c.decodeAudioData(Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer)));
   const loaded=[];
   const mixer=window.createLandmarkSound(c,{destination:c.destination,seed:881827,load:key=>{
     loaded.push(key);return voices[Number(key.slice(-1))];
   }});
   const where={state:[11,3],wharf:[290,-59],common:[-7,-33],copley:[46,1]}[district];
   function stepAt(t){
    const going=t>8&&t<20;
    const d=going?(t-8)*.86:t>=20?10.32:0;
    const rotate=testTurn?t<5?0:Math.PI:t<12?0:t<22?-(t-12)*.19:-1.9;
    const point=testTurn?[0,0]:[where[0]+d,where[1]];
    const exposure=testTurn?1:t<3?0:Math.min(1,(t-3)/3.5);
    const ped=[{id:'a',point:[point[0]+2.40,point[1]-3.20]},{id:'b',point:[point[0]+4.7,point[1]-3.85]}];
    const traffic=testTurn?[{id:0,point:[4,0],speed:7.8}]:district==='copley'?[{id:1,point:[29+t*2.8,-18],speed:7.5}]:undefined;
    const state={id:district,point,pan:rotate,outside:exposure,moving:going?.7:0,stairs:t<6,listeners:2,pedestrians:ped,gate:t<1.2?0:t<1.8?1:0,traffic};
    const muted=!testTurn&&t>=34&&t<37;
    mixer.update(state,c.currentTime,{mute:muted,weather:id==='wharf-rain'?'rain':'clear'});
    if(!testTurn&&!muted&&going&&Math.round(t/.1)%5===0)
     mixer.foot({key:district==='wharf'?'wood':'brick',pan:Math.round(t/.5)%2?.15:-.15,speed:1.51},c.currentTime+.012);
   }
   for(let i=1;i<seconds*10;i++){
    const time=i*.1;
    c.suspend(time).then(async()=>{
     stepAt(time);
     await Promise.resolve();c.resume();
    });
   }
   stepAt(0);
   const result=await c.startRendering();mixer.dispose();
   const audio=[result.getChannelData(0),result.getChannelData(1)];
   const samples=new ArrayBuffer(44+2*2*result.length),v=new DataView(samples);
   const str=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
   const u32=(o,n)=>v.setUint32(o,n,true),u16=(o,n)=>v.setUint16(o,n,true);
   str(0,'RIFF');u32(4,samples.byteLength-8);str(8,'WAVE');str(12,'fmt ');u32(16,16);u16(20,1);u16(22,2);u32(24,sr);
   u32(28,sr*4);u16(32,4);u16(34,16);str(36,'data');u32(40,4*result.length);
   let peak=0;
   for(let i=0;i<result.length;i++)for(let ch=0;ch<2;ch++){
    const x=audio[ch][i];peak=Math.max(peak,Math.abs(x));v.setInt16(44+(i*2+ch)*2,Math.round(Math.max(-1,Math.min(1,x))*32767),true);
   }
   const rms=(a,b,ch)=>Math.sqrt(audio[ch].subarray(Math.round(a*sr),Math.round(b*sr)).reduce((s,x)=>s+x*x,0)/((b-a)*sr));
   const bands={intro:rms(.15,.95,0),outside:rms(5,9,0),mute:rms(35,36.5,0),tail:rms(38,42,0),
    facing:[rms(2,4,0),rms(2,4,1)],turned:[rms(7,9,0),rms(7,9,1)]};
   bands.perSecond=Array.from({length:seconds},(_,i)=>+rms(i,i+1,0).toFixed(6));
   const bytes=new Uint8Array(samples),parts=[];
   for(let j=0;j<bytes.length;j+=16384)parts.push(String.fromCharCode(...bytes.subarray(j,j+16384)));
   return {wav:btoa(parts.join('')),peak,bands,loaded};
  },{id,streams});
  const {wav,...stats}=result;
  assert.ok(stats.peak>.025 && stats.peak<.93,JSON.stringify({id,stats}));
  if(id==='turn'){
   const {facing,turned}=stats.bands;
   assert.ok(facing[1]/facing[0]>2.1&&turned[0]/turned[1]>2.1,JSON.stringify(stats));
  }else{
   assert.ok(stats.bands.intro<.0005&&stats.bands.outside>.004&&stats.bands.mute<.00001&&stats.bands.tail>.003,JSON.stringify({id,stats}));
   assert.ok(stats.loaded.length>=1,'Missing scheduled pedestrian dialogue: '+id);
  }
  await writeFile(output+'/'+id+'.wav',Buffer.from(wav,'base64'));
  await writeFile(output+'/'+id+'.json',JSON.stringify(stats,null,2)+'\n');
  const {perSecond,...bands}=stats.bands;console.log(id,JSON.stringify({...stats,bands}));
 }
 const realtime=await page.evaluate(async()=>{
  const pending=[];
  const WorkerRef=window.Worker;
  window.Worker=function(...args){
   const w=new WorkerRef(...args);
   w.addEventListener('message',({data})=>pending.push({key:data.key,length:data.wave?.length,err:data.error}));
   return w;
  };
  const c=new AudioContext({sampleRate:24000});
  await c.resume();
  const meter=c.createAnalyser();meter.fftSize=2048;meter.connect(c.destination);
  const mixer=window.createLandmarkSound(c,{destination:meter,seed:481778});
  const sample=new Float32Array(meter.fftSize);
  const t0=c.currentTime;
  let peak=0,maxUpdateMs=0;
  for(let i=0;i<95;i++){
   const now=c.currentTime,a=performance.now();
   mixer.update({id:'wharf',point:[282,-48],pan:0,outside:Math.min(1,(now-t0)/1.2)},now,{weather:'rain'});
   maxUpdateMs=Math.max(maxUpdateMs,performance.now()-a);
   meter.getFloatTimeDomainData(sample);
   for(const x of sample)peak=Math.max(peak,Math.abs(x));
   await new Promise(r=>setTimeout(r,33));
  }
  mixer.dispose();await c.close();window.Worker=WorkerRef;
  return {pending,maxUpdateMs,peak};
 });
 assert.ok(realtime.pending.filter(e=>e.length>10000).length>=9,JSON.stringify(realtime));
 assert.ok(realtime.pending.every(e=>e.length>0&&!e.err),JSON.stringify(realtime));
 assert.ok(realtime.peak>.02&&realtime.peak<.92,JSON.stringify(realtime));
 console.log('realtime',JSON.stringify(realtime));
 await writeFile(output+'/realtime.json',JSON.stringify(realtime,null,2)+'\n');
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
