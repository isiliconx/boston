// Render pairs from the exact same pose with and without mirrored car glass.
// No photographic playback or compositing. Uses the normal app renderer.
import {chromium} from 'playwright';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const id=process.env.PATH_ID||'Red-3-0',station=process.env.STOP||'Kendall/MIT',
  quality=process.env.QUALITY||'high',fleet=process.env.FLEET||undefined;
const viewport={width:+process.env.W||1192,height:+process.env.H||670};
const dir='qa/people/saloon-revision'+(process.env.SUFFIX||'')+'/',errors=[];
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
  window.shot=({side=0,reflection=true,view='passenger',time=15,weather='clear',door=0,cam={},position=null})=>{
   settings.hour=time;settings.weather=weather;
   g.view(view);w.reduced=true;
   if(side){w.side=.29*side;w.pan=-side*1.52;w.tilt=.008;w.zoom=.92}
   Object.assign(w,cam);
   if(position!=null){r.d=position;w._rendered=false}
   r.commandOpen=!!door;r.door=door;r.speed=0;
   if(position!=null)for(let i=0;i<100;i++){
    w.render({...g.params(),skipDraw:true});if(!w.city.stats().remaining)break;
   }
   w.windowMirror.draw=reflection?draw:()=>w.windowMirror.reset();
   w.render(g.params());
   const gl=w.renderer.getContext();
   const cast=w.commuters.people.filter(p=>p.index===0).map(p=>{
    const rig=p.actor.rig,hip=rig?.getObjectByName('pelvis')?.getWorldPosition(p.root.position.clone());
    const height=hip?p.root.worldToLocal(hip).y:null;
    const c=p.actor.contact;
    return {name:p.actor.style.name,id:p.actor.style.id,pose:p.pose,x:p.root.position.x,z:p.root.position.z,height,
     grip:!!p.seat.grip,contactError:c?c.world.distanceTo(c.target):null,visible:p.root.visible};
   });
   return {cast,side,view,reflection,frames:w.windowMirror.frames,reflect:w.windowMirror.active?.strength.value||0,
    error:gl.getError(),calls:w.stats().calls,triangles:w.stats().triangles,textures:w.stats().textures};
  };
 },{id,station,quality,fleet});
 const report={};
 const shot=async(name,options={})=>{
  const r=await page.evaluate(opt=>window.shot(opt),options);report[name]=r;console.log(name,JSON.stringify(r));
  assert.equal(r.error,0);
  assert.ok(r.cast.filter(p=>p.pose==='sit'&&p.height<.68).length>=6,'seat poses are established even on the first reduced-motion frame');
  assert.ok(r.cast.filter(p=>p.pose==='idle'||p.pose==='phone').length<=1,'avoid a row of rigid standing figures');
  assert.ok(r.cast.some(p=>p.grip&&p.contactError!==null&&p.contactError<.065),'guard rail should have a real hand contact');
  if(options.side&&options.reflection!==false)assert.ok(r.reflect>.48);
  await page.screenshot({path:dir+name+'.png'});return r;
 };
 await shot('01-open',{door:1});
 await shot('02-closed');

 assert.ok(!errors.length);
 writeFileSync(dir+'receipt.json',JSON.stringify(report,null,2));console.log('PASS visible cabin cast and grip');
}finally{await browser.close()}
