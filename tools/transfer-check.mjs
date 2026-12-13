// Deterministic, real-browser interchange test. The simulation advances in
// 100 ms ticks irrespective of software-WebGL frame rate.
import {chromium} from 'playwright';
import {existsSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {tours} from '../src/tours.js';
const deck=process.argv.includes('--deck'),island=process.argv.includes('--island'),mobile=process.argv.includes('--touch'),quality=process.env.QUALITY||'low';
const station=process.env.STOP||'Park Street',origin=process.env.PATH_ID||'Red-3-0';
const route=process.env.TO||(island?'Red':deck?'Green-D':'Green-B'),destination=process.env.DEST||(island?'Alewife':deck?'Riverside':'Boston College');
const preset=station==='Park Street'&&origin==='Red-3-0'?tours.find(x=>x.poster==='Park'):null;
const dir=process.env.OUT||'qa/journeys/interchange-'+(deck?'deck-':'')+(island?'island-':'')+(mobile?'touch-':'')+quality;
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
    if(stopAt==='passage'&&w.passage||stopAt==='arrive'&&!j.transfers.active||
     stopAt==='ready'&&a.canCross||stopAt==='board'&&!a.outside)break;
   }
   if(paint)w.render(g.params());
   g.audioTick();g.updateHUD();
   const t=j.transfers.walk;
   return {location:a.location,stage:t?.stage,step:t?.step,length:t?.hall?.length,auto:t?.auto,elapsed:+j.elapsed.toFixed(1),
    platform:a.station?.id,route:g.run.path.route,side:a.side,island:!!j.island,far:j.island?.selected,car:a.car,open:a.canCross,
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
 const choose=async(optionRoute=route,optionDestination=destination)=>{
  if(mobile)await click('#transferTrigger');else await page.keyboard.press('t');
  const index=await page.evaluate(({route,destination})=>window.__railTest.game.journey.transfers.list?.findIndex(o=>o.route===route&&o.destination===destination),{route:optionRoute,destination:optionDestination});
  assert.ok(index>=0,'Missing option: '+route+' '+destination);
  const rows=await page.locator('[data-next]').allTextContents();
  assert.ok(rows.length>0&&rows.every(v=>v.startsWith('Train · ')));
  await shot('02-connections',false);
  await click('[data-do="transferSelect"][data-transfer="'+index+'"]');
 };
 await go(1.75);
 await click('#quickOff');await go(4.2);
 const start=await shot('01-platform');
 assert.equal(start.location,'platform');
 assert.ok(await page.locator('#transferTrigger').isVisible());
 if(island){
  assert.ok(start.island&&!start.far);
  if(mobile)await click('#islandTrack');else await page.keyboard.press('i');
  const other=await go(20);
  assert.ok(other.far&&other.island,JSON.stringify(other));
  assert.equal(other.stage,undefined);
  await shot('04-across');
 }else{
 if(deck)await choose('Green-B','Boston College');else await choose();
 const stairs=await go(79,false,'passage');
 assert.equal(stairs.stage,'passage',JSON.stringify(stairs));
 await go(2.45);
 const mid=await shot('03-passage');
 assert.ok(mid.step>2);
 if(!mobile){
  await page.keyboard.down('w');await go(.6);await page.keyboard.up('w');
  const stopped=await go(.3);
  assert.equal(stopped.auto,false);
  assert.ok(stopped.step>mid.step);
  await click('[data-do="transferCancel"]');
  const back=await go(19,false,'arrive');
  assert.equal(back.platform,start.platform);
  assert.equal(back.location,'platform');
  assert.equal(back.stage,undefined);
  if(deck)await choose('Green-B','Boston College');else await choose();
  await go(52,false,'passage');
 }else {
  await click('[data-do="transferAuto"]');
  assert.equal((await go(.15)).auto,false);
  await click('[data-do="transferAuto"]');
 }
 const midway=await go();
 if(midway.length)await go(Math.max(0,(midway.length*.46-midway.step)/1.83));
 await shot('04-midpoint');
 const next=await go(140,false,'arrive');
 assert.equal(next.route,deck?'Green-B':route,JSON.stringify(next));
 assert.equal(next.location,'platform');
 assert.ok(next.departed&&next.safe&&next.source==='schedule');
 assert.equal(next.stage,undefined);
 await go(6.2);
 await shot('05-connected');
 if(deck){
  await page.evaluate(()=>{const {world,journey}=window.__railTest.game;
   window.deckBefore={nav:journey.a.nav,rail:world.rail,frame:world.run.frame}});
  await choose();await go(24,false,'arrive');
  const after=await shot('05a-shared-deck');
  assert.equal(after.platform,'70198');
  assert.ok(await page.evaluate(()=>{const {world,journey}=window.__railTest.game;
   return window.deckBefore.nav===journey.a.nav&&window.deckBefore.rail===world.rail&&window.deckBefore.frame===world.run.frame}));
 }
 }
 let r=await go();
 for(let attempt=0;attempt<5;attempt++){
  if(r.eta>41){await click('#skipWait');r=await go(.12)}
  r=await go(72,false,'ready');
  if(r.open&&r.headsign===destination&&r.available===route)break;
  if(r.open)await go(38);
  r=await go();
 }
 assert.ok(r.open,JSON.stringify(r));
 assert.equal(r.available,route);
 assert.equal(r.headsign,destination);
 const boarding=await shot('06-boarding');
 const passengers=await page.evaluate(()=>{
  const w=window.__railTest.game.world;
  const set=(w.returning&&w.walker.outside&&window.__railTest.game.journey.island?.selected?w.returning:w.incoming).people;
  window.seatedBefore=set.people.filter(p=>p.pose==='sit').map(p=>({actor:p.actor,root:p.root,seat:p.seat,car:p.car}));
  return window.seatedBefore.length;
 });
 assert.ok(passengers>0,'expected occupied seats before crossing the threshold');
 await click('#useDoor');
 const aboard=await go(24,false,'board');
 assert.equal(aboard.location,'car',JSON.stringify(aboard));
 assert.equal(aboard.vehicle,boarding.incoming);
 assert.notEqual(aboard.vehicle,start.vehicle);
 assert.equal(aboard.route,route);
 await shot('07-aboard');
 assert.equal(await page.evaluate(()=>{
  const cast=window.__railTest.game.world.commuters.people;
  return window.seatedBefore.every(({actor,root,car,seat})=>cast.some(p=>p.actor===actor&&p.root===root&&p.seat===seat&&p.car===car));
 }),true,'boarding must not replace the passengers in view');
 console.log('Seated riders preserved',passengers);
 assert.deepEqual(errors,[]);
 console.log('Transfer PASS',station,origin,route,destination,mobile?'touch':'desktop');
}finally{await browser.close()}
