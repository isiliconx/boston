// Render pairs from the exact same pose with and without mirrored car glass.
// No photographic playback or compositing. Uses the normal app renderer.
import {chromium} from 'playwright';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const id=process.env.PATH_ID||'Red-3-0',station=process.env.STOP||'Kendall/MIT',
  quality=process.env.QUALITY||'high',fleet=process.env.FLEET||undefined;
const viewport={width:+process.env.W||1192,height:+process.env.H||670};
const dir='qa/windows/'+id+'-'+(fleet||'default')+'-'+quality+'-'+viewport.width+(process.env.SUFFIX||'')+'/',errors=[];
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-precise-memory-info','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport,deviceScaleFactor:1,offline:true});
 page.setDefaultTimeout(210000);
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text().slice(0,450));console.log('ERROR',errors.at(-1))}
  else if(m.type()==='warning'&&!m.text().includes('GPU stall'))console.log('WARNING',m.text().slice(0,160))});
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message,e.stack?.slice(0,330))});
 await page.goto(process.env.APP_URL||pathToFileURL('qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async({id,station,quality,fleet})=>{
  const {game:g,paths,settings,traffic}=window.__railTest;
  const path=paths.get(id),stop=path?.stops?.find(s=>s.name===station);
  if(!stop)throw Error('No station: '+station+' on '+id);
  g.tick=()=>{};settings.quality=quality;settings.hints=false;settings.captions=false;settings.sound=false;
  settings.weather='clear';settings.sun='manual';settings.hour=15;
  traffic.jump(16*3600+28*60);
  await g.start({id:'qa-'+id,label:'QA',manual:true,fleet,route:path.route,pathId:path.id,d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'ride');
  if(!g.active)throw Error(document.getElementById('modal')?.textContent||'No game');
  const w=g.world,r=g.run;
  w.resolution=1;w.resize();g.action('hud');g.journey.advance(2);
  for(const id of ['toast','unhide'])document.getElementById(id).hidden=true;
  const draw=w.windowMirror.draw.bind(w.windowMirror);
  const outer=w.windowMirror.drawOutside.bind(w.windowMirror);
  const film=w.optics?.draw.bind(w.optics);
  window.shot=({capture=false,side=0,reflection=true,floor=true,view='passenger',time=15,weather='clear',door=0,cam={},position=null})=>{
   settings.hour=time;settings.weather=weather;
   g.view(view);w.reduced=true;
   for(const id of ['toast','unhide'])document.getElementById(id).hidden=true;
   if(side){w.side=.29*side;w.pan=-side*1.52;w.tilt=.008;w.zoom=.92}
   Object.assign(w,cam);
   if(position!=null){r.d=position;r.next=r.path.stops.findIndex(s=>s.d>=position);if(r.next<0)r.next=r.path.stops.length-1;w._rendered=false}
   r.commandOpen=!!door;r.door=door;r.speed=0;
   if(position!=null)for(let i=0;i<100;i++){
    w.render({...g.params(),skipDraw:true});if(!w.city.stats().remaining)break;
   }
   w.windowMirror.draw=reflection?draw:()=>w.windowMirror.reset();
   w.windowMirror.drawOutside=reflection?outer:()=>w.windowMirror.reset();
   if(film)w.optics.draw=floor?film:(scene,eye,tunnel,night)=>film(scene,eye,tunnel,night,null);
   w.render(g.params());
   const gl=w.renderer.getContext();
   return {png:capture?w.canvas.toDataURL('image/png').split(',')[1]:null,side,view,reflection,frames:w.windowMirror.frames,reflect:w.windowMirror.active?.strength.value||0,
    outer:w.windowMirror.active?.exterior?.value||0,prepass:w.stats().prepassTriangles,error:gl.getError(),calls:w.stats().calls,triangles:w.stats().triangles,textures:w.stats().textures};
  };
 },{id,station,quality,fleet});
 const report={};
 const shot=async(name,options={})=>{
  const {png,...r}=await page.evaluate(opt=>window.shot(opt),{capture:!!process.env.DIRECT,...options});report[name]=r;console.log(name,JSON.stringify(r));
  assert.equal(r.error,0);
  if(options.side&&options.reflection!==false)assert.ok(r.reflect>.48);
  if(png)writeFileSync(dir+name+'.png',Buffer.from(png,'base64'));
  else await page.screenshot({path:dir+name+'.png'});return r;
 };
 if(process.env.OUTSIDE){
  const cam={orbitYaw:-.682,orbitPitch:.12,orbitRadius:17};
  const opts={view:'exterior',position:8440,cam,time:15.3};
  const active=await shot('01-bridge',opts);
  assert.ok(active.outer>.3);
  await shot('02-bridge-without',{view:'exterior',cam,time:15.3,reflection:false});
  if(!process.env.QUICK){
   const nearby={view:'exterior',cam:{orbitRadius:9.8,orbitPitch:.056,orbitYaw:-.80,orbitAlong:.36},time:15.3};
   await shot('03-near',nearby);
   await shot('04-near-without',{...nearby,reflection:false});
  }
 }else if(process.env.MATCH){
  const match={zoom:.76,walkGoal:-2.98,tilt:.008};
  await shot('01-match',{cam:match,door:1});
  if(!process.env.QUICK){
   await shot('02-nearer',{cam:{...match,walkGoal:-4.52,zoom:.83},door:1});
   await shot('03-window-detail',{cam:{pan:-1.34,side:.31,tilt:.002,zoom:.84},door:1});
  }
 }else if(process.env.RAIN){
  const exterior={time:20.5,weather:'rain',view:'exterior',door:0,cam:{orbitPitch:.132,orbitRadius:13.75,orbitYaw:.725}};
  await shot('05-first-rain',exterior);
  await shot('06-first-rain-without',{...exterior,floor:false});
 }else if(process.env.FLOOR){
  await shot('01-reflection',{door:1});
  await shot('02-without',{door:1,floor:false});
  await shot('03-step',{cam:{tilt:-.19}});
  await shot('04-step-without',{cam:{tilt:-.19},floor:false});
  if(!process.env.QUICK){
    const exterior={time:20.5,weather:'rain',view:'exterior',door:0,cam:{orbitPitch:.132,orbitRadius:13.75,orbitYaw:.725}};
    await shot('05-first-rain',exterior);
    await shot('06-first-rain-without',{...exterior,floor:false});
  }
 }else{
 await shot('01-open',{door:1});
 await shot('02-closed');
 await shot('03-window',{side:1});
 await shot('04-window-off',{side:1,reflection:false});
 await shot('05-angle',{side:1,cam:{pan:-1.04,side:.44,tilt:.018}});
 await shot('06-angle-off',{side:1,reflection:false,cam:{pan:-1.04,side:.44,tilt:.018}});
 await shot('07-left',{side:-1,cam:{pan:1.36}});
 if(id.startsWith('Red-')&&!process.env.QUICK){
  await shot('08-bridge',{position:8440,side:1,time:21});
  await shot('09-bridge-off',{side:1,time:21,reflection:false});
  await shot('10-bridge-cab',{time:21,view:'cab',weather:'rain'});
  await shot('11-bridge-car',{time:21});
  await shot('12-bridge-exterior',{time:15,view:'exterior',cam:{orbitPitch:.115,orbitRadius:16.8,orbitYaw:.81}});
 }
 }
 assert.ok(!errors.length);
 writeFileSync(dir+'receipt.json',JSON.stringify(report,null,2));console.log('PASS');
}finally{await browser.close()}
