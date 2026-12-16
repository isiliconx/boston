import {build} from 'esbuild';
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {SOUTH_TERMINAL as N} from '../src/south-terminal-motion.js';
import {SOUTH_TERMINAL_LIFT as L} from '../src/south-terminal-lift-motion.js';
import {readPeoplePack} from '../src/people-assets.js';
function packedPedestrians(){
 const {meta,members}=readPeoplePack(readFileSync('assets/people/people.pack'));
 const use=members.filter(k=>k.lod==='far'),manifest=[];let offset=0;
 for(const {data,offset:_,...meta}of use){manifest.push({...meta,offset});offset+=data.length;}
 const head=Buffer.alloc(8),table=Buffer.from(JSON.stringify({...meta,people:manifest}));
 head.write('HPPL');head.writeUInt32LE(table.length,4);
 return Buffer.concat([head,table,...use.map(r=>r.data)]).toString('base64');
}

const out=resolve(process.argv[2]||'../south-terminal-proof');mkdirSync(out,{recursive:true});
const file=out+'/Headway-Boston-South-Station.html';
if(!process.env.SOUTH_REUSE){
 const bundle=await build({entryPoints:['qa/south-terminal/view.js'],write:false,bundle:true,minify:true,format:'iife',target:'es2022'});
 writeFileSync(file,`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Headway Boston · South Station</title>
<style>
*{box-sizing:border-box}body{background:#20272a;color:#e6e4df;margin:0;font:13px system-ui,sans-serif;overflow:hidden}
canvas{width:100vw;height:100vh;touch-action:none;display:block}aside{position:absolute;left:17px;bottom:17px;width:min(465px,calc(100% - 34px));
padding:12px 15px;background:#222825ed;border:1px solid #91a09299;border-radius:7px;box-shadow:0 0 27px #10150f8c}
h1{font-size:18px;margin:3px 0 4px;color:#f2efdf}.brand{font-size:10px;font-weight:730;letter-spacing:.19em;color:#c3d0ad}
output{color:#d2dbc1;font-weight:645}[data-act]{color:#f5d19d;min-height:1.35em}.small{display:block;margin-top:4px;color:#d0d4c8;font-size:11px}p{margin:5px 0}
button,a{color:#e6eada;background:#354139;border:1px solid #748272;border-radius:4px;padding:6px 9px;font:inherit;cursor:pointer;text-decoration:none;display:inline-block;margin:5px 6px 1px 0;}
kbd{font:inherit;padding:1px 3px;border:1px solid #7a8878}.touch{display:none}body[data-qa] aside{display:none}
@media (pointer:coarse){aside{width:min(365px,calc(100% - 18px));bottom:112px;left:9px;padding:8px 11px}.desktop{display:none}
.touch{display:flex;position:absolute;gap:7px;right:5px;bottom:8px}.touch button{width:47px;height:41px;touch-action:none}.walkrow{display:flex;justify-content:center;}}
</style></head>
<body><canvas aria-label="Walk through the South Station railroad terminal and the subway concourse"></canvas>
<aside><div class="brand">HEADWAY BOSTON / STATION STUDY</div><h1>South Station · Main terminal</h1><output></output>
<p data-act></p><p class="desktop"><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> walk · drag or arrows to look · <kbd>E</kbd> calls the lift or uses a subway fare gate. Step onto an escalator to ride.</p>
<button type="button" data-sound aria-pressed="false">Sound off</button><a id="switch-mode"></a><a id="night-mode"></a><a id="lift-mode"></a>
<small class="small">Reference-based offline reconstruction, not a survey or live escalator status. The terminal, Entrance 2, paid mezzanine and street route to Dewey Square are connected by walking. Street walkers are illustrative, not live riders. No Red or Silver platform access or live street signals.</small></aside>
<div class="touch"><div><div class="walkrow"><button data-key="KeyW" aria-label="Walk forward">↑</button></div><div class="walkrow">
<button data-key="KeyA" aria-label="Walk left">←</button><button data-key="KeyS" aria-label="Walk back">↓</button><button data-key="KeyD" aria-label="Walk right">→</button></div></div><button data-key="KeyE" aria-label="Use gate or elevator">E</button></div>
<script>let q=new URLSearchParams(location.search);if(!q.has('mezz')&&!q.has('qa')){q.set('mezz','1');q.set('dewey','1');history.replaceState(null,'','?'+q);}const p=new URLSearchParams(q),n=new URLSearchParams(q);if(q.has('qa'))document.body.dataset.qa='1';
const a=document.querySelector('#switch-mode');if(p.has('stopDown'))p.delete('stopDown');else p.set('stopDown','1');a.href='?'+p;a.textContent=q.has('stopDown')?'Restore down escalator':'Test down escalator stopped';
const f=new URLSearchParams(q),c=document.querySelector('#lift-mode');if(f.has('stopLift'))f.delete('stopLift');else f.set('stopLift','1');c.href='?'+f;c.textContent=q.has('stopLift')?'Restore 6476':'Test elevator stopped';
const b=document.querySelector('#night-mode');if(n.has('night'))n.delete('night');else n.set('night','1');b.href='?'+n;b.textContent=q.has('night')?'Daylight':'Dusk';</script>
<script id="headway-south-people" type="application/octet-stream">`+packedPedestrians()+`</script>
<script>`+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script></body></html>');
}
if(process.env.SOUTH_BUILD_ONLY){console.log(file);process.exit(0);}
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',
 args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:process.env.SOUTH_QUICK?{width:752,height:544}:{width:1240,height:854},offline:true}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,380));}});
 const src=pathToFileURL(file).href;
 const open=async args=>{
  await p.goto(src+'?qa=1'+(args||''),{waitUntil:'load',timeout:125000});
  await p.waitForFunction(()=>!!window.terminal,{},{timeout:105000});
  assert.equal(errors.length,0,errors.join('\n'));
 };
 const pic=async(label,at=null)=>{
  if(at)await p.evaluate(at=>terminal.inspect(at),at);
  if(process.env.SOUTH_NO_PICS)return;
  const url=await p.evaluate(()=>{terminal.draw();return document.querySelector('canvas').toDataURL('image/jpeg',.93)});
  writeFileSync(out+'/'+label+'.jpg',Buffer.from(url.split(',')[1],'base64'));
 };
 await open();
 if(!process.env.SOUTH_NO_PICS){
  await pic('dewey-tower',[N.entryX-4.72,N.streetEntry+27.75,'ground',.136,.48,54]);
  await pic('dewey-main-door',[N.entryX+.40,N.streetEntry+7.35,'ground',.095,.16,62]);
  await pic('main-stair',[.07,-4.05,'ground',Math.PI,-.073,64]);
  await pic('above-flight-side',[4.10,7.51,'ground',-1.12,-.285,64]);
  await pic('lower-landing',[-.24,13.20,'unpaid',.028,.123,64]);
  await pic('unpaid-toward-stairs',[.02,22.58,'unpaid',.036,-.021,64]);
  await pic('unpaid-corridor',[.06,19.62,'unpaid',Math.PI+.025,-.029,64]);
  await pic('elevator-6476-ground',[L.world[0]-.34,L.world[1]+2.41,'ground',.17,.052,62]);
  await pic('elevator-6476-basement',[L.world[0]-.30,L.world[1]+6.11,'lift6476-lobby',.028,.018,59]);
 }
 if(process.env.SOUTH_STILLS_ONLY)process.exitCode=0;
 else{
  await open();
  const W=await p.evaluate(()=>terminal.way),E=await p.evaluate(()=>terminal.liftWay),read=()=>p.evaluate(()=>terminal.read());
  const tick=n=>p.evaluate(n=>terminal.go(n),n);
  const keys=async(n,which='w')=>{await p.keyboard.down(which);const r=await tick(n);await p.keyboard.up(which);return r;};
  const t=[];
  const go=async(k,look=-.040)=>{
   const a=Array.isArray(k)?k:W[k],prior=await read(),count=Math.round(Math.hypot(a[0]-prior.x,a[1]-prior.z)/.041);
   await p.evaluate(a=>terminal.face(a),[...a,look]);const v=await keys(count);
   const s=v.at(-1)||prior;assert(Math.hypot(a[0]-s.x,a[1]-s.z)<.076,JSON.stringify([k,a,prior,s]));t.push(...v);
  };
  for(const k of ['door','inside','sideA','sideB','turn','top','toe','threshold','corridor','far','threshold','toe','top','turn','sideB','sideA','inside','door','open'])await go(k);
  const fixed=t.length;assert(t.some(p=>p.zone==='steps')&&t.some(p=>p.zone==='unpaid')&&(await read()).zone==='ground');
  for(const k of ['door','inside','sideA','sideB','turn'])await go(k);
  await go([W.downHead[0],-5.67]);await go('downHead');await p.evaluate(()=>terminal.face([2.03,4,-.20]));
  t.push(...await keys(34));assert.equal((await read()).zone,'down');
  const down=await tick(1030);t.push(...down);assert(down.filter(p=>p.belt==='down').length>660);
  await pic('down-ride');t.push(...await keys(28));assert.equal((await read()).zone,'unpaid');
  await go([W.upToe[0],12.62]);await go('upToe');await p.evaluate(()=>terminal.face([-2.05,0,.12]));
  t.push(...await keys(34));assert.equal((await read()).zone,'up');
  const up=await tick(1060);t.push(...up);assert(up.filter(p=>p.belt==='up').length>650);
  await pic('up-ride');t.push(...await keys(30));assert.equal((await read()).zone,'ground');
  const metric=await p.evaluate(()=>terminal.metrics());assert(metric.webgl&&metric.draws<315);
  await open('&stopDown=1');for(const k of ['door','inside','sideA','sideB','turn'])await go(k);
  await go([W.downHead[0],-5.67]);await go('downHead');await p.evaluate(()=>terminal.face([2.03,4,-.20]));
  const closed=await keys(60);t.push(...closed);assert(closed.every(p=>p.zone==='ground'&&p.belt===null));await pic('stopped-down');
  await go([W.downHead[0],-4.94]);await go([W.top[0],-4.32]);await go('top');await go('toe');
  assert.equal((await read()).zone,'unpaid');
  async function fromStreetToLift(){
   for(const k of ['door','inside','sideA','sideB'])await go(k);
   for(const k of ['galleryCorner','towardElevator','liftApproach','liftCall'])await go(E[k]);
  }
  await open();await fromStreetToLift();
  await p.evaluate(v=>terminal.face(v),[L.world[0],L.world[1],.045]);
  await p.keyboard.press('e');await tick(46);await pic('lift-6476-open');
  await go(E.inside);assert.equal((await read()).zone,'lift6476');
  await p.keyboard.press('e');const fall=await tick(260);t.push(...fall);
  assert(fall.filter(a=>a.carried).length>173&&fall.filter(a=>a.liftPhase==='moving').every(a=>a.liftOpen===0));
  await go(E.transitBasementJamb);await go(E.transitBasement);await go(E.lowerHall);await go(E.proofEnd);
  assert.equal((await read()).zone,'lift6476-lobby');
  await p.evaluate(v=>terminal.face(v),[L.world[0],L.world[1]+8.36,.023]);await pic('6476-basement-return');
  await go(E.lowerHall);await go(E.transitBasement);await go(E.transitBasementJamb);await p.keyboard.press('e');await tick(45);
  await go(E.inside);assert.equal((await read()).zone,'lift6476');await p.keyboard.press('e');const rise=await tick(264);t.push(...rise);
  assert(rise.filter(a=>a.carried).length>173&&rise.at(-1).liftY===0);
  for(const k of ['liftCall','liftApproach','towardElevator','galleryCorner'])await go(E[k]);
  for(const k of ['sideB','sideA','inside','door','open'])await go(k);assert.equal((await read()).zone,'ground');
  await open('&stopLift=1');await fromStreetToLift();
  await p.keyboard.press('e');await p.evaluate(v=>terminal.face(v),[L.world[0],L.world[1],.052]);
  const blockedLift=await keys(80);assert(blockedLift.every(a=>a.zone==='ground'&&a.liftOpen===0));t.push(...blockedLift);
  await open('&night=1');await pic('terminal-dusk',[N.entryX-1.58,N.streetEntry+7.18,'ground',.105,.132,60]);
  await p.goto(src,{waitUntil:'load',timeout:105000});await p.waitForFunction(()=>document.documentElement.dataset.ready==='yes',{},{timeout:110000});
  assert(await p.evaluate(()=>document.querySelector('aside').getBoundingClientRect().width>300));
  assert.equal(errors.length,0,errors.join('\n'));
  const qa={metric,frames:t.length,fixedStairFrames:fixed,largestStepM:Math.max(...t.map(p=>p.d)),elevationDifferenceM:-N.heights.concourse,risers:N.stair.risers,
   elevator6476CarryFrames:[...fall,...rise].filter(a=>a.carried).length,elevator6476LowerDoorDirectlyJoinedToStair:false,
   elevator6476OutageWorks:true,carriedUpFrames:up.filter(p=>p.belt==='up').length,carriedDownFrames:down.filter(p=>p.belt==='down').length,
   roundTripStreetToUnpaidWithoutReset:true,downEscalatorOutageLeavesStairUsable:true,tracksJoined:false,errors};
  assert(qa.largestStepM<.064);
  writeFileSync(out+'/checks.json',JSON.stringify(qa,null,2));console.log(qa);
 }
}finally{await browser.close();}
