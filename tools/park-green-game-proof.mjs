// Playable transfer replay, not a record of actual MBTA trips. Route real V3
// transport through fixtures so the browser decodes and ages each report itself.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {distanceMeters,scheduledPlatformCalls} from '../src/transit.js';

const quality=process.env.QUALITY||'low';
const dir=process.env.OUT||'qa/journeys/live-transfer-'+quality;
const snapshots=process.env.SNAP!=='0';
mkdirSync(dir,{recursive:true});
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url),'utf8'));
const network=read('network.json'),timetable=read('transit-schedule.json'),scenes={},errors=[];
const route=id=>network.paths.find(p=>p.id===id);
const A=route('Red-3-0'),B=route('Green-B-812-0'),C=route('Green-C-832-0'),E=route('Green-B-812-1');
const base=Date.parse('2026-12-12T17:00:00Z')/1000;
const demoMidnight=Date.parse('2026-12-10T05:00:00Z')/1000;
const station='place-pktrm';
const stop=p=>p.stops.find(s=>s.parentId===station);
const localIndex=B.stops.indexOf(stop(B));
const published=scheduledPlatformCalls(timetable,[{path:B,index:localIndex,stop:stop(B),direction:B.direction}],
 demoMidnight+16*3600+27*60,{limit:1})[0];
assert.equal(published.stop.id,'70196');

function position(path,d){
 let start=0;
 for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],length=distanceMeters(a,b);
  if(length&&d<=start+length){
   const k=Math.max(0,(d-start)/length);
   return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
  }
  start+=length;
 }
 throw Error('Fixture outside published shape: '+path.id+' '+d);
}

