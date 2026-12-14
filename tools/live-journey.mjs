// Deterministic replay, NOT a claim about observed real-world departures.
// Exercise V3-style normalized reports against the real renderer, HUD,
// keyboard, trajectory interpolation and full change-of-consist path.
import {chromium} from 'playwright';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const quality=process.env.QUALITY||'low',island=process.argv.includes('--island'),shared=process.argv.includes('--shared');
const station=process.env.STOP||(island?'Assembly':shared?'Government Center':'Kendall/MIT');
const dir=(process.env.OUT||'qa/journeys/live-replay-'+(island||shared?station.replaceAll(' ','-')+'-':'')+quality)+'/',errors=[],states={};
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-precise-memory-info','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:+process.env.W||920,height:+process.env.H||550},deviceScaleFactor:1,offline:true});
 page.setDefaultTimeout(220000);
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text().slice(0,450));console.log('ERROR',errors.at(-1))}});
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message,e.stack?.slice(0,330))});
 await page.goto(pathToFileURL(process.env.APP_FILE||'qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async({quality,island,station,shared})=>{
   const {game:g,paths,settings}=window.__railTest;
   const A=paths.get(island?'Orange-3-0':shared?'Green-B-812-0':'Red-3-0');
   const B=paths.get(island?'Orange-3-1':shared?'Green-E-886-0':'Red-1-0');
   const C=paths.get(shared?'Green-D-855-1':'Red-3-1');
   const base=Date.parse('2026-12-12T17:00:00Z')/1000;
   let now=base,fleet=[],stage='start',since=now;
   Date.now=()=>Math.round(now*1000);
   const stop=p=>p.stops.find(s=>s.name===station);
   const report=(p,id,d=0,speed=0,status='STOPPED_AT',age=0)=>{
     const origin=stop(p),target=d>1?p.stops[p.stops.indexOf(origin)+1]:origin;
     return {id,label:shared?(id==='fixture-A'?'3904':'3911'):island?(id==='fixture-A'?'1404':'1446'):(id==='fixture-A'?'1904':'1946'),tripId:'trip-'+id,d:origin.d+d,reportedD:origin.d+d,
       pathId:p.id,route:p.route,direction:p.direction,speed,status,updated:now-age,
       stopId:target.id,stationId:target.parentId,headsign:p.headsign};
   };
   function poll(){
     const t=now-since;
     const a=stage==='start'?report(A,'fixture-A'):
       stage==='departA'?report(A,'fixture-A',3+t*10,10,'IN_TRANSIT_TO'):null;
     const b=stage==='approach'?report(B,'fixture-B',Math.min(-1,-58+t*8),t<6?7:0,'IN_TRANSIT_TO'):
       stage==='berth'?report(B,'fixture-B'):stage==='departB'?report(B,'fixture-B',8+t*9,9,'IN_TRANSIT_TO'):
       stage==='lost'?report(B,'fixture-B',0,0,'STOPPED_AT',51):null;
     fleet=[a,b,!island&&report(C,'opposite-direction'),{...report(B,'schedule'),isScheduled:true}].filter(Boolean);
     g.observe(fleet);
   }
   g.tick=()=>{};settings.quality=quality;settings.hints=true;settings.sound=false;
   g.platformInputs=()=>({fleet,now,scheduleNow:now});g.getFleet=()=>fleet;g.resumeService=()=>{};
   poll();await g.start(fleet[0],'ride');
   if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
   g.world.resolution=1;g.world.resize();
   window.replay=(seconds,next,paint)=>{
     const j=g.journey,w=g.world;
     if(next){stage=next;since=now}
     for(let n=0;n<Math.round(seconds*10);n++){
       now+=.1;poll();j.advance(.1);
     }
     if(shared&&j.a.outside&&stage==='berth'){
       const side=Math.sign(j.a.x);
       w.pan=side*(j.current?.phase==='approach'?Math.PI-.295:Math.PI/2);
     }
     if(paint)w.render(g.params());
     g.audioTick();g.updateHUD();
     const r=g.run,a=j.a,el=id=>document.getElementById(id);
     return {time:+(now-base).toFixed(1),stage,location:a.location,train:r.vehicle.id,branch:r.path.id,
       original:j.original,gone:j.gone,stoppedAt:r.stop.name,live:r.live,paused:g.paused,rate:g.rate,
       status:el('serviceStatus').textContent,canBoard:a.canCross,phase:j.current?.phase,next:j.current?.vehicle?.id,transfer:j.current?.canBoard,
       retained:j.current?.lastReport?.id,positionOnly:el('nextCaption').textContent==='Signal lost',discarded:!!w.departedDisposed,
       confirmed:!!j.current?.next,shown:!!j.current?.visible,
       trackGap:r.boardingAlignment,approachSpeed:j.current?.speed,
       motionD:j.current?.d-(j.island?.selected?j.island.stop.d:j.atStation?.d),
       stockId:(j.island?.selected?w.returning:w.incoming)?.train.cars[0]?.group.id,
       oppositeMesh:w.returning?.train.cars[0]?.group.id,
       island:!!j.island,other:!!j.island?.selected,move:!!a.target,doorCount:a.doors.length,pan:+w.pan.toFixed(3),
       door:+r.door.toFixed(2),speed:+r.speed.toFixed(2),age:+r.liveReportAge.toFixed(1),
       distance:+(r.d-(j.atStation?.d??r.d)).toFixed(2),crossing:!!a.cross,
       skip:!el('skipWait').hidden,pause:!el('pause').hidden,rateButton:!el('rate').hidden,
       diagnostics:paint?{triangles:w.stats().triangles,error:w.renderer.getContext().getError()}:null};
   };
 },{quality,island,station,shared});
 const go=async(sec=0,next='',name='')=>{
   const s=await page.evaluate(args=>window.replay(...args),[sec,next,Boolean(name)]);
   if(name){
     console.log(name,JSON.stringify(s));states[name]=s;
     assert.equal(s.diagnostics.error,0);
     await page.screenshot({path:dir+name+'.jpg',quality:92,animations:'disabled'});
   }
   return s;
 };
 const start=await go(1.6,'start','01-aboard');assert.ok(start.live);
 await page.locator('#quickOff').click();
 const stop=await go(4.1,'','02-platform');assert.equal(stop.location,'platform');
 assert.ok(stop.live&&stop.original&&!stop.skip&&!stop.pause&&!stop.rateButton);
 await page.keyboard.press('Space');await page.keyboard.press('x');
 const still=await go(.4);assert.ok(still.live&&!still.paused&&still.rate===1);
 await page.keyboard.press('r');
 const held=await go(49,'empty','02a-signal-lost');
 assert.ok(!held.canBoard&&!held.gone&&!held.discarded&&!held.original&&!held.door&&!held.speed);
 assert.ok(held.retained==='fixture-A'&&held.positionOnly&&!held.confirmed);assert.match(held.status,/boarding closed/);
 const back=await go(2,'start');assert.ok(back.original&&back.canBoard&&!back.retained);
 const lostAgain=await go(48,'empty');assert.ok(lostAgain.positionOnly&&!lostAgain.canBoard&&!lostAgain.gone);
 const outbound=await go(8.8,'departA','03-leaving');assert.ok(!outbound.original&&!outbound.canBoard&&outbound.speed>1);
 const clear=await go(35);assert.ok(clear.gone&&!clear.next&&!clear.skip,JSON.stringify(clear));
 if(island){
   const present=await go(.3,'approach');
   assert.ok(!present.other&&present.oppositeMesh,'the approach must already be rendered before choosing the opposite direction');
   await page.locator('#islandTrack').click();
   const halfway=await go(9,'','03b-walking');assert.ok(halfway.move&&halfway.island);
   const other=await go(33,'','03c-opposite');assert.ok(other.other&&!other.move&&!other.canBoard&&!other.skip);
   assert.equal(halfway.oppositeMesh,present.oppositeMesh);
   assert.equal(other.oppositeMesh,present.oppositeMesh,'watching the other edge cannot respawn a consist');
 }
 const waiting=await go(4,'empty');
 assert.ok(waiting.live&&!waiting.confirmed&&!waiting.canBoard&&!waiting.transfer,JSON.stringify(waiting));
 // A signal dropout does not erase a consist we have already seen on the
 // far side. It is a last-known position, not a fresh prediction.
 if(island)assert.ok(waiting.retained==='fixture-B'&&waiting.positionOnly&&waiting.shown&&waiting.stockId===waiting.oppositeMesh,JSON.stringify(waiting));
 else assert.ok(!waiting.next&&!waiting.shown);
 const near=await go(9,'approach','04-unconfirmed');assert.equal(near.next,'fixture-B');assert.ok(!near.canBoard);assert.match(near.status,/estimated time/);
 const open=await go(26.7,'berth','05-at-stop');assert.ok(open.canBoard&&open.transfer);assert.match(open.status,/MBTA stop · modeled doors/);
 const lost=await go(.1,'lost');assert.ok(!lost.canBoard&&!lost.transfer&&lost.phase==='untracked',JSON.stringify(lost));
 await page.keyboard.press('r');
 const stale=await go(8.1,'','05a-last-position');
 assert.ok(!stale.canBoard&&!stale.transfer&&stale.positionOnly&&stale.shown&&!stale.confirmed&&stale.retained==='fixture-B');
 const vanished=await go(113);assert.ok(!vanished.canBoard&&!vanished.next&&!vanished.shown&&!vanished.retained);
  const reacquired=await go(.2,'berth','06a-reacquired');
 assert.ok(reacquired.shown&&!reacquired.transfer&&reacquired.motionD<(shared?-107:-109),JSON.stringify(reacquired));
 if(shared){
   assert.ok(reacquired.approachSpeed>0&&reacquired.phase==='approach');
   const midway=await go(8,'','06b-in-motion');
   assert.ok(midway.motionD>reacquired.motionD&&midway.motionD< -8&&!midway.transfer&&midway.stockId===reacquired.stockId);
 }
 const fresh=await go(shared?21:29,'','06-fresh');assert.ok(fresh.live&&fresh.canBoard&&fresh.transfer);
 assert.equal(fresh.stockId,reacquired.stockId,'no visual model replaced while approaching');
 await page.keyboard.press('e');
 const arrived=await go(4.4,'','07-changed');
 assert.equal(arrived.location,'car');assert.equal(arrived.train,'fixture-B');assert.equal(arrived.branch,island?'Orange-3-1':shared?'Green-E-886-0':'Red-1-0');
 if(shared)assert.ok(arrived.trackGap<.05,'both services must meet at the same physical boarding mark');
 assert.ok(arrived.live&&arrived.pause&&arrived.rateButton&&!arrived.paused);
 const left=await go(7,'departB','08-departed');assert.ok(left.live&&!left.door&&left.speed>1&&left.age<.15);
 assert.ok(!errors.length,errors.join('\n'));
 writeFileSync(dir+'result.json',JSON.stringify({states,still,held,back,lostAgain,waiting,lost,stale,vanished,errors},null,2));
 console.log(island?'PASS: replay crossed shared Orange island and boarded opposite service.':'PASS: replay switched live branches. No pause, skip, simulated, unconfirmed, stale or reverse boarding.');
}finally{await browser.close()}
