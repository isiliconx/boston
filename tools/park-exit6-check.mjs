import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import {PARK_EXIT6 as P} from '../src/park-exit6-layout.js';
import {parkExit6Walk as W} from '../src/park-exit6-motion.js';

const output=resolve(process.argv[2]||'../park-exits-candidate'),file=output+'/Headway-Boston-Park-Street-Exit-6.html';mkdirSync(output,{recursive:true});
const mobile=process.env.PARK_TOUCH==='1';
const audioBench=await build({stdin:{contents:`
 import {makeParkExit6Audio as audio,parkExit6AudioField as field} from '../src/park-exit6-audio.js';
 import {PARK_EXIT6 as P} from '../src/park-exit6-layout.js';
 window.runParkSound=async hz=>{
  const o=new OfflineAudioContext(2,hz*3,hz),a=audio(o);
  const bottom={x:.19,s:-1.36,y:-P.rise,zone:'unpaid',yaw:.13,t:0,gate:0,door:0};
  const street={x:.23,s:P.length+2.3,y:-.025,zone:'street',yaw:2.49,t:16,gate:0,door:1};
  a.update(bottom,{running:true});a.foot(.32);a.foot(.34);
  a.update({...bottom,s:P.gateS+.37,t:1,gate:.92},{running:true});
  const b=await o.startRendering(),L=b.getChannelData(0),R=b.getChannelData(1);let finite=0,power=0,peak=0,stereo=0;
  for(let i=0;i<L.length;i++){finite+=Number.isFinite(L[i])&&Number.isFinite(R[i]);power+=(L[i]**2+R[i]**2)*.5;peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));stereo+=(L[i]-R[i])**2;}
  const q={L:L.length,finite,peak,rms:Math.sqrt(power/L.length),stereo:Math.sqrt(stereo/L.length),state:a.state(),begin:field(bottom),end:field(street),stopped:field(bottom,{running:false})};a.dispose();return q;
 }
 `,resolveDir:resolve('qa'),sourcefile:'park-audio-proof.js'},bundle:true,write:false,target:'es2022',format:'iife'});
