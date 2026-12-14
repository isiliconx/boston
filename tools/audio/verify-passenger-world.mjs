#!/usr/bin/env node
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,resolve} from 'node:path';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {tours} from '../../src/tours.js';
// A native Chromium AudioContext inside the actual Kendall scenic ride.
// Run after the QA app builds; neither wall-clock sound nor the source
// code below is used by production builds.
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const app=resolve(root,process.env.HEADWAY_AUDIO_QA_APP||'qa/app/Headway-Boston.html');
const out=resolve(root,process.env.HEADWAY_AUDIO_QA_DIR||'qa/audio/passenger-world');
mkdirSync(out,{recursive:true});
assert.ok(existsSync(app),'Build the offline QA app before running this check.');
const C=JSON.parse(readFileSync(resolve(root,'assets/audio/passenger-talk.json'),'utf8'));
const cues=[...C.pairs.flat(),...C.solos];
const banks=[0,1,2,3].map(i=>cues.filter(c=>c[0]===i).map(c=>c.slice(1,3)));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try {
 console.log('Chromium opened for the passenger sound check.');
 const page=await browser.newPage({offline:true,viewport:{width:853,height:510}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await page.addInitScript(banks=>{
  window.starts=[];
  const port=AudioContext.prototype.createBufferSource;
  AudioContext.prototype.createBufferSource=function(...args){
   const ctx=this,node=port.apply(this,args),start=node.start.bind(node);
   node.start=(...args)=>{
    const [time,offset,len]=args;
    if(!node.loop&&node.buffer?.numberOfChannels===1&&Number.isFinite(offset)&&Number.isFinite(len)){
     const bucket=banks.findIndex(b=>Math.abs(Math.max(...b.map(f=>f[0]+f[1]))+.26-node.buffer.duration)<.09&&
      b.some(f=>Math.abs(f[0]-offset)<.00007&&Math.abs(f[1]-len)<.00007));
     if(bucket>=0)window.starts.push({time,offset,len,now:ctx.currentTime,bank:bucket});
    }
    return start(...args);
   };
   return node;
  };
 },banks);
 page.setDefaultTimeout(170000);
 await page.goto(pathToFileURL(app).href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 console.log('Offline map and its data loaded.');
 const mode=process.env.HEADWAY_AUDIO_QA_MODE||'occupied';
 const preset=process.env.HEADWAY_AUDIO_QA_TOUR||(mode==='quiet'?'Kendall':'Park');
 const quality=process.env.HEADWAY_AUDIO_QA_QUALITY||(mode==='quiet'?'low':'medium');
 await page.evaluate(quality=>{
  const {settings,game}=window.__railTest;
  settings.quality=quality;settings.sound=false;settings.hints=false;game.tick=()=>{};
 },quality);
 await page.locator('#browse [data-do=explore]').click();
 const index=tours.findIndex(t=>t.poster===preset&&t.view==='passenger');
 assert.ok(index>=0,'Choose a passenger Scenic ride');
 await page.locator('#modal [data-do=tour][data-id="'+index+'"]').click();
 console.log(preset,'scenic ride selected.');
 const graphics='#modal[open][data-topic=graphics]';
 await page.waitForFunction(q=>window.__railTest.game.active&&window.__railTest.game.journey&&document.querySelector('#loading')?.hidden||document.querySelector(q),graphics);
 if(await page.locator(graphics).count())throw Error(await page.locator(graphics).innerText());
 const preview=await page.evaluate(({mode})=>{
  const g=window.__railTest.game,w=g.world;
  const all=[];
  for(let i=0;i<w.train.cars.length;i++){
   for(const z of [0,-3,3,-5.5,5.5]){
    w.carIndex=i;w.walk=w.walkGoal=z;w.side=0;
    const s=w.render({...g.params(),skipDraw:true});
    const riders=s.murmur?.talk?.candidates??[];
    const pairs=riders.flatMap(a=>riders.filter(b=>a.id<b.id&&!(a.handset&&b.handset)&&
      ((a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2)<27));
    all.push({car:i,z,willing:riders.length,pairs:pairs.length,nearest:riders[0]?.distance,level:s.murmur?.level??0});
    const farEnough=riders[0]?.distance<6.6;
    if(farEnough&&(mode==='quiet'?riders.length===1:pairs.length>0))break;
   }
   if(all.some(x=>x.nearest<6.6&&(mode==='quiet'?x.willing===1:x.pairs>0)))break;
  }
  const chosen=all.find(x=>x.nearest<6.6&&(mode==='quiet'?x.willing===1:x.pairs>0));
  if(!chosen)return {all,chosen:null};
  w.carIndex=chosen.car;w.walk=w.walkGoal=chosen.z;w.side=0;
  const initial=w.render({...g.params(),skipDraw:true});
  const heading=w.pan;w.pan=heading+Math.PI;
  const back=w.render({...g.params(),skipDraw:true});
  w.pan=heading;w.render(g.params());
  return {all,chosen,initial:initial.murmur?.talk,back:back.murmur?.talk};
 },{mode});
 assert.ok(preview.chosen,JSON.stringify(preview.all));
 assert.ok(preview.initial.candidates.length>=(mode==='quiet'?1:2));
 assert.equal(preview.initial.car,preview.back.car);
 assert.deepEqual(preview.initial.candidates.map(x=>x.id),preview.back.candidates.map(x=>x.id));
 for(const [i,p] of preview.initial.candidates.entries())assert.ok(Math.abs(p.pan+preview.back.candidates[i].pan)<.025);
 console.log('Native 3D residents',preset,mode,quality,preview.chosen);
 await page.screenshot({path:resolve(out,preset+'-'+mode+'.jpg'),quality:93});
 await page.locator('#sound').click();
 await page.evaluate(()=>{
  const g=window.__railTest.game;
  window.speechAudioLoop=setInterval(()=>g.audioTick(),40);
 });
 await page.waitForFunction(n=>window.starts.length>=n,mode==='quiet'?1:2,{timeout:85000});
 const sources=await page.evaluate(()=>window.starts);
 console.log('Enabled audio started lines from actual residents:',sources);
 await page.locator('#sound').click();
 const n=await page.evaluate(()=>window.starts.length);
 await page.waitForTimeout(3300);
 assert.equal(await page.evaluate(()=>window.starts.length),n);
 assert.deepEqual(errors,[]);
 await page.evaluate(()=>clearInterval(window.speechAudioLoop));
 writeFileSync(resolve(out,preset+'-'+mode+'-receipt.json'),JSON.stringify({preview,sources,errors},null,2)+'\n');
} finally {await browser.close()}
