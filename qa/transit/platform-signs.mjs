import {build} from 'esbuild';
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const js=String.raw`
import * as T from 'three';
import net from './data/network.json';
import terrain from './data/city-terrain.json';
import alignment from './data/transit-rail.json';
import {createStation,platformNavigation} from './src/station.js';
import {createMetricFrame,sectionAt} from './src/geometry.js';
import {createPlatformSigns} from './src/platform-signs.js';
window.render=(id,stationName,mode)=>{
  const route=net.paths.find(p=>p.id===id), f=createMetricFrame(route,terrain,alignment);
  const p=f.path,s=p.stops.find(v=>v.name===stationName),kind=sectionAt(p,s.d).type;
  const scene=new T.Scene();scene.background=new T.Color(kind==='tunnel'?'#0a141a':'#677b84');
  scene.add(new T.HemisphereLight('#f0e8d5','#50555e',kind==='tunnel'?.67:1.75));
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  r.setSize(1280,720);r.toneMapping=T.ACESFilmicToneMapping;
  document.body.replaceChildren(r.domElement);
  const g=createStation({route:p.route,stop:s,type:kind,frame:f,quality:'medium',headsign:p.headsign,direction:p.direction});scene.add(g.group);
  g.update({d:s.d,night:kind==='tunnel'?0:.6,time:3,hour:18});
  const run={path:p,frame:f},nav=platformNavigation({route:p.route,stop:s,type:kind,frame:f});
  const meshCount=()=>{let n=0;scene.traverse(v=>{if(v.isMesh)n++});return n;};
  const count=meshCount(),signs=createPlatformSigns({scene,run,quality:'medium'});
  const now=Date.now()/1000;
  const target=p.route==='Red'&&p.direction===0?'Braintree':p.headsign;
  const info=mode==='ride'?null:{canWait:true,mode,phase:'approach',path:p,stop:s,
    next:{id:'sample',direction:p.direction,headsign:target,eta:94},
    vehicle:{id:'sample',isScheduled:mode==='schedule',updated:now-4}};
  signs.update({station:s,navigation:nav,info,mode:mode==='ride'?null:mode,time:1,now});
  const signsAll=[];g.group.traverse(m=>{if(m.material?.userData?.platformDisplay?.opposite===false&&m.isInstancedMesh)signsAll.push(m)});
  if(!signsAll.length)throw new Error('Station has no authentic housing: '+stationName);
  scene.updateMatrixWorld(true);
  const m=signsAll[0],matrix=new T.Matrix4();
  m.getMatrixAt(stationName==='Copley'&&m.count>=4?2:0,matrix);
  const mm=new T.Matrix4().multiplyMatrices(m.matrixWorld,matrix), center=new T.Vector3().setFromMatrixPosition(mm),
    normal=new T.Vector3(0,0,1).transformDirection(mm);
  const camera=new T.PerspectiveCamera(54,1280/720,.04,450);
  camera.position.copy(center).addScaledVector(normal,kind==='tunnel'?7.3:3.0);
  camera.position.y-=kind==='tunnel'?1.45:.69;
  camera.lookAt(center.clone().add(new T.Vector3(0,-.29,0)));
  r.render(scene,camera);
  const first=g.group.userData.platformDisplayRows;
  return {first,count,signInstances:m.count,meshesAfter:meshCount(),
    center:center.toArray(),frames:typeof r.info.render.calls==='number'?r.info.render.calls:null};
};
`;
const content=(await build({stdin:{contents:js,resolveDir:process.cwd()},bundle:true,format:'iife',write:false,sourcemap:false,logLevel:'silent'})).outputFiles[0].text;
const out=resolve(process.argv[2]??'/tmp/headway-platform-signs');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
try{
  await page.setContent('<body style="margin:0">');await page.addScriptTag({content});
  for(const [id,station,mode] of [['Red-1-0','Kendall/MIT','live'],['Red-1-1','Charles/MGH','schedule'],
    ['Green-B-812-1','Copley','live'],['Orange-3-0','North Station','ride']]){
    const qa=await page.evaluate(args=>render(...args),[id,station,mode]);
    console.log(station,mode,qa);
    assert.equal(qa.count,qa.meshesAfter);
    assert(qa.signInstances>=1);
    assert(qa.first);
    const name=station.toLowerCase().replace(/[^a-z0-9]+/g,'-');
    await page.screenshot({path:resolve(out,name+'.png')});
  }
}finally{await browser.close();}
