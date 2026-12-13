import {existsSync as hasBrowser} from 'node:fs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,'qa/audio');
await mkdir(out,{recursive:true});
const entry=await build({stdin:{contents:`import{createAudio}from'./src/audio.js'; window.createAudio=createAudio;`,resolveDir:root},bundle:true,write:false,minify:true,format:'iife'});
const driver=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required']});
const page=await driver.newPage({viewport:{width:700,height:420},offline:true});
const errors=[];const warnings=[];let networkCalls=0;
page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/^https?:/.test(r.url()))networkCalls++;});
page.on('console',m=>{if(m.type()==='warning')warnings.push(m.text())});
await page.setContent('<!DOCTYPE html><meta charset="utf-8"><title>MBTA synthetic ride audio verification</title><button id="unlock">Play the test ride</button><p>Offline local browser render. Event time stamps are recorded alongside the captured audio.</p>');
await page.addScriptTag({content:entry.outputFiles[0].text});
await page.evaluate(()=>{
 document.querySelector('#unlock').onclick=()=>{
  globalThis.qaResult=(async()=>{
   const ctx=new AudioContext({latencyHint:'interactive',sampleRate:24000});
   const destination=ctx.createMediaStreamDestination();
   const audio=createAudio({context:ctx,destination});audio.volume(.89);
   let recorder=new MediaRecorder(destination.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});
   let chunks=[],events=[],announcements=[];
   const rec=new Promise(done=>{recorder.ondataavailable=e=>chunks.push(e.data);recorder.onstop=done});
   const ok=await audio.resume();recorder.start();
   const start=ctx.currentTime;
   let stage=-1;
   const event=(kind,station,headsign,route,side)=>{
    const q={kind,station,route,time:ctx.currentTime-start};events.push(q);
    announcements.push(audio.announce({kind,station,headsign,route,side}).then(ok=>q.decoded=ok));
   };
   await new Promise(done=>{
    function f(){
     const t=ctx.currentTime-start;
     if(t>=39){done();return}
     let route='Orange',view='passenger',door=0,speed=0,acceleration=0,curve=0,tunnel=1,wet=0,doorCommand,side=1,nearby,station,variant,muted=t>=36.8;
     if(t<5.2){door=Math.min(1,Math.max(0,(t-.82)*3.7)); station='North Station'}
     else if(t<6.8){door=Math.max(0,1-(t-5.55)*2.2);doorCommand='close'}
     else if(t<11){speed=(t-6.8)*3.0;acceleration=1.08;station='Community College'}
     else if(t<21.6){
      route='Green-D';station='Boylston';variant='type8';view='passenger';
      speed=t<17?10.7:Math.max(0,10.7-(t-17)*2.65);acceleration=t<17?.22:-1.10;
      curve=t<14.5?0:1/21;
      const along=40-(t-14.3)*22;
      nearby=[{id:'g-302',route:'Green-E',speed:10.3,distance:Math.hypot(4.35,along),pan:-4.35/Math.hypot(4.35,along),radialVelocity:-22*along/Math.hypot(4.35,along)}];
     }else if(t<25.5){
      route='Blue';station='Orient Heights';view='exterior';nearby=[];tunnel=0;
      door=Math.max(1-(t-22.6)*1.5,0);doorCommand=t>22.45?'close':undefined;
      speed=Math.max(0,t-23.6)*3; acceleration=t>23.6?1.1:0;
     }else if(t<30){
      route='Mattapan';tunnel=0;station='Milton';view='cab';wet=.85;
      speed=4+2.5*(t-25.5);acceleration=.5;curve=.006;
     }else {
      route='Red';variant='red18';station='Harvard';view=t<34?'passenger':'trackside';side=-1;
      speed=t<33?.15:1.22*(t-33);acceleration=t<33?0:1.1;
      door=Math.max(0,1-(t-31.6)*2);doorCommand=t>31.05?'close':undefined;
     }
     audio.update({route,variant,station,view,door,doorCommand,side,speed,acceleration,curve,tunnel,wet,nearby,muted,time:t,
      trainId:'qa-'+route,section:tunnel?'tunnel':route==='Mattapan'?'surface':'surface'});
     if(stage<0&&t>1.84){stage=0;event('arrive','North Station','Oak Grove','Orange',1)}
     if(stage<1&&t>7.0){stage=1;event('depart','Community College','Oak Grove','Orange',-1)}
     if(stage<2&&t>14.25){stage=2;event('approach','Boylston','Riverside','Green-D',1)}
     if(stage<3&&t>24.16){stage=3;event('depart','Suffolk Downs','Wonderland','Blue',1)}
     if(stage<4&&t>26.35){stage=4;event('arrive','Milton','Mattapan','Mattapan',1)}
     if(stage<5&&t>33.3){stage=5;event('depart','Porter','Alewife','Red',-1)}
     requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
   });
   recorder.stop();await rec;await Promise.all(announcements);
   audio.dispose();await ctx.close();
   const buf=new Uint8Array(await new Blob(chunks).arrayBuffer()), parts=[];
   for(let i=0;i<buf.length;i+=16384)parts.push(String.fromCharCode(...buf.subarray(i,i+16384)));
   return {ok,events,blob:btoa(parts.join('')),audioFrames:buf.length};
  })();
 };
});
await page.click('#unlock');
const {blob,...report}=await page.evaluate(()=>window.qaResult);
await driver.close();
await writeFile(resolve(out,'browser-ride.webm'),Buffer.from(blob,'base64'));
await writeFile(resolve(out,'browser-ride.json'),JSON.stringify({...report,networkCalls,errors,warnings},null,2)+'\n');
assert.equal(report.ok,true);assert.equal(report.events.length,6);
assert.ok(report.audioFrames>100000,JSON.stringify(report));
assert.equal(networkCalls,0);assert.deepEqual(errors,[]);
if(!process.env.PARTIAL_AUDIO_BANK)assert.ok(report.events.every(e=>e.decoded),JSON.stringify(report));
console.log(JSON.stringify({...report,networkCalls,warnings},null,2));
