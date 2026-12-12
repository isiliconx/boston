// Real Chromium canvas picking. Equal controls must operate via mouse and touch;
// synthetic time only replaces the passage of slow software-rendered frames.
import {chromium} from 'playwright';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const mobile=process.argv.includes('--touch'),id=process.env.PATH_ID||'Red-3-0';
const station=process.env.STOP||'Kendall/MIT',quality=process.env.QUALITY||'low',fleet=process.env.FLEET||undefined;
const viewport={width:+process.env.W||(mobile?390:1280),height:+process.env.H||(mobile?844:720)};
const dir='qa/cabs/'+(mobile?'touch-':'')+id+'-'+(fleet||'default')+'-'+quality+'-'+viewport.width+'/',errors=[];
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-precise-memory-info','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,offline:true});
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
  g.tick=()=>{};settings.quality=quality;settings.hints=true;settings.sound=false;settings.weather='rain';
  traffic.jump(16*3600+28*60);
  await g.start({id:'qa-'+id,label:'QA',manual:true,fleet,route:path.route,pathId:path.id,d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'drive');
  if(!g.active)throw Error(document.getElementById('modal')?.textContent||'No game');
  const w=g.world,d=w.driver,r=g.run;
  w.resolution=1;w.resize();
  const events=[],raw=d.sound;
  d.sound=e=>{events.push([e.kind,e.on??e.value]);raw(e)};
  window.go=(seconds=0,paint=false)=>{
   for(let i=0;i<Math.ceil(seconds*10);i++)g.journey.advance(Math.min(.1,seconds-i*.1));
   if(paint)w.render(g.params());
   else w.cabinet.update(g.journey.elapsed,1,'cab');
   g.audioTick();g.updateHUD();
   return {focus:d.focus,cmd:r.commandOpen,door:r.door,side:r.side,lever:r.lever,speed:r.speed,eb:d.eb,
    traction:d.traction,pressure:d.pressure,lamps:d.headlamps,wipers:d.wipers,angle:d.motion,page:d.page,
    held:d.held,bell:d.bell,cab:d.cabLamp,events:events.slice(-6),type:w.train.fleet,
    err:paint?w.renderer.getContext().getError():0,gl:paint?w.stats().triangles:undefined};
  };
  window.pos=name=>{
   const p=w.cabinet.project(name,w.camera);if(!p)return null;
   const x=p.x*innerWidth,y=p.y*innerHeight,el=document.elementFromPoint(x,y);
   const actual=w.cabinet.hit(w.camera,{x:p.x*2-1,y:1-p.y*2});
   return {x:+x.toFixed(2),y:+y.toFixed(2),el:el?.id||el?.tagName,actual};
  };
 },{id,station,quality,fleet});
 const go=async(sec=0,paint=false)=>page.evaluate(([s,p])=>window.go(s,p),[sec,paint]);
 const shot=async name=>{
  const r=await go(0,true);console.log(name,JSON.stringify(r));assert.equal(r.err,0);
  await page.screenshot({path:dir+name+'.jpg',quality:94});return r;
 };
 const hud=async id=>mobile?page.locator(id).tap():page.locator(id).click();
 const press=async name=>{
  const p=await page.evaluate(name=>window.pos(name),name);
  assert.equal(p?.el,'screen',name+' blocked '+JSON.stringify(p));
  assert.equal(p.actual,name.replace(/^pedal:/,''),name+' hit '+JSON.stringify(p));
  if(mobile)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);
  return go(.05);
 };
 await go(1.9);await shot('01-road');
 await hud('#desk');await go(.45);
 const start=await shot('02-desk');assert.ok(start.focus);
 const coords=await page.evaluate(()=>Object.fromEntries(['left','right','shut','signal','announce','emergency','headlamps','wipers','cabLamp','enable','brake','power','display','lever','coast'].map(n=>[n,window.pos(n)])));
 console.log('projection',JSON.stringify(coords));
 if(process.env.VISUAL_ONLY!=='1'){
  if(mobile){
   for(const name of ['wipers','cabLamp','enable','headlamps']){
    const button=page.locator('#cabTouch [data-cab="'+name+'"]');
    if(!await button.isVisible())continue;
    const prop={wipers:'wipers',cabLamp:'cab',enable:'traction',headlamps:'lamps'}[name];
    const initial=(await go())[prop];
    await button.tap();assert.notEqual((await go())[prop],initial);
    await button.tap();if((await go())[prop]!==initial)await button.tap();
    assert.equal((await go())[prop],initial);
   }
  }
  if(id.startsWith('Mattapan')){
   assert.equal((await press('pedal:enable')).traction,false);
   assert.equal((await press('pedal:enable')).traction,true);
   assert.equal((await press('pedal:brake')).lever,-1);
   assert.equal((await press('pedal:power')).lever,0);
   console.log('All three PCC floor pedal picks passed');
  }
  assert.equal((await press('power')).lever,0);
  assert.equal((await press('signal')).held,false);
  const pa=await press('announce');assert.ok(pa.events.some(a=>a[0]==='switch'&&a[1]==='announce'));
  assert.equal((await press('display')).page,1);
  assert.equal((await press('wipers')).wipers,1);
  assert.equal((await press('cabLamp')).cab,true);
  assert.equal((await press('headlamps')).lamps,0);
  assert.equal((await press('enable')).traction,false);
  assert.equal((await press('shut')).cmd,false);
  await go(2.0);
  assert.equal((await press('power')).lever,0);
  assert.equal((await press('enable')).traction,true);
  assert.equal((await press('power')).lever,1);
  const initial=await go(2);console.log('first power notch (m/s)',initial.speed);
  if(id==='Red-3-0'&&station==='Kendall/MIT')assert.ok(initial.speed>.065,'P1 must pull away from Kendall/MIT');
  if(!mobile&&coords.lever){
   const {x,y}=await page.evaluate(()=>window.pos('lever'));
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-78,{steps:5});await page.mouse.up();
   assert.ok((await go(.1)).lever>=3);
  }
  if(mobile||!coords.lever){
   assert.equal((await press('power')).lever,2);
   assert.equal((await press('power')).lever,3);
  }
  await go(5.5);
  await shot('03-running');
  assert.ok((await go()).speed>.1);
  assert.equal((await press('left')).cmd,false);
  assert.equal((await press('right')).cmd,false);
  assert.equal((await press('brake')).eb,false);
  assert.equal((await press('emergency')).eb,true);
  assert.equal((await press('power')).lever,-5);
  assert.equal((await press('emergency')).eb,true);
  await go(8);const stop=await shot('04-stopped');assert.equal(stop.speed,0);
  const release=await press('emergency');assert.ok(!release.eb&&!release.lever);
  await page.keyboard.press('z');assert.equal((await go()).focus,false);
  assert.ok(!errors.length);
  writeFileSync(dir+'receipt.json',JSON.stringify({start,coords,stop,release,errors},null,2));console.log('PASS');
 }
}finally{await browser.close()}
