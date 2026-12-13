// Standalone browser material and geometry proof. No test API in the player.
import {chromium} from 'playwright';
import {build} from 'esbuild';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {stationVisits} from '../src/station-visits.js';
import network from '../data/network.json' with {type:'json'};

const out=process.env.OUT||'qa/visit-scenes',quality=process.env.QUALITY||'low';
mkdirSync(out,{recursive:true});
const withCity=process.argv.includes('--outlook');
const source=(await build({stdin:{resolveDir:process.cwd(),contents:`
 import {createStationVisit} from './src/station-farehall.js';
 import * as T from 'three';
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(1000,580);renderer.setPixelRatio(1);
 renderer.toneMapping=T.ACESFilmicToneMapping;
 const camera=new T.PerspectiveCamera(68,1000/580,.052,280);
 document.body.replaceChildren(renderer.domElement);document.body.style.margin=0;
 let hall,data;
 window.city=async()=>{
  const [world,terrain,ground]=await Promise.all(['world','terrain','ground'].map(async k=>{
   const r=await fetch('https://headway.test/'+k);return k==='ground'?r.arrayBuffer():r.json();
  }));
  data={...world,terrain,ground};
 };
 window.shot=function(option,quality,position,pan,tilt,x,night){
  const start=performance.now();
  if(option){hall?.dispose();hall=createStationVisit({option,quality,reduced:true,data})}
  const p=hall.profile;
  const built=performance.now()-start;
  const distance=position==='stair'?p.pieces.find(x=>x.risers)?.d0??.1:
   position==='near'?p.length:position==='hall'?p.length-p.depth+1.32:position==='behind'?p.length-1.19:position;
  const pose=hall.pose(distance/p.length,x||0);
  camera.position.copy(pose.position);camera.quaternion.copy(pose.quaternion);
  camera.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(tilt||0,pan||0,0,'YXZ')));
  hall.update({eye:camera.position,night,dt:.1,reduced:true});
  renderer.toneMappingExposure=hall.exposure;
  renderer.render(hall.scene,camera);
  return {style:p.style,scene:hall.outlook,built:Math.round(built),calls:renderer.info.render.calls,tris:renderer.info.render.triangles,
   buffers:renderer.info.memory.geometries,textures:renderer.info.memory.textures};
 };`},bundle:true,write:false,platform:'browser'})).outputFiles[0].text;
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:580},offline:true});
 const errors=[];
 if(withCity){
  const map={world:'data/city-world.json',terrain:'data/city-terrain.json',ground:'assets/city/ground.pack'};
  await page.route('https://headway.test/**',route=>{
   const file=map[new URL(route.request().url()).pathname.slice(1)];
   if(!file)return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
   return route.fulfill({body:readFileSync(file)});
  });
  await page.goto('https://headway.test/');
 }
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,565));console.log(errors.at(-1))}});
 await page.addScriptTag({content:source});
 if(withCity)await page.evaluate(()=>window.city());
 for(const key of (process.env.STATIONS||'pktrm harsq knncl gover lech waban').split(' ')){
  const list=network.paths.flatMap(p=>p.stops.filter(s=>s.parentId==='place-'+key).flatMap(s=>stationVisits(p,s)));
  const choice=list.find(v=>(v.sourceDeck??'center')==='center'&&v.ascend>0)??list[0];
  if(!choice){console.warn('No station',key);continue}
  let option=choice;
  for(const [name,d,yaw=0,pitch=-.04,x=0,night=0]of [
   ...(withCity?[['gate-front','near',0,.01,0],['gate-side','near',-.61,-.023,1.046]]:[]),
   ...(choice.ascend&&!withCity?[['stair','stair',0,.095]]:[]),
   ['hall','hall',-.11,-.027,-1.25],['gate','near',.42,-.23,.4],
   ...(withCity?[]:[['return','behind',-Math.PI+.07,-.055,-.15]]),...(key==='gover'||key==='lech'?[['night','hall',.13,.087,.92,1]]:[])
  ]){
   const result=await page.evaluate(args=>window.shot(...args),[option,quality,d,yaw,pitch,x,night]);
   if(option)console.log(key,JSON.stringify(result));
   option=null;
   await page.screenshot({path:out+'/'+key+'-'+name+'.jpg',quality:93});
  }
 }
 if(errors.length)throw Error(errors[0]);
}finally{await browser.close()}