const b=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1028,height:736},hasTouch:mobile,isMobile:mobile,offline:true,reducedMotion:'reduce'});
 const cdp=mobile?await page.context().newCDPSession(page):null,err=[];
 page.on('pageerror',e=>{console.error(e.message);err.push(e.message)});
 page.on('console',e=>{if(e.type()==='error'){console.error(e.text());err.push(e.text());}});
 function change(key){return page.goto(pathToFileURL(file).href+'?qa=1'+(key||''),{waitUntil:'load',timeout:126000});}
 await change();await page.waitForFunction(()=>!!window.park,{},{timeout:96000});assert.deepEqual(err,[]);
 let button=null;if(mobile){const p=await page.locator('[data-key=KeyW]').boundingBox();assert(p);button={x:p.x+p.width*.5,y:p.y+p.height*.5};}
 const read=()=>page.evaluate(()=>park.read()),run=n=>page.evaluate(n=>park.go(n),n),trace=[];
 const shot=async (name,pose=null)=>{
  if(process.env.NO_PICS)return;
  const r=await page.evaluate(u=>{if(u)park.scan(u);else park.draw();return {image:document.querySelector('canvas').toDataURL('image/jpeg',.94),metrics:park.metrics()};},pose);
  writeFileSync(output+'/'+name+'.jpg',Buffer.from(r.image.split(',')[1],'base64'));return r.metrics;
 };
 const walk=async (z,next={},canBreak=false)=>{
  const p=await read(),distance=Math.hypot(p.x-z[0],p.s-z[1]);assert(distance>.02);await page.evaluate(a=>park.face(a),[...z,next.pitch??-.036]);
  if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[button]});else await page.keyboard.down('w');
  const seg=await run(Math.round(distance/.0411667));trace.push(...seg);
  if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up('w');
  const q=seg.at(-1),diff=Math.hypot(q.x-z[0],q.s-z[1]);
  if(!canBreak)assert(diff<.107,JSON.stringify({goal:z,p,q,diff}));return q;
 };
 if(!mobile){
  await page.evaluate(()=>document.querySelector('aside').style.display='block');
  assert.equal(await page.locator('[data-sound]').getAttribute('aria-pressed'),'false');
  await page.locator('[data-sound]').click();await page.waitForFunction(()=>park.audio().running==='running');
  await page.evaluate(()=>document.querySelector('aside').style.display='');
 }
 await shot('01-paid-approach');
 for(const q of [W.corner,W.gate,W.beyond,W.toe])await walk(q);
 await shot('02-number-375');
 const enters=await walk([0,.32],{pitch:.43},true);assert.equal(enters.zone,'belt');
 await shot('03-board-moving-belt');
 const a=await run(346);trace.push(...a);assert(a.at(-1).y>enters.y+2.7);await shot('04-slope-continuous');
 const g=await run(930);trace.push(...g);assert(g.at(-1).zone==='street');await shot('05-physical-upper-sill');
 for(const p of [W.drip,W.sidewalk,W.lookBack])await walk(p);
 const max=Math.max(...trace.map(p=>p.d)),labels=trace.map(p=>p.zone).filter((x,i,a)=>i===0||x!==a[i-1]);
 assert.deepEqual(labels,['paid','unpaid','belt','street']);assert(max<.069&&trace.at(-1).y>-.18);assert(!trace.some(p=>!Number.isFinite(p.y)));
 let audioReceipt;
 if(!mobile){
  const interactive=await page.evaluate(()=>park.audio());
  assert(interactive.enabled&&interactive.mix.clinks>=1&&interactive.mix.swishes>=1&&!interactive.mix.hasFareAcceptanceCue,JSON.stringify(interactive));
  await page.addScriptTag({content:audioBench.outputFiles[0].text});
  const passes=[];
  for(const h of [22050,44100,48000]){
   const receipt=await page.evaluate(h=>window.runParkSound(h),h);
   assert(receipt.L===3*h&&receipt.finite===receipt.L&&receipt.peak>.009&&receipt.peak<.8&&receipt.stereo>.00042,JSON.stringify(receipt));
   assert.equal(receipt.state.clinks,1);assert.equal(receipt.state.nativeImpulseRate,h);assert(!receipt.state.hasFareAcceptanceCue);
   assert.equal(receipt.stopped.motor,0);assert(receipt.end.spill>.99&&receipt.begin.spill<.025);
   passes.push(receipt);
  }
  audioReceipt={interactive,passes};
 }
 const look=(q,from,pitch)=>[...from,'street',Math.atan2(q[0]-from[0],q[1]-from[1]),pitch,1,60];
 const metric=await shot('06-kiosk-from-sidewalk',look([0,P.length],W.lookBack,.117));
 if(!process.env.NO_PICS){
  const scan=await page.evaluate(u=>{park.scan(u);return park.ray([-.72,.26]);},look([0,P.length],W.lookBack,.117));
  assert(!scan.some(a=>a.instance!==undefined&&Math.abs(a.matrix[5])>43),'oversized tree in matched exterior');
 }

 if(!process.env.NO_PICS&&!mobile)await shot('06b-st-paul-frontage',look([6.43,35.69],W.lookBack,.173));
 if(!process.env.NO_PICS)await page.evaluate(u=>park.scan(u),look([0,P.length],W.lookBack,.117));
 await walk(W.sidewalk,{},true);await walk(W.drip,{},true);
 const reverse=await walk([0,P.length-1.6],{},true);assert.equal(reverse.zone,'street');assert(reverse.s>P.length-.000001,'outside must not enter');
 if(!mobile&&!process.env.NO_PICS){
  await change('&dusk=1');await page.waitForFunction(()=>!!window.park);
  await shot('07-blue-hour-kiosk',look([0,P.length], W.lookBack,.098));
 }
 if(!mobile){
  await change('&stopped=1');await page.waitForFunction(()=>!!window.park);
  for(const q of [W.corner,W.gate,W.beyond,W.toe])await walk(q);
  const stopped=await walk([0,1.06],{},true);assert(stopped.zone==='unpaid'&&stopped.carry===0);
  assert.equal((await run(54)).at(-1).y,-P.rise);
 }
 assert.deepEqual(err,[]);const out={trace:trace.length,max,labels,mobile,metric,audioReceipt,reverse:{s:reverse.s,zone:reverse.zone},errors:err};
 writeFileSync(output+(mobile?'/mobile-checks.json':'/desktop-checks.json'),JSON.stringify(out,null,2)+'\n');console.log(out);
}finally{await b.close();}