const relation=(type,id)=>({data:{type,id}});
const idRed='qa-v3-green-3671',idGreen='qa-v3-green-3816';
function fixture(path,id,now,{offset=0,status='STOPPED_AT',age=0,s=stop(path),speed=null}={}){
 const coords=position(path,stop(path).d+offset);
 const tripId=id+'-trip';
 return {
  vehicle:{type:'vehicle',id,attributes:{label:id.split('-').at(-1),revenue:'REVENUE',direction_id:path.direction,
   current_status:status,current_stop_sequence:s.sequence,updated_at:new Date(Math.round((now-age)*1000)).toISOString(),
   longitude:coords[0],latitude:coords[1],bearing:null,speed},
   relationships:{route:relation('route',path.route),trip:relation('trip',tripId),stop:relation('stop',s.id)}},
  related:[
   {type:'trip',id:tripId,attributes:{headsign:path.headsign},relationships:{route_pattern:relation('route_pattern',path.patternId)}},
   {type:'stop',id:s.id,attributes:{name:s.name},relationships:{parent_station:relation('stop',s.parentId)}},
  ],
 };
}
const fleet=rows=>({data:rows.map(s=>s.vehicle),included:rows.flatMap(s=>s.related)});
let response=fleet([fixture(E,idRed,base)]),requests=0;
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const touch=process.env.TOUCH==='1';const page=await browser.newPage({viewport:touch?{width:412,height:800}:{width:960,height:590},deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
 page.setDefaultTimeout(160000);
 await page.addInitScript(start=>{
  window.__fixtureTime=start;
  Date.now=()=>Math.round(window.__fixtureTime*1000);
 },base);
 await page.route(/^https?:\/\//,async request=>{
  const url=new URL(request.request().url());
  if(url.hostname!=='api-v3.mbta.com'||!['/vehicles','/alerts'].includes(url.pathname)){
   await request.abort();return;
  }
  if(url.pathname==='/vehicles')requests++;
  await request.fulfill({json:url.pathname==='/vehicles'?response:{data:[]},headers:{
   'access-control-allow-origin':'*','content-type':'application/vnd.api+json',
  }});
 });
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,600))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text().slice(0,350))});
 await page.goto(pathToFileURL(process.env.BUILD||'qa/app/Headway-Boston.html').href+'?parkGreen=1'+(process.env.PHOTON==='0'?'&parkPhoton=0':''));
 await page.waitForFunction(id=>window.__railTest?.atlas?.data&&window.__railTest.traffic.lastLive.some(v=>v.id===id),idRed);
 await page.evaluate(async({quality,idRed})=>{
  const {game:g,traffic,settings}=window.__railTest;
  clearTimeout(traffic.timer);
  g.tick=()=>{};settings.quality=quality;settings.sound=false;settings.hints=true;
  const initial=traffic.lastLive.find(v=>v.id===idRed);
  await g.start(initial,'ride');
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  g.world.resolution=1;g.world.resize();
  window.liveTransfer=(seconds,paint,until)=>{
   const {journey:j,world:w}=g,{a}=j;
   for(let i=0;i<Math.round(seconds*10);i++){
    window.__fixtureTime+=.1;
    j.advance(.1);
    if(until==='passage'&&w.passage||until==='platform'&&!j.transfers.active||
       until==='boardable'&&a.canCross||until==='car'&&!a.outside)break;
   }
   if(paint)w.render(g.params());
   g.audioTick();g.updateHUD();
   const r=g.run,q=j.current,t=j.transfers.walk,incoming=w.incoming;
   const el=id=>document.getElementById(id);
   return {time:window.__fixtureTime,elapsed:+j.elapsed.toFixed(1),location:a.location,stop:a.station?.id,stage:t?.stage,
    passMode:t?.target.wait.mode,step:t?.step,route:r.path.route,path:r.path.id,headsign:r.path.headsign,
    live:j.live,runLive:r.live,followLive:g.isLiveFollow,mode:q?.mode,traffic:traffic.mode,paused:g.paused,rate:g.rate,
    vehicle:r.vehicle.id,trip:r.vehicle.tripId,doors:r.door,speed:r.speed,age:r.liveReportAge,
    offered:q?.vehicle?.id,offeredTrip:q?.vehicle?.tripId,offeredStop:q?.stop?.id,phase:q?.phase,shown:q?.visible,
    stock:incoming?.info.vehicle?.id,boardable:a.canCross,permitted:q?.canBoard,eligible:q?.next?.id,
    retained:q?.lastReport?.id,status:el('serviceStatus').textContent,skip:!el('skipWait').hidden,
    pause:!el('pause').hidden,rateButton:!el('rate').hidden,crossing:!!a.cross,
    observed:traffic.lastLive.map(p=>({id:p.id,stop:p.stopId,path:p.pathId,age:window.__fixtureTime-p.updated,status:p.status})),
    scheduledCount:traffic.current.filter(v=>v.isScheduled).length,
    safe:!a.outside||!a.nav||a.nav.canStand(a.d,a.x,{side:a.side,radius:.205}),
    webgl:paint?w.renderer.getContext().getError():null};
  };
 },{quality,idRed});

 assert.equal(await page.evaluate(()=>__railTest.game.run.frame.parkGreenTrack),4);
 const cdp=touch?await page.context().newCDPSession(page):null;
 await page.evaluate(()=>liveTransfer(1.8,false));
 await page.locator('#quickOff').click();
 let join=await page.evaluate(()=>liveTransfer(6,true,null));
 assert.equal(join.stop,'70200',JSON.stringify(join));
 const {PARK_GREEN_WALK:W,PARK_GREEN:P}=await import('../src/park-green-layout.js');
 const {parkRailLocal,parkRailWorld}=await import('../src/park-green-fit.js');
 const portable=await page.evaluate(()=>{
  const {game:g}=__railTest, {w,a}=g.journey,f=g.run.frame;
  return [a.d,a.x,a.y,w.camera.position.toArray(),f.point(a.d,a.x,a.y).toArray()];
 });console.log('Starting passenger',join,portable);
 const dir=process.env.OUT||'../park-green-evidence/game';
 async function read(paint=false){
  return page.evaluate(paint=>{
   const {game:g}=__railTest,{a,w}=g.journey,k=w.parkGreen,p=k.state;
   if(paint)w.render(g.params());
   const f=a.platformFrame??g.run.frame;
   return {pos:p?[p.x,p.s]:null,absolute:p?w.pan:null,point:p?null:f.point(a.d,a.x,a.y).toArray(),
    zone:p?.zone??(k.selected.track===4?'east-deck':'west-deck'),slot:k.selected.id,source:g.run.vehicle.id,
    near:k.slots.map(s=>[s.id,s.info?.phase,s.info?.vehicle?.id]),yaw:f.yaw(a.d),stop:a.station.id};
  },paint);
 }
 function local(p){return p.pos??parkRailLocal(p.point[0],p.point[2]);}
 async function face(goal,tilt=.2){
  const p=await read(),r=parkRailWorld(...local(p)),q=parkRailWorld(...goal);
  const yaw=Math.atan2(r[0]-q[0],r[1]-q[1]);
  await page.evaluate(([y,tilt])=>{const {w,a}=__railTest.game.journey;w.pan=y-(w.siteState?0:(a.platformFrame??w.run.frame).yaw(a.d));w.tilt=tilt;},[yaw,tilt]);
 }
 async function advance(){
  return page.evaluate(()=>{const {game:g}=__railTest;window.__fixtureTime+=1/30;g.journey.advance(1/30);});
 }
 async function leg(name){
  const goal=W[name];let p=await read();
  await face(goal);
  if(touch){
   const pad=await page.locator('#movePad').boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pad.x+pad.width*.5,y:pad.y+pad.height*.19}]});
  }else await page.keyboard.down('w');
  let max=0,count=0;
  while(count<1000&&Math.hypot(local(p)[0]-goal[0],local(p)[1]-goal[1])>.115){
   const before=local(p),distance=Math.hypot(before[0]-goal[0],before[1]-goal[1]);
   await face(goal);
   const n=Math.max(1,Math.min(12,Math.round(distance*19.5)));
   const trace=await page.evaluate(n=>{
    const {game:g}=__railTest,{a,w}=g.journey,out=[];
    for(let i=0;i<n;i++){
     window.__fixtureTime+=1/30;g.journey.advance(1/30);
     const deck=w.parkGreen?.state,f=a.platformFrame??g.run.frame;
     out.push([deck?[deck.x,deck.s]:f.point(a.d,a.x,a.y).toArray(),!!deck,g.run.vehicle.id]);
    }return out;
   },n);
   let old=before;for(const [v,inHall,source] of trace){
    const q=inHall?v:parkRailLocal(v[0],v[2]);max=Math.max(max,Math.hypot(q[0]-old[0],q[1]-old[1]));old=q;
    assert.equal(source,idRed);assert(max<.09,'walk jump');
   }
   count+=n;p=await read();
  }
  if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up('w');
  assert(count<1000,JSON.stringify({name,p,goal,got:local(p)}));console.log('Leg',name,p.zone,count,max);
 }
 async function graphics(tag){
  if(!snapshots)return;
  const result=await page.evaluate(async()=>{
   const g=__railTest.game,w=g.world,gl=w.renderer.getContext();
   const samples=[];
   for(let i=0;i<4;i++){
    const start=performance.now();w.render(g.params());gl.finish();
    await new Promise(requestAnimationFrame);samples.push(performance.now()-start);
   }
   const info=w.renderer.info.render;
   w.render(g.params());
   return {png:w.renderer.domElement.toDataURL('image/png').split(',')[1],width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,calls:info.calls,triangles:info.triangles,
    medianMs:samples.slice(1).sort((a,b)=>a-b)[1],gl:gl.getError()};
  });
  const {png,...stats}=result;
  console.log('Graphics',tag,stats,performance.now().toFixed(0));
  assert.equal(result.gl,0);
  writeFileSync(dir+'/'+(touch?'touch-':'')+tag+'.png',Buffer.from(png,'base64'));
 }
 for(const n of ['eastSill','eastUpper','eastStairsMid','eastToe','eastTurn','lowerMid','westTurn','westToe','westStairsMid','westUpper','westSill','westAisle','track2View']){
   await leg(n);if(n==='lowerMid'){await face(P.hall.at(-.05,0),-.012);await graphics(n);}if(n==='track2View'){await graphics(n);}
 }
 const old=await read();assert.equal(old.zone,'west-deck');assert.equal(old.source,idRed);
 response=fleet([fixture(B,idGreen,await page.evaluate(()=>window.__fixtureTime))]);
 await page.evaluate(async()=>{const traffic=__railTest.traffic; await traffic.poll();});
 let after;
 for(let i=0;i<13;i++){
  after=await page.evaluate(()=>liveTransfer(4,false));
  if(after.permitted)break;
  response=fleet([fixture(B,idGreen,await page.evaluate(()=>window.__fixtureTime))]);
  await page.evaluate(()=>__railTest.traffic.poll());
 }
 console.log('Arrival progression',after.phase,after.permitted);
 await read(true);
 assert.equal((await read()).source,idRed);
 const boarding=await page.evaluate(id=>{
  const j=__railTest.game.journey;
  const slot=j.w.parkGreen.slots.find(t=>t.info?.vehicle?.id===id&&t.info?.canBoard);
  if(!slot)return null;
  // Inspect service state only. The rider stays where they walked.
  const s=j.w.parkGreen;
  return {slot:slot.id,visible:!!slot.entry,phase:slot.info.phase,selected:s.selected.id};
 },idGreen);
 assert(boarding?.visible,JSON.stringify({after,boarding}));
 const result=await page.evaluate(()=>{
  const {game:g}=__railTest,j=g.journey;j.interact();
  for(let i=0;i<240&&j.a.outside;i++){window.__fixtureTime+=1/30;j.advance(1/30);}
  return {onboard:!j.a.outside,id:g.run.vehicle.id,trip:g.run.vehicle.tripId,path:g.run.path.id,track:g.run.frame.parkGreenTrack,live:g.run.live};
 });
 assert.deepEqual(result,{onboard:true,id:idGreen,trip:idGreen+'-trip',path:B.id,track:2,live:true});
 console.log('Boarded through real door',result);
 assert(after.traffic==='live'||after.live===true);
 assert.deepEqual(errors,[]);console.log('PASS continuous live-mode deck transfer, original train unchanged',after);
}finally{await browser.close();}
