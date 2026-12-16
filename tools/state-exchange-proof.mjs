import {build} from 'esbuild';
import {chromium} from 'playwright';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {STATE_EXCHANGE as S} from '../src/state-exchange-motion.js';
import {exchangeWalkerModels} from '../src/state-exchange-walkers.js';
import {readPeoplePack} from '../src/people-assets.js';

function embeddedWalkers(){
 const {meta,members}=readPeoplePack(readFileSync('assets/people/people.pack'));
 const picked=members.filter(m=>exchangeWalkerModels.some(a=>a.id===m.id&&a.lod===m.lod));
 assert.equal(picked.length,exchangeWalkerModels.length);
 let offset=0;
 const people=picked.map(({data,offset:prior,...entry})=>{const o=offset;offset+=data.length;return {...entry,offset:o};});
 const manifest=Buffer.from(JSON.stringify({...meta,people}));
 const header=Buffer.alloc(8);header.write('HPPL');header.writeUInt32LE(manifest.length,4);
 return Buffer.concat([header,manifest,...picked.map(m=>m.data)]).toString('base64');
}

const out=resolve(process.argv[2]||'../headway-state-exchange-check');mkdirSync(out,{recursive:true});
const file=out+'/Headway-Boston-Exchange-Place.html';
if(!process.env.EXCHANGE_REUSE_BUILD){
const bundle=await build({entryPoints:['qa/state-plaza/exchange-view.js'],write:false,bundle:true,minify:true,format:'iife',target:'es2022'});
writeFileSync(file,`<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Headway Boston | State · Exchange Place</title>
<style>
*{box-sizing:border-box}body{margin:0;overflow:hidden;color:#e9e4d9;background:#242a29;font:13px system-ui,sans-serif}
canvas{display:block;width:100vw;height:100vh;touch-action:none}aside{position:absolute;left:18px;bottom:18px;max-width:min(465px,calc(100% - 36px));
background:linear-gradient(130deg,#171e20eb,#23282cdb);border:1px solid #9fb8bb66;padding:13px 17px 12px;border-radius:8px;box-shadow:0 4px 30px #10121571}
h1{font-size:19px;margin:4px 0 2px;font-weight:630;letter-spacing:-.012em}.brand{font:700 10px system-ui;color:#a1c2d0;letter-spacing:.20em}
output{color:#ccdce1;font-weight:590}p{margin:5px 0}kbd{padding:0px 3px;font:inherit;border:1px solid #63717a;border-radius:3px;background:#293139}
button,a{display:inline-block;margin:6px 8px 3px 0;padding:5px 9px;color:#dfedf1;text-decoration:none;border:1px solid #6f8994;background:#26373d;border-radius:4px;font:inherit;cursor:pointer}
small{display:block;color:#bdc5c0;font-size:11px;margin-top:5px}.task{color:#f3e4a8;min-height:1.3em;font-weight:620}.touch{display:none}
body[data-qa] aside{display:none}
@media(pointer:coarse){.touch{display:flex;position:absolute;gap:7px;bottom:8px;right:6px}.touch button{min-width:40px;min-height:39px;background:#213039e6;touch-action:none}.walkrow{display:flex;justify-content:center}.wide{display:none}
 aside{padding:9px 10px;bottom:121px;left:9px;max-width:min(325px,calc(100% - 18px))}}
</style></head><body><canvas aria-label="Walk around the Exchange Place entrance, stair and elevator at State Station"></canvas>
<aside><span class="brand">HEADWAY BOSTON / STATION STUDY</span><h1>State · Exchange Place</h1><output></output><p class="task" data-context></p>
<p class="wide"><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> walk · Drag or arrows to look · <kbd>E</kbd> interact</p>
<button data-sound type="button" aria-pressed="false">Sound off</button><a id="state-switch"></a>
<small>Offline reconstruction. Upper stair and elevator are separate routes to fare control. No live lift status, fare payment, or platform access. Elevator and walking sounds are synthesized.</small></aside>
<div class="touch" aria-label="Movement controls"><div><div class="walkrow"><button data-key="KeyW" aria-label="Walk forward">↑</button></div>
<div class="walkrow"><button data-key="KeyA" aria-label="Walk left">←</button><button data-key="KeyS" aria-label="Walk back">↓</button><button data-key="KeyD" aria-label="Walk right">→</button></div>
</div><button data-key="KeyE" aria-label="Interact">E</button></div>
<script>const s=new URLSearchParams(location.search);if(s.has('qa'))document.body.dataset.qa='1';const a=document.querySelector('#state-switch');a.href=s.has('out')?'?':'?out=1';a.textContent=s.has('out')?'Restore elevator':'Test elevator outage';</script>
<script id="headway-exchange-people" type="application/octet-stream">`+embeddedWalkers()+`</script>
<script>`+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script></body></html>');
}
if(process.env.EXCHANGE_BUILD_ONLY){console.log(file);process.exit(0);}
const b=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:process.env.EXCHANGE_QUICK?{width:760,height:530}:{width:1248,height:850},offline:true}),err=[];
 p.on('pageerror',e=>{err.push(String(e));console.error(String(e));});p.on('console',e=>{if(e.type()==='error')err.push(e.text());});
 const load=async(flags='')=>{
  await p.goto(pathToFileURL(file).href+'?qa=1'+flags,{waitUntil:'load',timeout:110000});
  await p.waitForFunction(()=>Boolean(window.exchangeWalk),{},{timeout:110000});
  await p.evaluate(()=>exchangeWalk.peopleReady);
  assert.equal(err.length,0,err.join('\n'));
 };
 const read=()=>p.evaluate(()=>exchangeWalk.read());
 const metric=()=>p.evaluate(()=>exchangeWalk.metric());
 const snap=async(name)=>{
  if(process.env.EXCHANGE_QUICK)return;
  const a=await p.evaluate(()=>{exchangeWalk.draw();return document.querySelector('canvas').toDataURL('image/jpeg',.935);});
  writeFileSync(out+'/'+name+'.jpg',Buffer.from(a.split(',')[1],'base64'));
 };
 const face=(to,pitch)=>p.evaluate(([a,b])=>exchangeWalk.face(a,b),[to,pitch]);
 const tick=n=>p.evaluate(n=>exchangeWalk.go(n),n);
 const key=async(n,which='w')=>{await p.keyboard.down(which);const a=await tick(n);await p.keyboard.up(which);return a;};
 const walk=async(to,pitch=-.033)=>{
  const a=await read(),n=Math.max(0,Math.round(Math.hypot(a.x-to[0],a.z-to[1])/.04));
  await face(to,pitch);const r=await key(n);
  const z=r.at(-1)||a;assert(Math.hypot(z.x-to[0],z.z-to[1])<=.066,'walk '+JSON.stringify([a,to,z]));
  return r;
 };
 const shots=[['arcade',[.38,-4.25,'street',.155,-.044]],
 ['outside-oblique',[3.05,-5.36,'street',.49,.075]],['street-canyon',[13.94,-4.38,'street',1.20,.02]],
 ['lift-exterior',[-2.27,-1.93,'street',.027,.103]],['top-stair',[0,-1.10,'street',0,-.38]],
 ['reverse-stair',[-.15,4.88,'stairs',Math.PI,.35]],['paid-detail',[-5.34,11.48,'hall',2.63,.081]]];
 await load();
 for(const [name,a]of (process.env.EXCHANGE_FAST?shots.filter(([name])=>['arcade','reverse-stair','paid-detail'].includes(name)):shots)){await p.evaluate(v=>exchangeWalk.inspection(v),a);await snap(name);}
 await load();const way=await p.evaluate(()=>exchangeWalk.way),trace=[];
 let streetRange=0;
 const go=async(k,z)=>trace.push(...await walk(Array.isArray(k)?k:way[k],z));
 const pass=async()=>{await go('reader');await p.keyboard.press('e');await tick(14);await go('paid');
  assert((await read()).fare.paid);await go([-7.95,11.55]);await face([-6.85,8.70],-.092);await snap('paid-view');await go('paid');await go('reader');
  assert.equal((await read()).fare.receipt,'state-226');};
 await go('stair');await go('stairToe',-.30);await face([-3.4,5.88],-.085);await snap('stair-foot');
 await go('stairTurn');await pass();await go('stairTurn');await go('stairToe');await go('stair',.23);await go('start');
 assert.equal((await read()).zone,'street');
 const stairFrames=trace.length;
 await go('liftStreet');await face([S.lifts.x,S.lifts.upper],.055);
 const closed=await key(48);trace.push(...closed);assert.equal((await read()).zone,'street');
 await p.keyboard.press('e');await tick(42);await snap('lift-open');
 await go('cab');assert.equal((await read()).zone,'cab');await face([S.lifts.x-.32,S.lifts.lower],-.085);
 await p.keyboard.press('e');const ride=[];ride.push(...await tick(112));await snap('riding');ride.push(...await tick(127));trace.push(...ride);
 assert(ride.filter(t=>t.carried).length>140&&ride.every(t=>t.zone==='cab')&&ride.filter(t=>t.phase==='moving').every(t=>t.open===0));
 await go('liftToe');assert.equal((await read()).zone,'hall');await face([S.lifts.x,S.lifts.lower],.083);await snap('arrived-below');await go('liftTurn');await pass();
 await go('liftTurn');await go('liftToe');await p.keyboard.press('e');await tick(42);await go('cab');
 await face([S.lifts.x+.8,1.42],-.071);await p.keyboard.press('e');const back=await tick(245);trace.push(...back);
 assert(back.some(t=>t.carried)&&back.every(t=>t.zone==='cab'));await go('liftStreet');await go('start');
 assert.deepEqual((await read()).zone,'street');
 await go([2.36,-6.03]);await go([3.12,-11.90]);await go([3.13,11.91]);
 await go([14.96,11.91]);await go([14.92,-4.01]);streetRange=(await read()).x;
 assert(streetRange>14.85);await go([14.96,11.91]);await go([3.12,11.91]);await go([3.12,-6.03]);await go('start');
 const metrics=await metric();assert(metrics.webgl2&&metrics.calls<380&&metrics.walkers===3);
 await load('&out=1');await go('liftStreet');await p.keyboard.press('e');await tick(110);
 await face([S.lifts.x,S.lifts.upper]);const blocked=await key(58);trace.push(...blocked);
 assert(blocked.every(x=>x.zone==='street'&&x.liftY===0&&x.open===0));
 await go('liftStreet');await go('stair');await go('stairToe');assert.equal((await read()).zone,'hall');
 await p.goto(pathToFileURL(file).href,{waitUntil:'load',timeout:110000});
 await p.waitForFunction(()=>document.documentElement.dataset.sceneReady==='yes',{},{timeout:100000});
 assert(await p.evaluate(()=>document.querySelector('[data-sound]').textContent==='Sound off'));
 await load();
 const crowd=()=>p.evaluate(()=>{exchangeWalk.draw();return exchangeWalk.pedestrians().filter(o=>o.at[0]>2&&o.at[0]<16.1);});
 const one=await crowd();await tick(21);const two=await crowd();
 assert.equal(one.length,3);assert(two.some((o,i)=>Math.abs(o.at[2]-one[i].at[2])>.32));
 await p.emulateMedia({reducedMotion:'reduce'});const reduced1=await crowd();await tick(30);const reduced2=await crowd();
 assert.deepEqual(reduced1.map(o=>o.at),reduced2.map(o=>o.at));await p.emulateMedia({reducedMotion:'no-preference'});
 const mobile=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,offline:true});
 mobile.on('pageerror',e=>err.push(String(e)));
 await mobile.goto(pathToFileURL(file).href+'?qa=1',{waitUntil:'load',timeout:110000});
 await mobile.waitForFunction(()=>Boolean(window.exchangeWalk),{},{timeout:100000});
 await mobile.evaluate(()=>exchangeWalk.peopleReady);
 const touchControl=await mobile.locator('[data-key="KeyW"]').boundingBox();assert(touchControl.width>=40);
 const touchSession=await mobile.context().newCDPSession(mobile);
 const x=touchControl.x+touchControl.width*.51,y=touchControl.y+touchControl.height*.51;
 await touchSession.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 const mobileWalk=await mobile.evaluate(()=>exchangeWalk.go(36));
 await touchSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert(mobileWalk.at(-1).z-mobileWalk[0].z>1.3);
 await mobile.close();
 assert.equal(err.length,0,err.join('\n'));
 const outQA={metrics,frames:trace.length,stairFrames,droppedM:-S.lower,elevatorCarryFrames:ride.filter(t=>t.carried).length+back.filter(t=>t.carried).length,
  maxCameraStepM:Math.max(...trace.map(x=>x.distance)),maxPassiveLiftStepM:Math.max(...[...ride,...back].map(x=>x.distance)),
  reducedMotionStopsSidewalkWalkers:true,mobileTouchWalkM:mobileWalk.at(-1).z-mobileWalk[0].z,activeFacility:S.lifts.id,walkedAcrossCongressToX:streetRange,doorOpenOnlyAtStop:true,secondClosedDoorBlocksShaft:true,stairStillOpenDuringTestOutage:true,allWalksReturnToInitialStreet:true,
  verifiedFare:{entry:S.fare.entry,exit:S.fare.exit},errors:err};
 assert(outQA.maxCameraStepM<.081&&outQA.maxPassiveLiftStepM<.035);
 writeFileSync(out+'/checks.json',JSON.stringify(outQA,null,2));console.log(outQA);
}finally{await b.close();}
