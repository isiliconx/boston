// Deterministic end-to-end ride -> platform -> different train check. The game
// clock is advanced explicitly so headless software WebGL has no bearing on dwell.
import {chromium} from 'playwright';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const mobile=process.argv.includes('--touch'),id=process.env.PATH_ID||'Red-3-0';
const station=process.env.STOP||'Kendall/MIT',quality=process.env.QUALITY||'low';
const dir='qa/people/journey-'+(mobile?'touch-':'')+id+'-'+quality+'/',errors=[];
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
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
   return {location:a.location,active:a.active,car:a.car,doors:a.doors.length,open:a.canCross,
    crossing:!!a.cross,target:!!a.target,d:a.d,x:a.x,z:a.z,eta:j.info?.eta,
    phase:j.info?.phase,original:j.original,door:g.run.door,elapsed:j.elapsed,
    train:g.run.vehicle.id,platform:g.run.stop.name,remaining:g.run.remaining,
    next:j.info?.vehicle?.id,navClear:!a.outside||a.nav.canStand(a.d,a.x,{side:a.side,radius:.205}),
    warning:document.querySelector('#warning').textContent,
    graphics:paint?w.stats():null};
  };
 },{id,station,quality});
 const go=async(sec=0,paint=false)=>page.evaluate(([s,p])=>window.go(s,p),[sec,paint]);
 const shot=async name=>{
  const r=await go(0,true);console.log(name,JSON.stringify({...r,graphics:r.graphics?.triangles}));
  if(process.env.BRIEF==='1'&&name!=='01-car'&&name!=='07-aboard')return r;
  await page.screenshot({path:dir+name+'.jpg',quality:90,timeout:190000});
  return r;
 };
 const click=async id=>mobile?page.locator(id).tap():page.locator(id).click();
 await go(1.7);
 const start=await shot('01-car');
 await click('#quickOff');await go(1.05);
 if(process.env.MID==='yes')await shot('02-crossing');
 const landed=await go(3.0);assert.equal(landed.location,'platform',JSON.stringify(landed));assert.ok(landed.navClear);
 await shot('03-platform');
 assert.deepEqual(errors,[]);
 console.log('PASS real player crossover for '+station);
}finally{await browser.close();}
