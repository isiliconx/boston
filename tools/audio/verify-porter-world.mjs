#!/usr/bin/env node
// Integration smoke with real Porter service, meshes, the platform visit UI,
// and 90-second carrying logic. Uses an existing QA build explicitly supplied
// via APP_URL; does not build, modify the game, record or fetch remote assets.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
const supplied=process.env.APP_URL;
if(!supplied)throw Error('Point APP_URL at a local QA build of Headway-Boston.html.');
const where=supplied.startsWith('file:')?supplied:pathToFileURL(resolve(supplied)).href;
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:1004,height:610},deviceScaleFactor:1,offline:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text())});
 page.setDefaultTimeout(150000);
 await page.goto(where);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async()=>{
  const {game,paths,traffic,settings}=window.__railTest;
  const path=paths.get('Red-3-0'),stop=path.stops.find(s=>s.parentId==='place-portr');
  game.tick=()=>{};settings.quality='low';settings.sound=false;
  traffic.jump(16*3600+28*60);
  await game.start({id:'porter-sound-qa',manual:true,route:path.route,pathId:path.id,headsign:path.headsign,
   d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'ride',{});
  if(!game.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  game.journey.advance(1.8);game.updateHUD();
 });
 await page.locator('#quickOff').click();
 const platform=await page.evaluate(()=>{
  const g=window.__railTest.game;
  g.journey.advance(4.25);g.updateHUD();
  return {outside:g.journey.a.outside,station:g.journey.atStation?.name};
 });
 assert.equal(platform.outside,true);
 assert.match(platform.station,/Porter/);
 await page.locator('#transferTrigger').click();
 if(await page.locator('[data-station-list=walk]').count())await page.locator('[data-station-list=walk]').click();
 await page.locator('#visitChoices [data-do=transferSelect][data-via=escalator]').first().click();
 const probe=await page.evaluate(()=>{
  const {game}=window.__railTest,{world}=game,j=game.journey;
  const state=()=>j.transfers.walk;
  const moves=(until,max)=>{
   for(let i=0;i<Math.ceil(max*10);i++){
    if(until(state()))return;
    j.advance(.1);
   }
   if(!until(state()))throw Error('Timed out waiting for station phase.');
  };
  const sample=()=>{
   const s=state(),a=world.render({...game.params(),skipDraw:true});
   return {clock:s?.shaftClock,tread:s?.flight?.elapsed??null,stage:s?.flight?.stage??null,
    phase:a.passage,field:a.porter,stepDistance:a.stepDistance,x:s?.x};
  };
  moves(s=>Boolean(world.passage&&s?.hall?.profile?.shaft),120);
  if(!state().escalator)throw Error('The actual Escalator button did not select powered travel.');
  const initial=sample();
  moves(s=>s?.flight?.stage==='ride',62);
  const stepZero=sample();
  moves(s=>s?.flight?.elapsed>=45,60);
  const halfway=sample();
  moves(s=>s?.flight?.elapsed>=89.9,60);
  const upper=sample();
  moves(s=>s?.atGate,44);
  j.transfers.reverse();
  // Same station and same mechanical clock, now taking down belt 509.
  moves(s=>s?.flight?.stage==='ride'&&s.flight.dir===-1,58);
  const down=sample();
  moves(s=>s?.flight?.dir===-1&&s.flight.elapsed>=45,58);
  const midDown=sample();
  moves(s=>!s,100);
  const ending=sample();
  return {initial,stepZero,halfway,upper,down,midDown,ending};
 });
 const {stepZero:bottom,halfway,upper,down,midDown,ending}=probe;
 assert.equal(halfway.stage,'ride');assert.equal(halfway.x,-2.79);assert.equal(midDown.x,-5.31);
 assert.equal(halfway.stepDistance,bottom.stepDistance);assert.equal(midDown.stepDistance,down.stepDistance);
 assert.equal(halfway.field.treadHz,109/90);
 assert.equal(halfway.field.lanes[0].ridden,true);assert.equal(midDown.field.lanes[2].ridden,true);
 assert.ok(upper.field.motor.gain>halfway.field.motor.gain*4);
 assert.equal(ending.phase,undefined);assert.equal(ending.field,undefined);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,station:platform.station,treadHz:halfway.field.treadHz,
  directionLanes:[halfway.x,midDown.x],clocks:[bottom.clock,halfway.clock,upper.clock,down.clock,midDown.clock],
  motorGain:[halfway.field.motor.gain,upper.field.motor.gain],ending:ending.phase??'back at platform'}));
}finally{await browser.close()}
