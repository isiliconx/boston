// Deterministic, real-browser out-and-back station visit test. The simulation advances in
// 100 ms ticks irrespective of software-WebGL frame rate.
import {chromium} from 'playwright';
import {existsSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {tours} from '../src/tours.js';
const via=process.argv.includes('--escalator');
const mobile=process.argv.includes('--touch'),quality=process.env.QUALITY||'low';
const station=process.env.STOP||'Park Street',origin=process.env.PATH_ID||'Red-3-0';
const preset=station==='Park Street'&&origin==='Red-3-0'?tours.find(x=>x.poster==='Park'):null;
const dir=process.env.OUT||'qa/journeys/visits-'+station+'-'+(mobile?'touch-':'')+quality;
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1040,height:608},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,offline:true});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,450))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text().slice(0,520));console.error(errors.at(-1))}});
 page.setDefaultTimeout(180000);
 await page.goto(pathToFileURL('qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async({origin,station,quality,preset})=>{
  const {game:g,traffic,paths,settings}=window.__railTest;
  const path=paths.get(origin),stop=path.stops.find(s=>s.name===station);
  g.tick=()=>{};settings.quality=quality;settings.sound=false;settings.hints=true;
  traffic.jump(16*3600+28*60);
  await g.start({id:'qa-'+origin,manual:true,route:path.route,pathId:origin,headsign:path.headsign,
   d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0,fleet:preset?.fleet},'ride',preset??{});
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  g.world.resolution=1;g.world.resize();
  window.go=(seconds=0,paint=false,stopAt=null)=>{
   const j=g.journey,w=g.world,a=j.a;
   for(let i=0;i<Math.ceil(seconds*10);i++){
    j.advance(Math.min(.1,seconds-i*.1));
    if(stopAt==='ride'&&j.transfers.walk?.flight?.stage==='ride'||stopAt==='gate'&&j.transfers.walk?.atGate||stopAt==='passage'&&w.passage||stopAt==='arrive'&&!j.transfers.active||
     stopAt==='ready'&&a.canCross||stopAt==='board'&&!a.outside)break;
   }
   if(paint)w.render(g.params());
   g.audioTick();g.updateHUD();
   const t=j.transfers.walk;
   return {flight:t?.flight,shaftClock:t?.shaftClock,location:a.location,stage:t?.stage,step:t?.step,length:t?.hall?.length,x:t?.x,atGate:t?.atGate,back:t?.back,access:t?.option.access,auto:t?.auto,elapsed:+j.elapsed.toFixed(1),
    platform:a.station?.id,route:g.run.path.route,title:t?.option.title,side:a.side,island:!!j.island,far:j.island?.selected,car:a.car,open:a.canCross,
    source:j.current?.mode,departed:j.gone,live:j.live,phase:j.current?.phase,eta:j.current?.eta,
    vehicle:g.run.vehicle.id,incoming:j.current?.vehicle?.id,shown:w.incoming?.train?.cars?.length,
    available:j.current?.path?.route,headsign:j.current?.path?.headsign,
    safe:!a.outside||a.nav.canStand(a.d,a.x,{side:a.side,radius:.205}),
    triangles:paint?w.stats().triangles:undefined};
  };
 },{origin,station,quality,preset});
 const go=(s=0,p=false,until=null)=>page.evaluate(([s,p,u])=>window.go(s,p,u),[s,p,until]);
 const click=async selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
 const shot=async(name,paint=true)=>{
  const state=await go(0,paint);
  console.log(name,JSON.stringify(state));
  assert.equal(state.safe,true);
  await page.screenshot({path:dir+'/'+name+'.jpg',quality:93});
  return state;
 };
 await go(1.8);await click('#quickOff');await go(4.2);
 const start=await shot('01-platform');
 assert.equal(start.location,'platform');
 if(mobile)await click('#transferTrigger');else await page.keyboard.press('t');
 if(await page.locator('[data-station-list=walk]').count()){
  await click('[data-station-list=walk]');
  assert.equal(await page.locator('#transferChoices').isVisible(),false);
 }
 const row=via?page.locator('#visitChoices [data-via=escalator]'):page.locator('#visitChoices button:not([data-via])').nth(Number(process.env.VISIT||0));
 assert.equal(await row.isVisible(),true);
 await shot('02-exits',false);
 assert.ok(await page.evaluate(()=>{
  const b=document.querySelector('#visitChoices');
  return b.scrollWidth<=b.clientWidth+1;
 }));
 await row.scrollIntoViewIfNeeded();
 if(mobile)await row.tap();else await row.click();
 assert.equal((await go(188,false,'passage')).stage,'passage','No station scene');
 await go(3.21);
 const first=await shot('03-transition');
 assert.ok(first.step>2);
 if(via){
  assert.equal((await go(42,false,'ride')).flight?.stage,'ride');
  const up=await go(43);
  assert.equal(up.flight?.lane,0);
  assert.ok(up.flight.elapsed>=42.99&&up.flight.elapsed<43.11);
  await shot('03-up');
  // A momentary tap queues the reversal for a landing. Cancel it and
  // verify that the underlying tread and its passenger both keep moving.
  await click('[data-do=transferCancel]');
  const turn=await go(1.74);
  assert.equal(turn.flight?.turnAtExit,true);
  assert.ok(turn.step>up.step&&!turn.back);
  await click('[data-do=transferCancel]');
  await click('[data-do=transferAuto]');
  const stop=await go(1.74);
  assert.equal(stop.flight?.stopAtExit,true);
  assert.ok(stop.step>turn.step);
  await click('[data-do=transferAuto]');
  assert.equal((await go(.1)).flight?.stopAtExit,false);
 }else if(mobile){
  await click('[data-do=transferAuto]');
  assert.equal((await go(.15)).auto,false);
  await click('[data-do=transferAuto]');
 }else{
  await page.keyboard.down('w');await go(.43);await page.keyboard.up('w');
  const pause=await go(.3);
  assert.equal(pause.auto,false);assert.ok(pause.step>first.step);
  await page.keyboard.press('e');assert.equal((await go(.2)).auto,true);
 }
 const res=await page.evaluate(()=>{
  const s=window.__railTest.game.journey.transfers.walk;
  for(let i=0;i<2000&&s.step<s.hall.length-s.hall.profile.depth+1.3;i++)window.go(.1);
  return [s.x,s.step,s.hall.length];
 });
 console.log('lobby',res);
 await shot('04-lobby');
 const gate=await go(130,false,'gate');
 assert.equal(gate.auto,false);assert.ok(gate.atGate);
 assert.equal(gate.step,gate.length);
 await shot('05-at-exit');
 // Wait at the destination without any movement input. Even a short, level
 // station walk must not keep an original train waiting at the platform.
 const waited=await go(34);
 assert.equal(waited.step,gate.step);
 assert.ok(waited.atGate&&!waited.auto);
 assert.ok(waited.departed,JSON.stringify(waited));
 if(!mobile){
  await page.keyboard.down('w');await page.keyboard.down('d');
  const block=await go(7);await page.keyboard.up('d');await page.keyboard.up('w');
  assert.equal(block.step,block.length);
  assert.ok(block.x>1.8);
  await shot('06-look');
  await page.keyboard.press('t');
 }else await click('[data-do=transferCancel]');
 const retreat=await go(1.2);assert.ok(retreat.back&&retreat.auto,JSON.stringify(retreat));
 await shot('07-return');
 if(via){
  const down=await go(78,false,'ride');
  assert.equal(down.flight?.lane,2);
  await go(43);
  const middle=await shot('07-down');
  assert.ok(middle.back&&middle.step<down.step);
 }
 const outcome=await go(202,false,'arrive');
 assert.equal(outcome.location,'platform');
 assert.equal(outcome.stage,undefined);
 assert.equal(outcome.far,start.far,'a stair landing must not automatically select the other island edge');
 assert.equal(outcome.route,start.route);assert.equal(outcome.side,start.side);assert.equal(outcome.platform,start.platform);
 assert.ok(outcome.departed&&outcome.safe&&outcome.source==='schedule',JSON.stringify(outcome));
 const end=await shot('08-platform');
 assert.equal(end.location,'platform');
 assert.ok(await page.locator('#transferTrigger').isVisible());
 if(process.env.NOBOARD!=='1'){
  let t=await go();
  for(let i=0;i<6&&!t.open;i++){
   if(t.eta>41){await click('#skipWait');await go(.2)}
   t=await go(67,false,'ready');
  }
  assert.ok(t.open,JSON.stringify(t));assert.notEqual(start.vehicle,t.incoming);
  await click('#useDoor');
  const r=await go(28,false,'board');assert.equal(r.location,'car');
  assert.equal(r.vehicle,t.incoming);
  await shot('09-new-train');
 }
 assert.deepEqual(errors,[]);
 console.log('Visit PASS',station,origin,mobile?'touch':'desktop');
}finally{await browser.close()}
