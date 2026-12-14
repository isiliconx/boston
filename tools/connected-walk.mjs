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
  await g.start({id:'qa-'+origin,manual:true,route:path.route,pathId:origin,headsign:path.headsign,
   d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'ride');
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  const w=g.world,j=g.journey,a=j.a;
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
    displayed:!!pair?.a.face.parent,atEnd:!!pair?.b?.face.parent,
    imageEyes:render?[pos.toArray(),quat.toArray()]:null,
    destEyes:render?[destPos.toArray(),destQuat.toArray()]:null,
    doorDraws:pair?[pair.a.renders,pair.b?.renders]:null,
    pressed:j.buttons.has('w'),entered:!!w.passage,
    menu:document.getElementById('modal').open,
    vehicle:j.current?.vehicle?.id,phase:j.current?.phase,
    safe:!a.outside||a.nav.canStand(a.d,a.x,{side:a.side,radius:.205}),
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
  assert(Math.hypot(pose.x-marks[i].x,pose.d-marks[i].d)<.035,'Blocked at waypoint '+i+' of '+marks.length);
  if(i===marks.length-2&&paint){
   await turn(Math.atan2(pose.x-q.x,q.d-pose.d),.014);
   await shot('02-approach');
  }
 }
 await turn(yaw,.009);
 const at=await shot('03-mouth',true);
 assert(at.pressed);assert.equal(at.opening,key);assert(at.displayed);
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
 const hall=await shot('06-hall');
 await page.keyboard.up('w');
 await turn(Math.PI,-.083);
 const back=await shot('07-back',true);
 assert(back.displayed);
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
  await go((count-4.2)/1.59);
 }else{
  await go((hall.length-hall.step-4.2)/1.59);
 }
 const leaving=await shot('10-destination',true);assert(leaving.atEnd);
 await go((4.2-.038)/1.59);
 const out1=await shot('11-bay',true);
 assert(out1.entered&&out1.atEnd&&out1.pressed);
 await go(.15,'exit');
 const out2=await shot('12-platform',true);
 assert(!out2.entered&&out2.stop!==start.stop&&out2.pressed);
 assert.equal(out1.fov,out2.fov);assert.equal(out1.zoom,out2.zoom);assert.equal(out1.tilt,out2.tilt);
 const displacement=Math.hypot(...out2.destEyes[0].map((x,i)=>x-out1.destEyes[0][i]));
 const rotation=2*Math.acos(Math.min(1,Math.abs(out2.destEyes[1].reduce((v,x,i)=>v+x*out1.destEyes[1][i],0))));
 console.log('SEAM at destination',displacement,'m',rotation*180/Math.PI,'deg');
 assert(displacement<.12&&rotation<.023);
 await go(.8);await page.keyboard.up('w');await shot('13-landing');
 assert.equal(errors.length,0,JSON.stringify(errors));
 console.log('PASS',origin,name,key);
}finally{await browser.close()}
