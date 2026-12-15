// Replays actual keyboard and view controls. No T, route list, entering
// helper, assigned avatar coordinates or artificially parked arrival.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {approachOpening} from '../src/access-walk.js';
import {openingPoint,openingAxis,openingCoordinates} from '../src/station-openings.js';
const read=n=>JSON.parse(readFileSync('data/'+n+'.json','utf8'));
const network=read('network'),terrain=read('city-terrain'),alignment=read('transit-rail');
const name=process.env.STOP||'Harvard',origin=process.env.PATH_ID||'Red-1-1',quality=process.env.QUALITY||'low';
const key=process.env.OPENING||(name==='Harvard'?'gate/harsq-071':'berth/park-green-west-bd');
const out=process.env.OUT||'qa/journeys/doors-'+name+'-'+quality;
const paint=!process.argv.includes('--fast'),tap=process.argv.includes('--tap');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const width=Number(process.env.WIDTH||720),height=Math.round(width*9/16);
 const page=await browser.newPage({viewport:{width,height},offline:true,deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,450))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text().slice(0,420));console.error(errors.at(-1))}});
 page.setDefaultTimeout(240000);
 await page.goto(pathToFileURL(process.env.QA||'qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async({origin,name,quality})=>{
  const {game:g,traffic,paths,settings}=window.__railTest;
  const path=paths.get(origin),stop=path.stops.find(s=>s.name===name);
  if(!stop)throw Error('No such stop on '+origin);
  g.tick=()=>{};settings.quality=quality;settings.sound=false;settings.hints=true;
  traffic.jump(16*3600+28*60);
  // A stopped arrival at a terminus cannot start another trip on that
  // path. Ride the last few metres and get off when the actual doors open.
  const terminal=stop===path.stops.at(-1);
  await g.start({id:'qa-'+origin,manual:true,route:path.route,pathId:origin,headsign:path.headsign,
   d:stop.d-(terminal?7:0),stationId:stop.parentId,stopId:stop.id,
   status:terminal?'INCOMING_AT':'STOPPED_AT',speed:terminal?1.8:0},'ride');
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  const w=g.world,j=g.journey,a=j.a;
  if(terminal){
   for(let n=0;n<30*34&&g.run.door<1;n++)j.advance(1/30);
   if(!g.run.terminal||g.run.door<1)throw Error('Did not arrive at the terminal with doors open');
   g.updateHUD();
  }
  w.resolution=1;w.resize();
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
  window.turn=(yaw,tilt=-.048)=>w.look(-wrap(yaw-w.pan)/(.0041*w.zoom),(w.tilt-tilt)/(.0041*w.zoom));
  window.sim=(sec,until)=>{
   const n=Math.ceil(sec*30);
   for(let i=0;i<n;i++){
    j.advance(sec/n);
    if(until==='exit'&&!w.passage||until==='enter'&&w.passage)break;
   }
   g.updateHUD();
  };
  window.snap=render=>{
   const s=w.passage,p=w.threshold??s,q=p?.connection.start;
   if(render)w.render(g.params());
   const pair=w.connection;
   const passing=s?s.stagedRail?.preview?.opposing:w.opposing;
   const pos=w.camera.position.clone(),quat=w.camera.quaternion.clone();
   // Destination platforms have an independent rail origin and bearing.
   // Project the last frame inside the stairs into that exact basis before
   // comparing it with the first frame outside, not with the source station.
   const destPos=pos.clone(),destQuat=quat.clone();
   if(s&&pair?.end){
    destPos.applyMatrix4(pair.end.out);
    destQuat.premultiply(quat.clone().setFromRotationMatrix(pair.end.out));
   }
   if(s&&pair){
    pos.applyMatrix4(pair.start.out);
    quat.premultiply(quat.clone().setFromRotationMatrix(pair.start.out));
   }
   return {
    image:render?w.canvas.toDataURL('image/jpeg',.95).split(',')[1]:null,
    d:a.d,x:a.x,y:a.y,side:a.side,location:a.location,stop:a.station?.id,path:g.run.path.id,
    pan:w.pan,tilt:w.tilt,zoom:w.zoom,fov:w.camera.fov,elapsed:j.elapsed,
    passage:s?.option.title,step:s?.step,length:s?.hall.length,localX:s?.x,
    lane:s?.rampLane?.stopId,ramp:s?.hall.profile?.ramps?.hall,
    flight:s?.flight?.stage,atGate:s?.atGate,auto:s?.auto,opening:q?.key,
    shared:!!(p?.hall?.path?.span||p?.hall?.path?.apron),displayed:!!pair?.a.face.parent,atEnd:!!pair?.b?.face.parent,
    physical:!!s&&pair?.a.face.parent===w.scene,
    physicalEnd:!!s?.stagedRail&&pair?.b?.face.parent===s.stagedRail.scene,
    startRun:s?.sourceApron,endRun:s?.targetApron,
    imageEyes:render?[pos.toArray(),quat.toArray()]:null,
    destEyes:render?[destPos.toArray(),destQuat.toArray()]:null,
    passing:passing?[...passing.active].map(([id,item])=>({
     id,d:item.d,cars:item.train.cars.map(c=>c.group.id),attached:item.train.cars.every(c=>c.group.parent===passing.scene)
    })):null,
    doorDraws:pair?[pair.a.renders,pair.b?.renders]:null,
    pressed:j.buttons.has('w'),entered:!!w.passage,
    menu:document.getElementById('modal').open,
    vehicle:j.current?.vehicle?.id,phase:j.current?.phase,
    safe:!a.outside||a.nav.canStand(a.d,a.x,{side:a.side,radius:.205}),
    apron:!!s?.hall?.path?.apron,stagedOutlook:s?.stagedRail?.preview?.city?.canDraw(),viewTiles:render?(s?.stagedRail?.preview?.city??w.city)?.stats?.()?.tiles:undefined,
    triangles:render?w.stats().triangles:undefined};
  };
  window.sim(1.9);
 },{origin,name,quality});
 console.log('loaded');
 await page.locator('#quickOff').click();
 const go=(sec,until)=>page.evaluate(([sec,u])=>window.sim(sec,u),[sec,until]);
 const turn=(yaw,tilt)=>page.evaluate(([t,k])=>window.turn(t,k),[yaw,tilt]);
 const logs=[];
 const shot=async(label,render=paint)=>{
  const {image,...s}=await page.evaluate(r=>window.snap(r),render);
  if(image)writeFileSync(out+'/'+label+'.jpg',Buffer.from(image,'base64'));
  logs.push({label,...s});writeFileSync(out+'/telemetry.json',JSON.stringify(logs,null,2));
  console.log(label,JSON.stringify([s.stop,s.opening,s.step,s.lane,s.displayed,s.atEnd,s.pressed,s.d,s.x]));
  assert(!s.menu);assert(s.safe);
  return s;
 };
 await go(4.6);
 const start=await shot('01-platform',false);
 assert.equal(start.location,'platform');
 const native=network.paths.find(p=>p.id===start.path);
 const frame=createMetricFrame(native,terrain,alignment),path=frame.path,stop=path.stops.find(s=>s.id===start.stop);
 const nav=platformNavigation({route:path.route,stop,frame,type:sectionAt(path,stop.d).type});
 const q=nav.portals.find(q=>q.side===start.side&&q.key===key);
 assert(q,'Missing '+key+' from '+nav.portals.filter(t=>t.side===start.side).map(o=>o.key).join(', '));
 const approach=approachOpening({...start,nav},q);
 assert(approach);
 const yaw=openingAxis(q).yaw;
 const marks=approach.path.slice(0,-1);
 if(marks.length){
  const last=marks.at(-1),origin=marks.at(-2)??start;
  const endDist=Math.hypot(origin.d-last.d,origin.x-last.x);
  if(endDist>3.5)marks.splice(-1,0,{d:last.d+(origin.d-last.d)*2.33/endDist,x:last.x+(origin.x-last.x)*2.33/endDist});
 }
 await page.keyboard.down('w');
 for(let i=0;i<marks.length;i++){
  const pose=await page.evaluate(mark=>{
   const a=window.__railTest.game.journey.a;
   const dx=mark.x-a.x,dd=mark.d-a.d;
   window.turn(Math.atan2(-dx,dd));
   window.sim(Math.hypot(dx,dd)/1.55);
   return window.snap(false);
  },marks[i]);
  assert(!pose.entered,'Passed another doorway while walking to the chosen one: '+pose.opening);
  assert(Math.hypot(pose.x-marks[i].x,pose.d-marks[i].d)<.035,'Blocked at waypoint '+i+' of '+marks.length+' '+JSON.stringify({actual:[pose.d,pose.x],goal:marks[i],pan:pose.pan}));
  if(i===marks.length-2&&paint){
   await turn(Math.atan2(pose.x-q.x,q.d-pose.d),.014);
   await shot('02-approach');
  }
 }
 await turn(yaw,.009);
 const at=await shot('03-mouth',true);
 assert(at.pressed);assert.equal(at.opening,key);assert(at.displayed||at.shared);
 if(at.shared)assert.deepEqual(at.doorDraws,[0,0]);
 if(tap){
  await page.keyboard.up('w');
  await page.mouse.click(width*.5,height*.5);
  await go(1.45);
  const guided=await shot('04-tap',true);
  assert(guided.entered&&guided.auto);
  await page.keyboard.down('w');
 }else{
  const gap=-openingCoordinates(q,at.d,at.x).s;
  await go(Math.max(0,(gap-.048)/1.55));
  const st=await shot('04-before',true);
  await go(.16,'enter');
  const en=await shot('05-after',true);
  assert(en.entered&&!en.auto&&en.pressed);
  assert.equal(en.fov,st.fov);assert.equal(en.tilt,st.tilt);assert.equal(en.zoom,st.zoom);
  const delta=Math.hypot(...st.imageEyes[0].map((x,i)=>x-en.imageEyes[0][i]));
  const dot=st.imageEyes[1].reduce((v,x,i)=>v+x*en.imageEyes[1][i],0);
  const turnAngle=2*Math.acos(Math.min(1,Math.abs(dot)));
  console.log('SEAM',delta,'m',turnAngle*180/Math.PI,'deg');
  assert(delta<.12&&turnAngle<.023);
 }
 await turn(0,-.041);await go(1.85);
 const first=await shot('05a-first-flight',true);
 if(first.startRun>3.22&&!first.shared){
  assert(first.physical,'first flight is not in the live station');
  await page.keyboard.up('w');await turn(Math.PI,-.081);
  const turnAround=await shot('05b-track-view',true);
  assert(!turnAround.displayed,'a second screen must not fill the view back over a physical stair');
  await turn(0,-.041);await page.keyboard.down('w');
  await go((first.startRun-first.step+.68)/1.59);
 }
 const hall=await shot('06-hall');
 await page.keyboard.up('w');
 await turn(Math.PI,-.083);
 const back=await shot('07-back',true);
 assert(back.displayed||back.shared);
 if(back.shared)assert.deepEqual(back.doorDraws,[0,0]);
 await turn(0,-.031);await page.keyboard.down('w');
 if(hall.ramp){
  const here=hall.step+(hall.lane==='70067'?4.88:0);
  await go((hall.ramp+2.56-here)/1.59);
  const lobby=await shot('08-lobby',true);assert(lobby.entered);
  const dest=lobby.lane==='70067'?-1.99:1.99;
  await turn(dest>0?-Math.PI/2:Math.PI/2);
  await go(Math.abs(dest-lobby.localX)/1.59);
  await turn(Math.PI,-.072);
  const other=await shot('09-turn',true);
  assert.notEqual(other.lane,hall.lane);
  const count=other.step-(other.lane==='70067'?4.88:0)+(hall.lane==='70067'?4.88:0);
  await go((count-5.6)/1.59);
 }else{
  await go(Math.max(0,(hall.length-hall.step-5.6)/1.59));
 }
 const leaving=await shot('10-destination',true);assert(leaving.atEnd||leaving.shared);
 if(leaving.shared)assert.deepEqual(leaving.doorDraws,[0,0]);
 if(leaving.endRun>2.2&&!leaving.shared){
  await go((5.6-leaving.endRun+1)/1.59);
  const high=await shot('10a-arrival-flight',true);
  assert(!high.atEnd,'the rail scene is in front of the player now');
  await go((leaving.endRun-1-.038)/1.59);
 }else await go(((leaving.shared?leaving.length-leaving.step:5.6)-.038)/1.59);
 const out1=await shot('11-bay',true);
 assert(out1.entered&&out1.pressed);
 if(out1.shared)assert(!out1.atEnd);
 else if(out1.endRun>2.2)assert(!out1.atEnd);
 else if(!out1.endRun||out1.endRun<.2)assert(out1.atEnd);
 await go(.15,'exit');
 const out2=await shot('12-platform',true);
 assert(!out2.entered&&out2.stop!==start.stop&&out2.pressed);
 if(out1.apron){
  assert.equal(out1.stagedOutlook,true,'The destination city is not ready before stepping onto the platform');
  assert(out1.viewTiles>=4&&out2.viewTiles>=out1.viewTiles,'A blank city on the far side');
  assert.ok(out1.passing&&out2.passing,'Missing destination traffic observer');
  // A late report can add service and a trip can end during a step. Only
  // compare the vehicles present on both sides of the boundary.
  for(const train of out1.passing){
   const after=out2.passing.find(x=>x.id===train.id);
   if(!after)continue;
   assert(train.attached&&after.attached,'A background train was left in a detached scene');
   assert.deepEqual(after.cars,train.cars,'Rebuilt a visible background vehicle on arrival');
   assert(Math.abs(train.d-after.d)<1.2,'Opposing train jumped at the landing');
  }
  if(process.env.REQUIRE_PASSING==='1')assert.ok(out1.passing.some(t=>out2.passing.some(v=>v.id===t.id)),
    'The replay needs a moving opposite-track train on both sides of the step');
 }
 assert.equal(out1.fov,out2.fov);assert.equal(out1.zoom,out2.zoom);assert.equal(out1.tilt,out2.tilt);
 const displacement=Math.hypot(...out2.destEyes[0].map((x,i)=>x-out1.destEyes[0][i]));
 const rotation=2*Math.acos(Math.min(1,Math.abs(out2.destEyes[1].reduce((v,x,i)=>v+x*out1.destEyes[1][i],0))));
 console.log('SEAM at destination',displacement,'m',rotation*180/Math.PI,'deg');
 assert(displacement<.12&&rotation<.023);
 await go(.8);await page.keyboard.up('w');await shot('13-landing');
 assert.equal(errors.length,0,JSON.stringify(errors));
 console.log('PASS',origin,name,key);
}finally{await browser.close()}
