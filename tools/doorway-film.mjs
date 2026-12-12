// In-engine walk-off QA at Kendall/MIT. Run node tools/build.mjs --qa first.
// With --probe only selected keyframes are drawn; --film draws all frames.
// The images come straight from the canvas. The engine renders the captured
// Web Audio controls later so software-render speed cannot affect timing.
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const test=process.argv.includes('--probe');
if(test===process.argv.includes('--film'))throw Error('Choose --probe or --film');
const label=process.env.STAGE||(test?'doorway-probe':'doorway-film');
assert.match(label,/^[a-zA-Z0-9_-]+$/);
const root='qa/motion/'+label;
const width=Number(process.env.W||896),height=Math.round(width*9/16),fps=24,duration=17;
assert.ok(width>=416&&width<=3840&&width%32===0,'Choose a width divisible by 32');
const quality=process.env.QUALITY||'high',limit=duration*fps;
assert.ok(['high','medium','low'].includes(quality));
const entry='qa/app/Headway-Boston.html';
const checks=new Set((process.env.SAMPLES||'0,60,80,98,103,110,116,128,144,163,188,212,235,260,292,332,370,405').split(',').map(Number));
mkdirSync(root,{recursive:true});
const config={width,height,quality,fps,duration,test,build:createHash('sha256').update(readFileSync(entry)).digest('hex')};
const record=JSON.stringify(config,null,2),manifest=root+'/render.json';
if(existsSync(manifest))assert.equal(readFileSync(manifest,'utf8'),record,'For a different build or resolution, choose another STAGE');
writeFileSync(manifest,record);
const errors=[],frames=[],positions=[],started=Date.now();
const elapsed=()=>((Date.now()-started)/1000).toFixed(2);
const software=process.env.HEADWAY_CPU==='1'?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--disable-dev-shm-usage','--ignore-gpu-blocklist',...software]});
try{
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,offline:true});
 page.setDefaultTimeout(220000);
 page.on('pageerror',err=>{console.log(err.message);errors.push(err.message)});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text().slice(0,400));console.log('ERROR',errors.at(-1))}});
 await page.goto(pathToFileURL(entry).href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 console.log('Boot',elapsed());
 await page.evaluate(async({quality,fps})=>{
  const {game:g,paths,settings,traffic}=window.__railTest;
  g.tick=()=>{};
  const queued=[],emit=g.event.bind(g);
  g.event=e=>{if(g.loading)queued.push(e);emit(e)};
  Object.assign(settings,{quality,hints:false,sound:false,hour:15.1,weather:'clear',sun:'normal',reduced:false});
  traffic.jump(16*3600+28*60);
  const p=paths.get('Red-3-0'),index=p.stops.findIndex(s=>s.name==='Kendall/MIT'),stop=p.stops[index];
  await g.start({id:'practice-'+p.id+'-'+index,fleet:'red',manual:true,route:p.route,pathId:p.id,headsign:p.headsign,d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'ride',{view:'passenger',cam:{zoom:.89,tilt:.004}});
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  const w=g.world,j=g.journey,a=j.a,gl=w.renderer.getContext(),r=g.run;
  w.resolution=1;w.resize();
  j.stand();g.hud=false;g.renderStatic();
  let state={},events=queued,n=0,exit=null,previous=null,p0=0;
  g.audio={ready:true,update:s=>{state=s},announce:async e=>{events.push(e);return true},control:()=>{}};
  settings.sound=true;
  const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
  window.sampleFrame=(i,paint)=>{
   if(i!==n++)throw Error('non-contiguous sample');
   const t=i/fps;
   if(i===96)j.interact();
   if(i>0)j.advance(1/fps);
   if(a.outside&&exit==null){exit=t;p0=w.pan;}
   if(exit!=null){
    const tt=t-exit;
    if(tt<.91)j.buttons.add('w');else j.buttons.delete('w');
    w.pan=p0+(1.74-p0)*ease((tt-.53)/2.26)-1.07*ease((t-11.6)/5.3);
    w.tilt=.004-.065*ease((tt-.10)/.70)+.035*ease((tt-1.7)/1.1);
   }
   // Isolate the chosen service for the acoustic comparison. The crowd,
   // animated doors, dwell, walking camera and train all run normally.
   w.render({...g.params(),fleet:[],skipDraw:!paint});
   const eye=w.camera.position,quat=w.camera.quaternion;
   const pose={time:t,x:eye.x,y:eye.y,z:eye.z,yaw:w.pan,quaternion:quat.toArray(),speed:previous?eye.distanceTo(previous.eye)*fps:0,turn:previous?quat.angleTo(previous.quat)*fps*180/Math.PI:0,exit,crossing:!!a.cross,waypoints:a.target?.path.length,location:a.location,ty:r.d,door:r.door,v:r.speed};
   pose.gap=99;
   const here=[];
   for(const p of w.platformPeople.passengers){
    if(p.side!==1)continue;
    const pos=p.actor.root.position,dd=Math.hypot(pos.x-eye.x,pos.z-eye.z);
    if(dd<4)here.push([p.actor.style.id,Number(dd.toFixed(2)),p.stepAside?'yield':p.phaseType,p.actor.root.visible]);
    pose.gap=Math.min(pose.gap,dd);
   }
   pose.near=here;
   previous={eye:eye.clone(),quat:quat.clone()};
   g.audioTick();
   return {state:{...state,time:t,events:events.splice(0)},pose,jpg:paint?w.canvas.toDataURL('image/jpeg',.982).split(',')[1]:undefined,error:paint?gl.getError():0};
  };
 },{quality,fps});
 console.log('Active',elapsed());
 for(let i=0;i<limit;i++){
  const z=String(i).padStart(4,'0'),file=root+'/'+z+'.jpg';
  const paint=(test?checks.has(i):true)&&(!process.argv.includes('--resume')||!existsSync(file));
  const s=await page.evaluate(({i,paint})=>window.sampleFrame(i,paint),{i,paint});
  if(s.error||errors.length)throw Error('render '+i+' failed '+errors.join('; '));
  if(paint){
   writeFileSync(file,Buffer.from(s.jpg,'base64'));
   if(test||i%6===0)console.log(i,elapsed(),s.pose.location,s.pose.yaw.toFixed(2),s.state.door.toFixed(2),s.state.speed.toFixed(2),s.pose.v.toFixed(2));
  }
  frames.push(s.state);positions.push(s.pose);
 }
 writeFileSync(root+'/trace.json',JSON.stringify({fps,frames}));
 writeFileSync(root+'/poses.json',JSON.stringify(positions));
 console.log('finished',elapsed(),Math.max(...positions.map(p=>p.turn)),Math.max(...positions.map(p=>p.speed)),frames.flatMap(f=>f.events));
 assert.ok(positions.at(-1).location==='platform'&&positions.at(-1).door===0&&positions.at(-1).v>1.4);
 const cross=positions.findIndex(p=>p.crossing),exit=positions.findIndex(p=>p.location==='platform');
 const close=frames.findIndex(s=>s.doorCommand==='close');
 const depart=positions.findIndex(p=>p.v>.05);
 const yaw=Math.max(...positions.map(p=>p.turn));
 const gap=Math.min(...positions.map(p=>p.gap));
 const stats={cross,exit,close,depart,yaw,gap};
 writeFileSync(root+'/crossing.json',JSON.stringify(stats,null,2));
 console.log(stats);
 assert.ok(cross>96&&exit>cross&&close>exit&&depart>close);
 if(quality==='high')assert.ok(gap>.64,'the nearest simulated commuter crowds the doorway');
 assert.ok(yaw<170&&positions.every(p=>p.speed<2.55),'discontinuous turn or translation');
 assert.ok(positions.every((p,j)=>j<exit||p.location==='platform'),'rider left behind must remain on platform');
 assert.ok(frames.flatMap(f=>f.events).some(e=>e.kind==='boarding'));
}finally{await browser.close()}
