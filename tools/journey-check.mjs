// Deterministic end-to-end ride -> platform -> different train check. The game
// clock is advanced explicitly so headless software WebGL has no bearing on dwell.
import {chromium} from 'playwright';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const mobile=process.argv.includes('--touch'),id=process.env.PATH_ID||'Red-3-0';
const station=process.env.STOP||'Kendall/MIT',quality=process.env.QUALITY||'low';
const dir='qa/journeys/'+(mobile?'touch-':'')+id+'-'+quality+'/',errors=[];
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-precise-memory-info','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:+process.env.W||1080,height:+process.env.H||650},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,offline:true});
 page.setDefaultTimeout(210000);
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text().slice(0,450));console.log('ERROR',errors.at(-1))}
   else if(m.type()==='warning'&&!m.text().includes('GPU stall'))console.log('WARNING',m.text().slice(0,160))});
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message,e.stack?.slice(0,330))});
 await page.goto(process.env.APP_URL||pathToFileURL('qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async({id,station,quality})=>{
  const {game:g,paths,settings,traffic}=window.__railTest;
  const path=paths.get(id),index=path.stops.findIndex(s=>s.name===station);
  if(index<0)throw Error('No station: '+station+' on '+id);
  const stop=path.stops[index];
  g.tick=()=>{};settings.quality=quality;settings.hints=true;settings.sound=false;
  traffic.jump(16*3600+28*60);
  await g.start({id:'qa-'+id,label:'QA',manual:true,route:path.route,pathId:path.id,d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'ride');
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  g.world.resolution=1;g.world.resize();
  window.go=(seconds=0,paint=false)=>{
   const j=g.journey,w=g.world,a=j.a;
   for(let i=0;i<Math.ceil(seconds*10);i++)j.advance(Math.min(.1,seconds-i*.1));
   if(paint)w.render(g.params());
   g.audioTick();g.updateHUD();
   return {location:a.location,active:a.active,seating:a.rest?.phase,seatY:a.rest?.pose.y,car:a.car,doors:a.doors.length,open:a.canCross,
    crossing:!!a.cross,target:!!a.target,d:a.d,x:a.x,z:a.z,eta:j.info?.eta,
    phase:j.info?.phase,original:j.original,door:g.run.door,elapsed:j.elapsed,
    train:g.run.vehicle.id,platform:g.run.stop.name,remaining:g.run.remaining,
    next:j.info?.vehicle?.id,navClear:!a.outside||a.nav.canStand(a.d,a.x,{side:a.side,radius:.205}),
    mem:Math.round((performance.memory?.usedJSHeapSize||0)/1048576),warning:document.querySelector('#warning').textContent,
    graphics:paint?w.stats():null};
  };
 },{id,station,quality});
 const go=async(sec=0,paint=false)=>page.evaluate(([s,p])=>window.go(s,p),[sec,paint]);
 const shot=async name=>{
  const r=await go(0,true);console.log(name,JSON.stringify({...r,graphics:r.graphics?.triangles}));
  if(process.env.BRIEF==='1'&&name!=='01-car'&&name!=='07-aboard')return r;
  await page.screenshot({path:dir+name+'.jpg',quality:92});
  return r;
 };
 const click=async id=>mobile?page.locator(id).tap():page.locator(id).click();
 await go(1.7);
 const start=await shot('01-car');
 if(process.env.SEAT){
  await click('#walk');await go(.06);
  const allowed=()=>page.locator('#seatRide').isVisible();
  // Follow the actual aisle in short strides until a free cushion is in reach.
  if(!await allowed()){
   await page.keyboard.down('w');
   for(let i=0;i<19&&!(await allowed());i++)await go(.16);
   await page.keyboard.up('w');await go(.05);
  }
  assert.ok(await allowed(),'No seat reached from the aisle');
  await shot('01a-found-seat');
  if(mobile)await click('#seatRide');else await page.keyboard.press('y');
  const seated=await go(2.0);
  assert.equal(seated.seating,'seated');
  const height=await page.evaluate(()=>{
    const g=window.__railTest.game,w=g.world;
    const seat=w.walker.rest.seat;
    w.cameraPose();
    return {actual:w.camera.position.y,delta:seat.y-seat.cushion.floor,car:seat.index,train:g.run.vehicle.id};
  });
  assert.ok(Math.abs(height.delta-1.20)<.06&&height.train===start.train);
  await shot('01b-seated');
  if(mobile)await click('#seatRide');else await page.keyboard.press('y');
  const up=await go(1.6);
  assert.ok(up.active&&!up.seating&&!up.crossing&&up.location==='car');
  console.log('Seating and standing PASS',JSON.stringify(height));
  await shot('01c-standing');
  await click('#useDoor');
 }else await click('#quickOff');
 await go(1.05);
 if(process.env.MID==='yes')await shot('02-crossing');
 const landed=await go(3.0);assert.equal(landed.location,'platform',JSON.stringify(landed));assert.ok(landed.navClear);
 await shot('03-platform');
 const before=await go();
 if(mobile){
  const c=await page.context().newCDPSession(page);
  const pad=await page.locator('#movePad').boundingBox(),x=pad.x+pad.width*.5,y=pad.y+pad.height*.5;
  const send=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:5,x,y}]});
  await send('touchStart',x,y);await send('touchMove',x+35,y);await go(.65);await send('touchEnd');
 }else{await page.keyboard.down('d');await go(.65);await page.keyboard.up('d')}
 const after=await go(.1);assert.ok(after.navClear&&Math.hypot(after.d-before.d,after.x-before.x)>.20,JSON.stringify(after));
 await go(6.2);
 await page.keyboard.press('r');
 await shot('04-leaving');
 await go(30);
 let status=await go();
 if(status.eta>41){await click('#skipWait');status=await go(.1)}
 console.log('service',status.phase,status.eta,status.next);
 if(!status.phase||!status.next)throw Error('No subsequent departure.');
 const approachTime=Math.max(0,(status.eta??0)-4);
 await go(approachTime);
 await shot('05-approach');
 for(let n=0;n<650;n++){if((await go(.1)).open)break;}
 const next=await shot('06-next');
 assert.ok(next.open,'Expected a boardable service');assert.notEqual(next.next,start.train);
 console.log('boarding step',await go(.05));await click('#useDoor');console.log('transfer',await go(3.5));
 const final=await shot('07-aboard');
 assert.equal(final.location,'car');assert.equal(final.train,next.next);
 assert.equal(errors.length,0,errors.join('\n'));
 writeFileSync(dir+'result.json',JSON.stringify({start,landed,before,after,next,final,errors},null,2));
 console.log('PASS: stepped off, moved, missed the original, waited, boarded the next train.');
}finally{await browser.close()}
