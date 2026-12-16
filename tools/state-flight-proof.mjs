import {build} from 'esbuild';
import {chromium} from 'playwright';
import {writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out=resolve(process.argv[2]??'qa/state-plaza/output-flight');mkdirSync(out,{recursive:true});
const r=await build({entryPoints:['qa/state-plaza/flight-view.js'],write:false,bundle:true,format:'iife',target:'es2022'});
const file=out+'/preview.html';
writeFileSync(file,`<!doctype html><html><head><title>Headway Boston · Washington Mall</title><meta name="viewport" content="width=device-width, initial-scale=1"><style>
*{box-sizing:border-box}body{margin:0;background:#21201e;color:#d9d5c8;font:14px system-ui;overflow:hidden}canvas{width:100vw;height:100vh;display:block;touch-action:none}
aside{position:absolute;bottom:15px;left:15px;border:1px solid #c8ba9750;background:#1c1b16dd;padding:12px 14px;width:min(92vw,500px);border-radius:5px;}
strong{display:block;line-height:1.3;font-size:18px;color:#f2ead6;margin:0 0 4px}
button,a{color:#ece7d4;font:inherit;padding:5px 8px;margin:6px 6px 0 0;border:1px solid #807357;background:#494232;cursor:pointer;display:inline-block;text-decoration:none;border-radius:3px;}
.small{font-size:11px;color:#c5bbaa;margin-top:5px}
body[data-qa] aside{display:none}
</style></head><body><canvas aria-label="A walkable model of the Washington Mall lower stair and escalator"></canvas>
<aside><strong>State · Washington Mall</strong><output></output><div>Walk with W A S D. Drag or use arrows to look. Press E at a fare reader.</div>
<button data-view="street">Street</button><button data-view="fare">Fare hall</button><button data-view="head">Upper landing</button><button data-view="toe">Lower landing</button><a id="mode"></a>
<div class="small">Independent stair and escalator study. Operating mode is illustrative, not live service.</div></aside>
<script>const s=new URLSearchParams(location.search);if(s.has('qa'))document.body.dataset.qa='1';const a=document.getElementById('mode');a.href=s.has('stopped')?'?':'?stopped=1';a.textContent=s.has('stopped')?'Test running':'Test stopped';</script>
<script>`+r.outputFiles[0].text+'</script></body></html>');
const b=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:{width:1280,height:870},offline:true}),err=[];
 p.on('pageerror',e=>{err.push(String(e));console.error('page error:',e);});p.on('console',e=>{if(e.type()==='error')err.push(e.text())});
 const load=async(flags='')=>{
  await p.goto(pathToFileURL(file).href+'?qa=1&'+flags,{waitUntil:'load',timeout:115000});
  for(let i=0;i<80;i++){if(err.length)throw new Error(err.join(' '));if(await p.evaluate(()=>Boolean(window.flight)))return;await p.waitForTimeout(950);}throw new Error('flight never initialized');
 };
 const snap=async name=>{
  const image=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.94));
  writeFileSync(out+'/'+name+'.jpg',Buffer.from(image.split(',')[1],'base64'));
 };
 const start=async name=>p.evaluate(n=>flight.view(n),name);
 const tick=async n=>p.evaluate(i=>flight.go(i),n);
 const read=async()=>p.evaluate(()=>flight.get());
 const draw=async()=>p.evaluate(()=>flight.draw());
 const key=async(code,n)=>{await p.keyboard.down(code);const trace=await tick(n);await p.keyboard.up(code);return trace;};
 await load();
 const points=await p.evaluate(()=>flight.streetWaypoints);
 const walk=async(to)=>{
  const from=await read(),count=Math.round(Math.hypot(to[0]-from.x,to[1]-from.z)*25);
  await p.evaluate(a=>flight.face(a),to);
  const frames=await key('w',count);
  const a=frames.at(-1);assert(Math.hypot(a.x-to[0],a.z-to[1])<.059,JSON.stringify([a,to]));
  return frames;
 };
 for(const v of ['street','plaza','streetRim','streetStair','streetToe','streetBack']){await start(v);await snap(v);}
 await start('street');const streetWalk=[];
 for(const k of ['toe','turning','sideHall','hallTurn','towardReader'])streetWalk.push(...await walk(points[k]));
 assert(streetWalk.some(a=>a.storey==='street')&&streetWalk.some(a=>a.storey==='upper-stair')&&streetWalk.some(a=>a.storey==='hall'));
 await draw();await snap('street-to-fare');
 const gateZ=-8.5344;
 await walk([.59,gateZ-.64]);await p.keyboard.press('e');const actualEntry=await walk([.59,-7.12]);assert(actualEntry.some(t=>t.paid));
 await walk([-1.19,-5.11]);await walk([-1.19,14.42]);assert((await read()).z>14.36);
 const fullBack=[];
 for(const at of [[.829,14.42],[.829,13.45]])fullBack.push(...await walk(at));
 await p.evaluate(a=>flight.face(a),[.829,11]);
 const onto=await key('w',20);assert(onto.some(t=>t.belt));fullBack.push(...onto);
 const completeRide=await tick(982);assert(completeRide.some(t=>t.belt));assert((await read()).z<-.81);
 await walk([.59,-2.04]);const actualExit=await walk([.59,-9.94]);assert(actualExit.some(t=>t.receipt==='state-132')&&!actualExit.at(-1).paid);
 for(const k of ['hallTurn','sideHall','turning','toe','outside'])streetWalk.push(...await walk(points[k]));
 assert((await read()).storey==='street');await draw();await snap('fare-to-street');
 await start('fare');await snap('fare-unpaid');
 const blocked=await key('w',180);
 assert(!blocked.at(-1).paid&&blocked.at(-1).z<-8.5344);
 await p.keyboard.press('e');
 const entry=await key('w',89);assert(entry.some(t=>t.receipt==='state-131')&&entry.at(-1).paid);
 await draw();await snap('fare-enter');
 const leaving=await key('s',130);assert(leaving.some(t=>t.receipt==='state-132')&&!leaving.at(-1).paid);
 await start('fareSide');const service=await key('w',88);assert(!service.at(-1).paid&&service.at(-1).z<-8.5344);
 await start('farePaid');await snap('fare-paid');
 for(const name of ['head','approach','stair','converse','toe','tread']){
  await start(name);await snap(name);
 }
 await start('stair');const stairDown=await key('w',355);assert((await read()).z>13.5);await draw();await snap('stair-down');
 const stairUp=await key('s',360);assert((await read()).z<0);await draw();await snap('stair-up');
 await start('toe');const embark=await key('w',71);assert(embark.some(t=>t.belt));
 await draw();await snap('ride-start');
 const ride=[];
 for(let i=0;i<12;i++){ride.push(...await tick(82));if(i===4||i===8){await draw();await snap('ride-'+(i===4?'mid':'upper'));}}
 assert(ride.some(t=>t.belt));assert(!ride.at(-1).belt);const finish=await read();assert(finish.z<-.815&&finish.z>-.85);await draw();await snap('ride-comb');
 const next=await key('w',42);assert((await read()).z<-2.40);
 const metrics=await p.evaluate(()=>flight.metrics());assert(metrics.webgl2&&metrics.calls<155);
 await load('stopped=1');await start('toe');await snap('stopped-toe');
 const stopped=await key('w',155);assert(!stopped.some(t=>t.belt));assert((await read()).z>13.21);
 await start('stair');const outside=await key('w',355);assert((await read()).z>13.5);
 await p.goto(pathToFileURL(file).href);await p.waitForFunction(()=>document.documentElement.dataset.sceneReady==='yes');
 assert(await p.evaluate(()=>document.querySelector('aside').getBoundingClientRect().width>300));
 const pending=[...streetWalk,...actualEntry,...fullBack,...completeRide,...actualExit,...blocked,...entry,...leaving,...service,...stairDown,...stairUp,...embark,...ride,...next,...stopped,...outside];
 const outQA={metrics,errors:err,frames:pending.length,maxWalkM:Math.max(...pending.map(x=>x.distance)),
  maxPassiveM:Math.max(...ride.map(x=>x.distance)),fixedStairDropM:stairUp.at(-1).y-stairDown.at(-1).y,
  passiveSegmentEnd:finish.z,paidEntry:entry.at(-1).receipt,paidExit:leaving.at(-1).receipt,serviceDoorClosed:service.at(-1).z<-8.5344,stoppedBarrierDistance:stopped.at(-1).z,streetFrames:streetWalk.length,continuousStreetFareLowerAndBack:true,streetDropM:streetWalk[0].y-Math.min(...streetWalk.map(f=>f.y)),carriedFrames:ride.filter(x=>x.belt).length};
 assert.equal(err.length,0,err.join('\n'));assert(outQA.maxWalkM<.069&&outQA.maxPassiveM<.017);
 writeFileSync(out+'/checks.json',JSON.stringify(outQA,null,2));console.log(outQA);
}finally{await b.close();}
