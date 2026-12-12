#!/usr/bin/env node
// End-to-end audio test of already-built QA artifacts. Does not run the 3D scene or use the internet.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {copyFile, mkdir, mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {chromium} from 'playwright';
import {foley, voices} from '../../src/audio-assets.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const build=resolve(root,process.argv[2]||'qa/app');
const target=resolve(root,'.tmp');
const mount='/headway-qa'; // A project subdirectory, as on GitHub Pages.
const packNames=['effects','rapid','light','pcc','platform'].map(n=>'audio-'+n);
const sha=buf=>createHash('sha256').update(buf).digest('hex');
const fromB64=s=>Buffer.from(s,'base64');
const sampleRef=key=>{
 const sample=fromB64(foley[key]);return {key,sha:sha(sample),bytes:sample.length};
};
const decodedFx=Object.keys(foley).map(sampleRef);
const shots=[
 {bank:'rapid',key:'next:Revere Beach:right',event:{route:'Blue',kind:'depart',station:'Revere Beach',side:1}},
 {bank:'rapid',key:'approach:Charles/MGH',event:{route:'Red',kind:'approach',station:'Charles/MGH'}},
 {bank:'light',key:'approach:Boylston:right',event:{route:'Green-C',kind:'approach',station:'Boylston',side:1}},
 {bank:'pcc',key:'arrive:Milton',event:{route:'Mattapan',kind:'arrive',station:'Milton'}},
 {bank:'platform',key:'platformApproach:Orange:Oak Grove',event:{route:'Orange',kind:'platformApproach',headsign:'Oak Grove'}},
].map(s=>{
 const [i,offset,duration]=voices[s.bank].cues[s.key];
 const sample=fromB64(voices[s.bank].chunks[i]);
 return {...s,sha:sha(sample),bytes:sample.length,offset:offset-.006,duration,i};
});
const fxShots=[{door:'open',...sampleRef('crrc-open')},{door:'close',...sampleRef('crrc-close')}];

