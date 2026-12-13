// Playable transfer replay, not a record of actual MBTA trips. Route real V3
// transport through fixtures so the browser decodes and ages each report itself.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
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
const idRed='qa-v3-red-1904',idGreen='qa-v3-green-3816';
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
let response=fleet([fixture(A,idRed,base)]),requests=0;
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:960,height:590},deviceScaleFactor:1});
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
 await page.goto(pathToFileURL('qa/app/Headway-Boston.html').href);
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
 const go=(seconds=0,paint=false,until=null)=>page.evaluate(([s,p,u])=>window.liveTransfer(s,p,u),[seconds,paint,until]);
 const stage=async rows=>{
  const now=await page.evaluate(()=>window.__fixtureTime);
  response=fleet(rows(now));
  await page.evaluate(async()=>{
   const traffic=window.__railTest.traffic;
   await traffic.poll();
   clearTimeout(traffic.timer);
  });
 };
 const log=async(name,state=null)=>{
  const s=state??await go(0,snapshots);
  assert.equal(s.safe,true,name+' unsafe player position');
  if(s.webgl!==null)assert.equal(s.webgl,0,name+' WebGL error');
  scenes[name]=s;
  console.log(name,JSON.stringify(s));
  if(snapshots)await page.screenshot({path:dir+'/'+name+'.jpg',quality:90});
  return s;
 };
 const waitSafe=s=>{
  assert.equal(s.location,'platform',JSON.stringify(s));
  assert.equal(s.stop,'70196');
  assert.equal(s.live,true);
  assert.equal(s.mode,'live');
  assert.equal(s.skip,false);
  assert.equal(s.pause,false);
  assert.equal(s.rateButton,false);
  assert.equal(s.paused,false);
  assert.equal(s.rate,1);
 };
 const reject=async(name)=>{
  await page.keyboard.press('e');
  const s=await log(name,await go(1));
  waitSafe(s);
  assert.ok(!s.boardable&&!s.permitted&&!s.crossing,JSON.stringify(s));
  return s;
 };

 const initial=await go(1.8);
 assert.equal(initial.vehicle,idRed);assert.equal(initial.path,A.id);assert.ok(initial.runLive&&initial.doors>.9);
 assert.equal(initial.observed[0].stop,'70075');
 await page.locator('#quickOff').click();await go(4.2);
 const red=await log('01-red-platform');
 assert.equal(red.stop,'70075');assert.equal(red.location,'platform');assert.ok(red.live&&red.boardable);
 await page.keyboard.press('t');
 const idx=await page.evaluate(()=>window.__railTest.game.journey.transfers.list.findIndex(
  x=>x.route==='Green-B'&&x.destination==='Boston College'));
 assert.ok(idx>=0);
 await page.locator('[data-do="transferSelect"][data-transfer="'+idx+'"]').click();
 const nextRed=A.stops[A.stops.indexOf(stop(A))+1];
 await stage(now=>[fixture(A,idRed,now,{offset:36,status:'IN_TRANSIT_TO',s:nextRed,speed:10})]);
 const hallway=await go(80,false,'passage');
 assert.equal(hallway.stage,'passage',JSON.stringify(hallway));assert.equal(hallway.passMode,'live');
 await go(3);
 await log('02-live-passage');
 await stage(()=>[]);
 await go(145,false,'platform');
 const linked=await log('03-live-green-platform');
 waitSafe(linked);assert.equal(linked.route,'Green-B');assert.ok(!linked.boardable&&!linked.permitted);

 // Put the overview on an actual archived boarding second with no live cars.
 // The live platform must still ignore that ready-to-board scheduled vehicle.
 await page.evaluate(({seed,id})=>{
  const {traffic,game:g}=window.__railTest;
  traffic.setTime(seed);traffic.refresh(true);
  g.journey.scheduleNow=traffic.scheduleTime;
  if(!traffic.current.some(vehicle=>vehicle.id===id&&vehicle.status==='STOPPED_AT'))throw Error('No exact scheduled candidate at the test clock');
 },{seed:published.arrival+5-demoMidnight,id:published.vehicle.id});
 const empty=await reject('04-no-timetable-fallback');
 assert.equal(empty.traffic,'schedule');assert.ok(empty.scheduledCount>0&&!empty.offered&&!empty.stock);
 await stage(now=>[fixture(C,'qa-v3-green-3652',now),fixture(E,'qa-v3-green-3618',now)]);
 const opposite=await reject('05-other-platforms-blocked');
 assert.deepEqual(opposite.observed.map(p=>p.stop),['70197','70200']);
 assert.ok(!opposite.offered&&!opposite.stock);

 await stage(now=>[fixture(B,idGreen,now,{offset:-12,status:'IN_TRANSIT_TO',speed:2.2})]);
 await go(1.3);
 const approach=await reject('06-approach-not-boarding');
 assert.equal(approach.offered,idGreen);assert.equal(approach.phase,'approach');
 await stage(now=>[fixture(B,idGreen,now)]);
 const fresh=await go(5.2,false,'boardable');
 waitSafe(fresh);assert.ok(fresh.boardable&&fresh.permitted&&fresh.offered===idGreen,JSON.stringify(fresh));
 assert.equal(fresh.offeredStop,'70196');
 await log('07-observed-at-berth');

 // Keep that same timestamp until it ages out of boarding, rather than
 // inventing an out-of-order older report after the doors already opened.
 await go(46-fresh.observed[0].age);
 const stale=await reject('08-stale-berth-refuses-entry');
 assert.equal(stale.retained,idGreen);assert.equal(stale.phase,'untracked');
 assert.ok(stale.observed[0].age>=45&&stale.observed[0].age<120);
 await stage(now=>[fixture(B,idGreen,now)]);
 const reopened=await go(5,false,'boardable');
 assert.ok(reopened.boardable&&reopened.permitted&&reopened.offered===idGreen,JSON.stringify(reopened));
 await page.keyboard.press('e');
 const boarded=await go(13,false,'car');
 assert.equal(boarded.location,'car',JSON.stringify(boarded));
 assert.equal(boarded.vehicle,idGreen);
 assert.equal(boarded.trip,reopened.offeredTrip);
 assert.equal(boarded.path,B.id);assert.equal(boarded.headsign,'Boston College');
 assert.ok(boarded.live&&boarded.runLive&&boarded.followLive&&!boarded.paused);
 await log('09-aboard-same-live-train');
 const nextGreen=B.stops[B.stops.indexOf(stop(B))+1];
 await stage(now=>[fixture(B,idGreen,now,{offset:19,status:'IN_TRANSIT_TO',s:nextGreen,speed:6.2})]);
 const departed=await go(7);
 assert.equal(departed.location,'car');assert.equal(departed.vehicle,idGreen);
 assert.ok(departed.runLive&&departed.speed>1&&departed.doors===0,JSON.stringify(departed));
 assert.deepEqual(errors,[]);
 writeFileSync(dir+'/result.json',JSON.stringify({source:'deterministic V3 JSON:API fixtures',requests,scenes,departed,errors},null,2));
 console.log('Live transfer PASS: V3 decoder, real Park Street walk, no timetable/other-platform/unconfirmed/stale boarding; same observed Green B vehicle/trip, still live after departure.');
}finally{await browser.close()}
