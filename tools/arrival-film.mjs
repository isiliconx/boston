// One uncut exterior arrival using the game's station walk, the published
// Red Line timetable, an unmodified train and the production audio state.
// Default: render occasional checks. --frames: write every frame and trace.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out=process.env.OUT||'qa/journeys/harvard-arrival',quality=process.env.QUALITY||'low';
const capture=process.argv.includes('--frames'),width=Number(process.env.WIDTH||(capture?960:672));
const fps=24,duration=32;
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({
 executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1,offline:true});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,310))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text().slice(0,420))});
 page.setDefaultTimeout(240000);
 await page.goto(pathToFileURL('qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async quality=>{
  const {game:g,traffic,paths,settings}=window.__railTest;
  const path=paths.get('Red-1-1'),stop=path.stops.find(s=>s.name==='Harvard');
  g.tick=()=>{};
  Object.assign(settings,{quality,sound:false,hints:false,hour:16+28/60,sun:'normal'});
  traffic.jump(16*3600+28*60);
  await g.start({id:'qa-'+path.id,manual:true,route:path.route,pathId:path.id,headsign:path.headsign,
   d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0,fleet:'red'},'ride',
   {poster:'Harvard',cam:{carIndex:0}});
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  const w=g.world,j=g.journey;
  const events=[],event=g.event.bind(g),normal=g.audio.update.bind(g.audio);
  g.event=e=>{const n=g.pending.length;event(e);if(g.pending.length>n)events.push({...e})};
  g.audio.update=b=>{window.frameAudio={...b,muted:false,events:events.splice(0)};normal(b)};
  window.discard=()=>events.splice(0);
  window.queue=()=>events.map(e=>[e.kind,e.headsign,e.vehicle?.id]);
  w.resolution=1;w.resize();
  window.turn=(yaw,tilt=0)=>{
   const a=yaw-w.pan;
   w.look(-Math.atan2(Math.sin(a),Math.cos(a))/(.0041*w.zoom),(w.tilt-tilt)/(.0041*w.zoom));
  };
  window.sim=sec=>{
   const steps=Math.max(1,Math.ceil(sec*30));
   for(let k=0;k<steps;k++)j.advance(sec/steps);
   g.updateHUD();
  };
  window.sim(1.9);
 },quality);
 await page.locator('#quickOff').click();
 const prepared=await page.evaluate(({fps})=>{
  const g=window.__railTest.game,j=g.journey,w=g.world,a=j.a;
  window.sim(4.6);
  if(!a.outside||a.station?.id!=='70068')throw Error('Not on the upper platform');
  const side=Math.sign(a.x);
  j.buttons.add('w');
  window.turn(-side*Math.PI/2);window.sim(2.4/1.55);
  window.turn(0);window.sim(2.35/1.55);
  j.buttons.delete('w');
  for(let k=0;k<820&&!(j.gone&&j.current?.eta>45);k++)j.advance(.1);
  if(!j.allowSkip)throw Error('Not enough lead time');
  window.discard();
  j.skip(); // Start immediately after the player's Skip to approach.
  const lead=j.current.eta;
  const ease=x=>{const u=Math.min(1,Math.max(0,x));return u*u*(3-2*u)};
  const vehicle=j.current?.vehicle?.id,consist=w.incoming?.train;
  if(!vehicle||!consist||vehicle===g.run.vehicle.id)throw Error('Missing the next scheduled train');
  w.zoom=.925;
  window.watch=(i,draw)=>{
   const t=lead-i/fps;
   const yaw=side*(Math.PI-.295-(Math.PI-.295-2.106)*ease((10.3-t)/5.15));
   window.turn(yaw,-.043+.063*ease((14-t)/6)-.065*ease((3-t)/3.3));
   if(i>0)j.advance(1/fps);
   const v=j.current;
   if(v.vehicle?.id!==vehicle||consist!==w.incoming?.train||v.mode!=='schedule'||!v.visible)throw Error('Identity lost at '+i);
   if(!a.nav.canStand(a.d,a.x,{side:a.side,radius:.205})||w.passage)throw Error('Lost the waiting marker');
   w.render({...g.params(),skipDraw:!draw});
   const nearby=w.platformPeople.passengers.filter(p=>!p.locked&&p.actor?.bones?.head&&
     p.actor.root.position.distanceTo(w.camera.position)<10);
   let floor=1;
   for(const p of nearby){
    const actor=p.actor;
    const q=actor.bones.head.getWorldPosition(actor.root.position.clone());
    floor=Math.min(floor,(q.y-actor.root.position.y)/actor.height);
   }
   if(draw){
    g.audioTick();
    if(w.renderer.getContext().getError())throw Error('WebGL error at '+i);
   }
   return {image:draw?w.canvas.toDataURL('image/jpeg',.95).split(',')[1]:null,info:draw?window.frameAudio:null,
    pose:{frame:i,vehicle,people:nearby.length,headFraction:floor,phase:v.phase,door:v.door,delta:v.d-a.station.d,speed:v.speed,eta:v.eta,boarding:v.canBoard}};
  };
  return {vehicle,start:j.current?.eta,d:a.d,x:a.x,firstCalls:window.queue()};
 },{fps});
 const lead=prepared.start;
 console.log('Ready',JSON.stringify(prepared));
 assert(lead>=23.99&&lead<25.01);
 assert.deepEqual(prepared.firstCalls,[['platformApproach','Alewife',prepared.vehicle]]);
 const started=Date.now(),trace=[],history=[];
 let boarded=false,last=null;
 for(let i=0;i<duration*fps;i++){
  const draw=capture||i%36===0||i===duration*fps-1;
  const {image,info,pose}=await page.evaluate(([f,d])=>window.watch(f,d),[i,draw]);
  if(last){
   assert(pose.delta>=last.delta-.0001&&pose.delta-last.delta<14.51/fps);
   assert(pose.speed<=last.speed+.0001);
  }
  if(pose.door>0)assert(pose.delta===0&&pose.speed===0);
  assert(pose.headFraction>.76,'Standing rider sinking at '+i+': '+pose.headFraction);
  if(pose.boarding)boarded=true;
  if(pose.eta===0&&i>=lead*fps+1)assert.equal(pose.speed,0);
  if(i%48===0||draw&&!capture||i===duration*fps-1)
   console.log(i,Math.round((Date.now()-started)/100)/10+' s',pose.phase,pose.eta.toFixed(2),pose.delta.toFixed(1),pose.speed.toFixed(2),pose.door.toFixed(2));
  history.push(pose);last=pose;
  if(draw){
   assert(image&&info);
   writeFileSync(out+'/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(image,'base64'));
   if(capture)trace.push({...info,time:i/fps});
  }
 }
 assert(boarded&&history[0].delta<-70);
 assert.deepEqual(errors,[]);
 writeFileSync(out+'/poses.json',JSON.stringify(history));
 if(capture){
  assert.deepEqual(trace.flatMap(v=>v.events.map(e=>e.kind)),['platformApproach']);
  writeFileSync(out+'/trace.json',JSON.stringify({frames:trace,fps}));
 }
 const samples=history.reduce((n,v)=>n+v.people,0);
 assert(samples>0);
 console.log('PASS',history.length,'poses, one physical train, doors only at rest.',
   samples,'standing rider samples, lowest head joint/height',Math.min(...history.map(p=>p.headFraction)));
}finally{await browser.close()}