await mkdir(target,{recursive:true});
const work=await mkdtemp(resolve(target,'packed-audio-'));
const requestLog=[];
let browser,server,origin;
try{
 // Snapshot generated test artifacts only. Concurrent builds cannot change the test copy.
 await mkdir(resolve(work,'assets'));
 for(const name of ['index.html','Headway-Boston.html'])await copyFile(resolve(build,name),resolve(work,name));
 const files=new Map([['/index.html',resolve(work,'index.html')]]);
 for(const name of await readdir(resolve(build,'assets'))){
  if(name!=='sim.js'&&!/^[\w-]+\.bin$/.test(name))continue;
  const dest=resolve(work,'assets',name);
  await copyFile(resolve(build,'assets',name),dest);files.set('/assets/'+name,dest);
 }
 for(const name of packNames)assert.ok(files.has('/assets/'+name+'.bin'),`Rebuild the QA target: ${name}.bin missing`);
 let failedPcc=false;
 server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const pathname=url.pathname.startsWith(mount+'/')?url.pathname.slice(mount.length):'';
  const log={path:pathname,status:404};
  requestLog.push(log);
  try{
   if(!files.has(pathname)){res.writeHead(404).end();return}
   // Ensure independent callers have a chance to overlap on a cache miss.
   if(pathname.startsWith('/assets/audio-'))await sleep(45);
   if(pathname==='/assets/audio-pcc.bin'&&!failedPcc){
    failedPcc=true;log.status=503;res.writeHead(503,{'Cache-Control':'no-store'}).end('Simulated temporary audio pack outage');return;
   }
   const bytes=await readFile(files.get(pathname));
   log.status=200;log.bytes=bytes.length;
   res.writeHead(200,{'Cache-Control':'no-store','Content-Type':pathname.endsWith('.html')?'text/html; charset=utf-8':pathname.endsWith('.js')?'application/javascript':'application/octet-stream'});
   res.end(bytes);
  }catch(e){log.status=500;res.writeHead(500).end();console.error(e);}
 });
 await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes)});
 origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({
  executablePath:process.env.CHROMIUM||process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
  args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-webgl','--autoplay-policy=user-gesture-required']
 });
 const results=[];
 for(const mode of ['hosted','offline']){
  const page=await browser.newPage({viewport:{width:800,height:500},offline:mode==='offline'});
  const errors=[],requested=[],unrecognized=[],consoleErrors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',q=>requested.push(q.url()));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   const mounted=url.pathname.startsWith(mount+'/')&&files.has(url.pathname.slice(mount.length));
   if(mode==='hosted'&&url.origin===origin&&mounted)await route.continue();
   else if(mode==='offline'&&url.protocol==='file:'&&url.href===pathToFileURL(resolve(work,'Headway-Boston.html')).href)await route.continue();
   else{unrecognized.push(url.href);await route.abort('blockedbyclient')}
  });
  await page.addInitScript(()=>{
   const externalFetches=[],packFetches=[];
   const fetch=window.fetch.bind(window);
   window.fetch=(input,opts)=>{
    const url=new URL(input instanceof Request?input.url:String(input),location.href);
    if(/^\/?.*\/assets\/audio-[\w-]+\.bin$/.test(url.pathname))packFetches.push(url.pathname.split('/').at(-1));
    if(/^https?:$/.test(url.protocol)&&url.origin!==location.origin){
     // The real app begins MBTA polling on boot. Do not allow those calls to leave QA.
     externalFetches.push(url.origin);
     return Promise.reject(new Error('External feed intentionally disabled by audio QA'));
    }
    return fetch(input,opts);
   };
   const AC=window.AudioContext||window.webkitAudioContext;
   const connect=AudioNode.prototype.connect;
   const contexts=new WeakMap(),ids=new WeakMap();
   const decoded=[],starts=[];
   const qa={decoded,starts,packFetches,externalFetches};
   const begin=(ctx,node)=>{
    const analyser=ctx.createAnalyser();analyser.fftSize=2048;
    connect.call(node,analyser);
    connect.call(analyser,contexts.get(ctx).silent);
    return analyser;
   };
   AudioNode.prototype.connect=function(dest,...args){
    const out=connect.call(this,dest,...args);
    const ctx=contexts.get(this.context);
    if(ctx&&dest===this.context.destination&&this instanceof DynamicsCompressorNode)
     qa.mix=begin(this.context,this);
    return out;
   };
   window.AudioContext=class extends AC {
    constructor(...args){
     super(...args);
     const silent=this.createGain();silent.gain.value=0;connect.call(silent,this.destination);
     contexts.set(this,{silent});
     qa.ctx=this;
    }
    async decodeAudioData(bytes){
     // Native MP3 decode consumes/detaches bytes; digest an independent copy.
     const size=bytes.byteLength,copied=bytes.slice(0);
     const [buf,digest]=await Promise.all([super.decodeAudioData(bytes),crypto.subtle.digest('SHA-256',copied)]);
     const sha=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
     const pcm=buf.getChannelData(0);let p=0,max=0;
     for(let i=0;i<pcm.length;i+=5){p+=pcm[i]**2;max=Math.max(Math.abs(pcm[i]),max)}
     const data={sha,bytes:size,samples:buf.length,duration:buf.duration,channels:buf.numberOfChannels,
        peak:max,rms:Math.sqrt(p/Math.ceil(pcm.length/5))};
     ids.set(buf,data);decoded.push(data);return buf;
    }
    createBufferSource(){
     const n=super.createBufferSource(),native=n.start;
     n.start=function(...args){
      const ref=ids.get(n.buffer);
      if(ref)starts.push({ref,args,source:n,analyser:begin(n.context,n)});
      return native.apply(n,args);
     };
     return n;
    }
   };
   qa.wave=(a)=>{
    const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);
    let peak=0,p=0;
    for(const v of x){peak=Math.max(peak,Math.abs(v));p+=v*v}
    return {peak,rms:Math.sqrt(p/x.length)};
   };
   window.__packedAudioQA=qa;
  });
  await page.goto(mode==='hosted'?origin+mount+'/index.html':pathToFileURL(resolve(work,'Headway-Boston.html')).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__railTest?.atlas?.data,{},{polling:80,timeout:30000});
  const boot=await page.evaluate((names)=>{
   const qa=__packedAudioQA;
   return {requests:qa.packFetches.slice(),startedAudio:Boolean(qa.ctx),initialTags:names.map(n=>Boolean(document.getElementById('bin-'+n)))};
  },packNames);
  assert.deepEqual(boot.requests,[],mode+' eagerly loaded audio on the map');
  assert.equal(boot.startedAudio,false,mode+' eagerly created an AudioContext on the map');
  assert.deepEqual(boot.initialTags,packNames.map(()=>mode==='offline'));
  await page.evaluate(()=>{
   const {game,paths,traffic,settings}=__railTest;
   traffic.set('schedule'); settings.sound=true;settings.volume=.78;
   // Already painted the map. The pending nextPaint() inside Experience.start
   // now deliberately stalls before scene construction, but its audio gets a
   // genuine manual click and runs against the production-built engine.
   window.requestAnimationFrame=()=>0;
   const p=[...paths.values()].find(p=>p.route==='Red'&&p.primary);
   const s=p.stops[1];
   const button=document.createElement('button');
   button.style='position:fixed;top:8px;left:8px;z-index:2147483647;width:118px;height:36px';
   button.textContent='Start QA audio';
   button.onclick=()=>{
    __packedAudioQA.gesture=navigator.userActivation.isActive;
    game.start({id:'pqa-locomotive',manual:true,route:p.route,pathId:p.id,headsign:p.headsign,
       fleet:'red',d:s.d,speed:0,status:'STOPPED_AT',stationId:s.parentId,stopId:s.id},'ride');
   };
   document.body.append(button);
  });
  await page.mouse.click(34,22);
  await page.waitForFunction(()=>__railTest.game.audio?.ready,{},{polling:40,timeout:15000});
  const tested=await page.evaluate(async({shots,fxShots,decodedFx,packNames,mode})=>{
   const {game}=__railTest,qa=__packedAudioQA,audio=game.audio;
   if(!qa.gesture||!qa.mix||qa.ctx.state!=='running'||game.world)throw Error('Expected real browser gesture, active audio, and no WebGL scene');
   const wait=t=>new Promise(r=>setTimeout(r,t));
   const outputs=[];
   let time=.06;
   const state=(other={})=>audio.update({time:time+=.25,trainId:'packed-qa',route:'Orange',variant:'orange',
       view:'passenger',speed:0,acceleration:0,curve:0,door:0,side:-1,tunnel:0,wet:0,...other});
   const audioMeasurements=async(name,mark,ref,baseline)=>{
    // Track the production sample source and separately the post-compressor mix.
    // Measuring the source while it is running avoids false passes from idle train noise.
    const output={peak:0,rms:0},sample={peak:0,rms:0};
    let row;
    const start=performance.now();
    do{
     row=qa.starts.slice(mark).find(x=>x.ref.sha===ref.sha);
     if(row&&qa.ctx.currentTime>=row.args[0]+.015){
      const z=qa.wave(row.analyser),q=qa.wave(qa.mix);
      if(z.peak>.007){
       sample.peak=Math.max(sample.peak,z.peak);sample.rms=Math.max(sample.rms,z.rms);
       output.peak=Math.max(output.peak,q.peak);output.rms=Math.max(output.rms,q.rms);
      }
     }
     if(output.peak>.02&&sample.peak>.02&&performance.now()-start>630)break;
     await wait(22);
    }while(performance.now()-start<2200);
    if(!row)throw Error(name+' did not start the expected MP3');
    return {name,...row.ref,offset:row.args[1]??0,playbackDuration:row.args[2]??null,baseline,output,sample};
   };
   const preload=await audio.preload();
   if(!preload)throw Error('At least one effect failed to decode');
   const effects=decodedFx.map(({key,sha})=>({key,ref:qa.decoded.find(d=>d.sha===sha)}));
   const toggles=[];
   state();
   // Baseline must precede the first real door command.
   await wait(110);
   for(const fx of fxShots){
    const mark=qa.starts.length;
    const baseline=qa.wave(qa.mix);
    const changes=fx.door==='open'?{door:.16,doorCommand:'open'}:{door:.14,doorCommand:'close'};
    state(changes);
    outputs.push(await audioMeasurements('fx:'+fx.key,mark,fx,baseline));
    await wait(900); // Wait out the genuine waveform before changing the door again.
   }
   state();
   await wait(1550); // lets the closing hardware and previous analysis window decay.
   for(const shot of shots){
    const {bank,event}=shot;
    const view=bank==='platform'?{view:'platform',trainDistance:180}:{};
    // Cancel the previous PA, let the analysis windows settle, then measure
    // the correct background for the upcoming camera with the master open.
    state({...view,muted:true});await wait(150);
    state(view);await wait(205);
    const baseline=qa.wave(qa.mix);
    if(bank==='pcc'&&mode==='hosted'){
     // Warmup and a genuinely requested announcement must share the failing request.
     audio.prepare('Mattapan');audio.prepare('Mattapan');
     toggles.push(await audio.announce(event));
    }
    const mark=qa.starts.length;
    if(bank==='light'||bank==='pcc'){
     // In-memory prewarm racing the decoder should coalesce to one transport.
     audio.prepare(event.route);audio.prepare(event.route);
    }
    toggles.push(await audio.announce(event));
    outputs.push(await audioMeasurements(bank+':'+shot.key,mark,shot,baseline));
   }
   const records={
    preload,effects,outputs,toggles,running:qa.ctx.state==='running',gesture:qa.gesture,
    requested:qa.packFetches.slice(),tagsLeft:packNames.filter(n=>document.getElementById('bin-'+n)),
    blockedFeedOrigins:[...new Set(qa.externalFetches)],decoded:qa.decoded.length,sceneCreated:Boolean(game.world)
   };
   audio.dispose();return records;
  },{shots,fxShots,decodedFx,packNames,mode});
  try{
   assert.deepEqual(errors,[],mode+' page errors');
   assert.deepEqual(unrecognized,[],mode+' made a nonlocal or unexpected request');
   assert.ok(tested.running&&tested.gesture&&tested.preload&&!tested.sceneCreated);
   for(const [i,ref]of decodedFx.entries()){
    const got=tested.effects[i].ref;
    assert.ok(got&&got.samples>1000&&got.bytes===ref.bytes&&got.peak>.005&&got.rms>.001,'Invalid effect '+ref.key);
   }
   assert.equal(tested.outputs.length,fxShots.length+shots.length);
   for(const [i,out]of tested.outputs.entries()){
    const ref=[...fxShots,...shots][i];
    assert.equal(out.sha,ref.sha,out.name+' wrong packed bytes');
    assert.equal(out.bytes,ref.bytes);
    assert.ok(out.samples>1000&&out.channels>0&&out.duration>.05&&out.peak>.005,
      out.name+' empty or silent decode');
    if(ref.offset!=null){
     assert.ok(Math.abs(ref.offset-out.offset)<.001,out.name+' wrong cue offset');
     assert.ok(out.duration>out.offset+ref.duration-.05,out.name+' cue exceeds decoded chunk');
     const warp=ref.bank==='pcc'?1.02:1;
     assert.ok(Math.abs(out.playbackDuration-(ref.duration+.011))<.014*warp,out.name+' wrong scheduled cue length');
    }
    assert.ok(out.sample.peak>.015&&out.sample.rms>.001,out.name+' sample source produced no PCM');
    assert.ok(out.output.peak>.018&&out.output.rms>Math.max(.001,out.baseline.rms*1.8),
      out.name+' output could not be distinguished from the baseline');
   }
   assert.deepEqual(tested.toggles,mode==='hosted'?[true,true,true,false,true,true]:[true,true,true,true,true]);
   if(mode==='offline'){
    assert.deepEqual(requested.filter(u=>/^https?:/.test(u)),[],'Single-file edition fetched over HTTP');
    assert.deepEqual(tested.requested,[],'Single-file edition attempted audio pack fetch');
    assert.deepEqual(tested.tagsLeft,[],'Single-file edition did not consume embedded packs');
    assert.deepEqual(consoleErrors,[]);
   }
   const packs=requestLog.filter(x=>/\/audio-/.test(x.path));
   if(mode==='hosted'){
    for(const n of packNames){
     const filter=packs.filter(x=>x.path==='/assets/'+n+'.bin');
     assert.deepEqual(filter.map(x=>x.status),n==='audio-pcc'?[503,200]:[200],n+' must be fetched once, plus deliberate retry');
     assert.ok(filter.at(-1).bytes>10000,n+' too small for encoded payload');
    }
    assert.equal(packs.length,6);
    assert.equal(tested.requested.length,6);
    assert.ok(consoleErrors.every(e=>e.includes('503')),JSON.stringify(consoleErrors));
   }
   results.push({
    mode,served:mode==='hosted'?packs:[],decoded:tested.decoded,verifiedEffects:tested.effects.length,
    output:tested.outputs,externalRequests:0,blockedFeedOrigins:tested.blockedFeedOrigins,tagsLeft:tested.tagsLeft,
    gesture:tested.gesture,sceneCreated:tested.sceneCreated
   });
  }catch(e){console.error(JSON.stringify({mode,boot,tested,errors,consoleErrors,unrecognized,requested,requestLog},null,2));throw e}
  await page.close();
 }
 console.log(JSON.stringify({target:build,pass:true,modes:results},null,2));
}finally{
 if(browser)await browser.close();
 if(server)await new Promise(resolve=>server.close(resolve));
 await rm(work,{recursive:true,force:true});
}
