// Targeted browser integration: a manual Bowdoin button release produces
// one physical opening, and pressure/E/touch all use that same controller.
// Use a built QA HTML; nothing in this script changes production dwell.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const id=process.env.SERVICE||'Blue-6-1';
const quality=process.env.QUALITY||'low',width=Number(process.env.WIDTH||720);
const out=process.env.OUT||'qa/journeys/bowdoin-buttons';
const app=process.env.APP||'qa/app/Headway-Boston.html';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({
 executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1,
   isMobile:true,hasTouch:true,offline:true});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,310))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text().slice(0,420))});
 page.setDefaultTimeout(300000);
 await page.goto(pathToFileURL(app).href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 const setup=await page.evaluate(async({id,quality})=>{
  const {game:g,traffic,paths,settings}=window.__railTest;
  const path=paths.get(id),stop=path?.stops[0];
  if(stop?.id!=='70038')throw Error('A Wonderland-bound Bowdoin service is required');
  g.tick=()=>{};
  Object.assign(settings,{quality,sound:false,hints:false,hour:16,sun:'normal',weather:'clear'});
  traffic.jump(16*3600);
  await g.start({id:'qa-'+path.id,manual:true,route:path.route,pathId:path.id,headsign:path.headsign,
   d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'ride',
   {poster:stop.name,view:'passenger',cam:{carIndex:0}});
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  const {run:r,world:w,journey:j}=g,a=j.a;
  const nav=w.stationNav(r.stop),train=w.train;
  w.resolution=.86;w.resize();
  // Keep the station/crowd geometry. Only suppress AI door requests so the
  // pair that opens can be attributed unambiguously to a real browser event.
  const platform=w.platformPeople,update=platform.update.bind(platform);
  platform.update=arg=>update({...arg,consist:null,trainState:null});
  r.commandOpen=false;j.releaseStep(0);r.commandOpen=true;
  r.dwell=36; // QA fixture: three independent user trials within one stationary call.
  for(let k=0;k<16;k++)j.advance(.1);
  j.stand();
  const gates=[];
  for(let c=0;c<train.cars.length;c++){
   a.car=c;j.refresh();
   for(const d of a.doors)if(a.frameState.release.accepts(d))gates.push(d);
  }
  const A=gates.find(d=>d.car===0&&d.z0<0),
        B=gates.find(d=>d.car===0&&d.z0>0),
        C=gates.find(d=>d.car===1&&d.z0<0);
  if(!A||!B||!C||gates.length!==8)throw Error('Expected eight usable pairs in the first four cars');
  const rear={car:4,side:A.side,z0:A.z0};
  const key=d=>d.car+':'+d.z0;
  const local=()=>a.frameState.release;
  const amount=d=>local()?.amount(d.car,d.side,d.z0)||0;
  const hud=()=>document.querySelector('#useDoor').textContent.trim();
  const pose={};
  pose.car=d=>{
   if(a.outside)throw Error('Car pose is only valid after actual boarding');
   a.cancel();a.hold=0;a.car=w.carIndex=d.car;a.x=d.x*.91;a.z=d.z;
   w.pan=-d.side*.95;w.tilt=-.085;j.turnAt=null;j.refresh();g.updateHUD();
  };
  pose.platform=(d,back=.08)=>{
   if(!a.outside)throw Error('Platform pose is only valid after actual alighting');
   a.cancel();a.hold=0;
   const point=nav.clamp(d.landing.d,d.landing.x+d.side*back,{side:d.side,radius:.205});
   if(!point)throw Error('Cannot stage a view at gate '+key(d));
   Object.assign(a,point);w.tilt=-.065;w.pan=d.side*1.34;j.turnAt=null;j.refresh();g.updateHUD();
  };
  const step=(count=1)=>{for(let k=0;k<count;k++)j.advance(.05);g.updateHUD()};
  const until=(predicate,max,msg,each)=>{
   for(let i=0;!predicate()&&i<max;i++){step();each?.()}
   if(!predicate())throw Error(msg+': '+JSON.stringify(state()));
  };
  const state=()=>({
   outside:a.outside,car:a.car,station:r.stop.id,side:a.side,offset:a.outside?a.d-r.stop.d:null,
   chosen:a.cross?key(a.cross.door):a.target?.door?key(a.target.door):null,
   crossing:!!a.cross,dwell:r.dwell,trainSpeed:r.speed,hud:hud(),
   release:!!local()?.enabled,amounts:gates.map(d=>[key(d),amount(d)]),aft:amount(rear)
  });
  const twoLeaves=(d,car=0)=>{
   const leaf=train.cars[car].group,offset=d.side<0?0:4,index=offset+(d.z0<0?0:2);
   const part=n=>leaf.getObjectByName('door:0:'+n);
   return [part(index).position.z,part(index+1).position.z];
  };
  const ring=d=>!!train.cars[d.car].group.getObjectByName('passenger-release:'+d.side+':'+d.z0)?.visible;
  const image=()=>{
   w.render({...g.params(),fleet:[]});g.updateHUD();
   return {state:state(),gl:w.renderer.getContext().getError(),A:twoLeaves(A),B:twoLeaves(B),
    ledA:ring(A),ledB:ring(B),ledAft:ring(rear)};
  };
  pose.car(A);
  window.bowdoinQA={g,r,w,j,a,A,B,C,rear,nav,key,amount,hud,pose,step,until,state,image};
  return {path:path.id,stop:r.stop.id,keys:[A,B,C].map(key),side:A.side,short:[nav.releaseStart-r.stop.d,nav.releaseEnd-r.stop.d]};
 },{id,quality});
 console.log('Setup',setup);
 const results=[];
 const capture=async(name)=>{
  const sample=await page.evaluate(()=>window.bowdoinQA.image());
  assert.equal(sample.gl,0);
  assert.equal(sample.ledAft,false);
  await page.screenshot({path:out+'/'+name+'.jpg',quality:91,animations:'disabled'});
  results.push({name,...sample});
  console.log(name,JSON.stringify(sample));
  return sample;
 };
 assert.equal(setup.stop,'70038');
 const closed=await capture('1-armed-doors-closed');
 assert(closed.ledA&&closed.ledB);
 assert(closed.state.release&&closed.state.amounts.every(([,v])=>v===0));
 assert(closed.A.concat(closed.B).every(v=>v===0));
 assert.match(closed.state.hud,/Open door/);
 // At eye level in the vestibule: lean/walk toward the real closed leaf.
 // This must establish a local request but must never cross a closed door.
 await page.evaluate(()=>window.bowdoinQA.w.pan=0);
 const key=setup.side<0?'a':'d';
 await page.keyboard.down(key);
 try{
  await page.evaluate(()=>{
   const {A,a,amount,until}=window.bowdoinQA;
   until(()=>amount(A)>.06,30,'Movement did not activate the illuminated button',()=>{
    if(a.cross&&amount(A)<.89)throw Error('Crossed a closed leaf');
   });
  });
 }finally{await page.keyboard.up(key)}
 // Release movement at first response, inspect one open pair, then take
 // another physical step to finish the original normal platform handoff.
 await page.evaluate(()=>{
  const {A,B,a,amount,until}=window.bowdoinQA;
  until(()=>amount(A)>.999,35,'Requested leaf did not open');
  if(a.outside||a.cross||amount(B))throw Error('Pressure opened a neighboring pair or moved the player');
 });
 await page.keyboard.down(key);
 try{
  await page.evaluate(()=>{
   const {a,until}=window.bowdoinQA;
   until(()=>!!a.cross,30,'Open leaf did not admit player');
  });
 }finally{await page.keyboard.up(key)}
 await page.evaluate(()=>{
  const {A,a,until,pose}=window.bowdoinQA;
  until(()=>a.outside,90,'No continuous alighting to Bowdoin platform');
  pose.platform(A,.55);
 });
 const first=await capture('2-first-pair-open-from-platform');
 assert(first.state.outside&&Math.abs(first.A[0])>.42&&Math.abs(first.A[1])>.42);
 assert(first.B.every(v=>v===0));
 assert.equal(first.state.amounts.filter(([,v])=>v>.001).length,1);
 // Position the test camera at the next doorway, not any scenery or train.
 // E uses the actual application key handler and normal guided crossing.
 await page.evaluate(()=>{const {B,pose}=window.bowdoinQA;pose.platform(B)});
 await page.keyboard.press('e');
 const keyed=await page.evaluate(()=>{
  const {B,a,key,amount,until,state}=window.bowdoinQA;
  if(a.target?.door?.z0!==B.z0)throw Error('E did not target the next closed door');
  until(()=>!!a.cross,90,'E did not open the next local pair',()=>{
   if(a.cross&&key(a.cross.door)!==key(B))throw Error('E crossed another opening');
  });
  if(amount(B)<.89)throw Error('E crossed before the next pair opened');
  until(()=>!a.outside,90,'E did not physically board through that pair');
  return state();
 });
 assert.equal(keyed.outside,false);
 assert(keyed.amounts.find(([k])=>k===setup.keys[1])?.[1]>=.89);
 // Same browser at a mobile-width viewport. Native Playwright touch event,
 // not dispatchEvent/direct Journey invocation or a manually assigned door.
 await page.setViewportSize({width:390,height:680});
 await page.evaluate(()=>{
  const {C,pose}=window.bowdoinQA;
  pose.car(C);
 });
 const beforeTouch=await capture('3-mobile-open-door-hud');
 assert.match(beforeTouch.state.hud,/^Open door$/);
 const touch=page.locator('#useDoor');
 assert.equal(await touch.getAttribute('data-do'),'through');
 await touch.tap();
 const tapped=await page.evaluate(()=>{
  const {C,a,key,amount,until,state}=window.bowdoinQA;
  if(key(a.target?.door||{})!==key(C))throw Error('Touch did not target the local door');
  until(()=>a.outside,160,'Tap did not release the requested pair and step off');
  if(amount(C)<.89)throw Error('Touch did not release its local pair');
  return state();
 });
 assert.equal(tapped.outside,true);
 assert.equal(tapped.amounts.filter(([,v])=>v>.001).length,3);
 // Stage behind the modeled railing at the door of car 5. It must not show
 // a green ring, open, or acquire a boarding path under forward pressure.
 await page.setViewportSize({width,height:Math.round(width*9/16)});
 await page.evaluate(()=>{
  const {A,nav,r,a,w,j,rear}=window.bowdoinQA,train=w.train;
  const center=r.d+train.total*.5-train.cars.slice(0,rear.car).reduce((n,c)=>n+c.length,0)-train.cars[rear.car].length*.5;
  const d=center-rear.z0,q=nav.sample(d,A.side);
  const p=q&&nav.clamp(d,q.edge+A.side*1.25,{side:A.side,radius:.205});
  if(!p||Math.abs(p.d-d)>.2)throw Error('Could not place the camera by the rear railing');
  a.cancel();a.hold=0;Object.assign(a,p);w.pan=A.side*Math.PI*.5;w.tilt=-.08;j.turnAt=null;j.refresh();
 });
 await page.keyboard.down('w');
 try{await page.evaluate(()=>window.bowdoinQA.step(22))}
 finally{await page.keyboard.up('w')}
 const aft=await capture('4-aft-closed-behind-railing');
 assert(aft.state.outside&&!aft.state.crossing&&aft.state.aft===0&&aft.state.chosen===null);
 assert(aft.state.offset<setup.short[0]&&aft.state.trainSpeed===0);
 const departed=await page.evaluate(()=>{
  const {step,r,a}=window.bowdoinQA;
  // Preserve the actual selective-door bank. A waiting passenger loses the
  // train frame as it pulls away; a null frame does not prove doors closed.
  const bank=a.frameState.release;
  if(!bank?.enabled||bank.leaves.size!==3)throw Error("Before departure three requested pairs should be open");
  const remain=r.dwell,wasAt=r.d;
  step(Math.ceil((remain+3.6)/.05));
  return {remain,advanced:r.d-wasAt,closed:!r.commandOpen&&!bank.enabled&&bank.leaves.size===0,outside:a.outside,speed:r.speed};
 });
 assert(departed.remain>0&&departed.advanced>.05&&departed.speed>.1&&departed.closed&&departed.outside);
 assert.deepEqual(errors,[]);
 writeFileSync(out+'/positions.json',JSON.stringify({setup,photos:results,keyboard:keyed,touch:tapped,departed},null,2));
 console.log('PASS: a pressure-requested pair, a different E pair, a mobile tap pair, sealed rear cars, and uninterrupted departure.');
}finally{await browser.close()}
