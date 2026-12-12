// Uses a separately constructed QA offline HTML. Does not overwrite app QA
// output or invoke the shared journey test.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const path=process.argv[2];
if(!path)throw Error('Usage: node qa/people/player-curb-browser.mjs /path/to/isolated/Headway-Boston.html');
const dir='qa/people/player-curb-browser/';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:790,height:480},offline:true});
 page.setDefaultTimeout(190000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text());});
 await page.goto(pathToFileURL(path).href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 console.log('Isolated app atlas loaded');
 await page.evaluate(async()=>{
  const {game:g,paths,settings,traffic}=window.__railTest;
  const id='Green-E-C1-0',p=paths.get(id),s=p.stops.find(x=>x.name==='Fenwood Road');
  g.tick=()=>{};settings.quality='low';settings.sound=false;traffic.jump(16*3600+11*60);
  await g.start({id:'qa-player-curb',label:'3675',fleet:'type7',manual:true,route:p.route,pathId:p.id,d:s.d,stationId:s.parentId,stopId:s.id,status:'STOPPED_AT',speed:0},'ride');
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  g.world.resolution=1;g.world.resize();
  // A deliberately long fixed QA dwell permits both transfers without
  // changing the production timetable or door controller.
  g.run.dwell=17;
  const clock=(T)=>{for(let n=Math.ceil(T/.04),i=0;i<n;i++)g.journey.advance(T/n);};
  clock(1.75);
  const place=()=>{
   const w=g.world,a=w.walker,c=a.cross;
   const p=a.describe(w.train,g.run.d);
   const eye=w.cameraPose();
   return {where:a.location,active:a.active,surface:p.support??null,crossing:!!c,d:a.d,x:a.x,
    road:!!c?.door.street,door:g.run.door,dy:p.y,into:p.into?.y,alt:w.camera.position.y,
    phase:g.journey.info?.phase??null,original:g.journey.original,dwell:g.run.dwell,stopped:g.run.docked,targets:a.target?.path?.length??0,canCross:a.canCross,
    eye:[w.camera.position.x,w.camera.position.y,w.camera.position.z],progress:c?c.elapsed/c.duration:0,camD:eye?.eyeD};
  };
  window.curbAdvance=({to='platform',capture=true}={})=>{
   const log=[];
   for(let j=0;j<320;j++){
    clock(.037);const v=place();
    log.push(v);
    if(capture&&v.road&&v.surface==='road'&&v.progress>.35&&v.progress<.73){
     g.world.render(g.params());return {log,last:v,captured:true};
    }
    if(v.where===to&&!v.crossing){
     g.updateHUD();g.world.render(g.params());return {log,last:v,captured:false};
    }
   }
   return {log,last:place(),timedOut:true};
  };
  window.curbPlace=place;
 });
 console.log('Fenwood Road Type 7 spawned');
 await page.keyboard.press('e');
 const lane=await page.evaluate(()=>window.curbAdvance());
 assert.ok(lane.captured&&lane.last.road&&lane.last.crossing,JSON.stringify(lane.last));
 await page.screenshot({path:dir+'01-road.jpg',quality:90});
 const platform=await page.evaluate(()=>window.curbAdvance({capture:false}));
 assert.equal(platform.last.where,'platform');assert.equal(platform.last.crossing,false);
 await page.screenshot({path:dir+'02-curb.jpg',quality:90});
 await page.keyboard.press('e');
 const boarded=await page.evaluate(()=>window.curbAdvance({capture:false,to:'car'}));
 await writeFile(dir+'trace.json',JSON.stringify({lane,platform,boarded,errors},null,2));
 assert.equal(boarded.last.where,'car');assert.equal(boarded.last.crossing,false);
 assert.ok(boarded.log.some(q=>q.surface==='road'&&q.road));
 assert.ok(boarded.log.some(q=>q.surface?.startsWith('tread')));
 assert.ok(lane.log.every(q=>Number.isFinite(q.alt)));
 await page.screenshot({path:dir+'03-boarded.jpg',quality:90});
 await writeFile(dir+'trace.json',JSON.stringify({lane,platform,boarded,errors},null,2));
 assert.deepEqual(errors,[]);
 console.log('PASS actual E curb exit and boarding',lane.last,platform.last,boarded.last);
}finally{await browser.close();}
