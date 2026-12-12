import * as T from 'three';
import {createCity} from '../src/city.js';
import {createFrame,project,unproject} from '../src/geometry.js';

const qs=new URLSearchParams(location.search);
const route=qs.get('route')??'Red', desired=qs.get('stop')??'Charles/MGH';
const network=await fetch('/data/network.json').then(r=>r.json());
const data=await fetch('/data/city-world.json').then(r=>r.json());
const terrain=await fetch('/data/city-terrain.json').then(r=>r.json());
const path=network.paths.find(p=>p.route===route&&p.primary&&p.direction===+(qs.get('dir')??0));
const frame=createFrame(path,terrain);
const stop=path.stops.find(s=>s.name===desired)||path.stops.find(s=>s.name.includes(desired));
if(!stop)throw Error('unknown stop: '+desired+' from '+path.stops.map(s=>s.name));
let d=qs.has('distance')?+qs.get('distance'):stop.d+(+qs.get('offset')||0);
const p=frame(d).position;

console.log('city QA: data and grade ready',performance.now());
const W=+qs.get('w')||1360,H=+qs.get('h')||900;
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setSize(W,H);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.1;
document.body.append(renderer.domElement);
document.body.style='margin:0;background:#171c20;';
const scene=new T.Scene();
scene.background=new T.Color(0x93adbd);scene.fog=new T.FogExp2(0x93adbd,.00067);
const sky=new T.HemisphereLight(0xb2cfdf,0x4c4335,1.63);scene.add(sky);
const sun=new T.DirectionalLight(0xffdfb0,2.35);sun.position.set(-900,370,1150);scene.add(sun);
const env=document.createElement('canvas');env.width=384;env.height=192;
const ctx=env.getContext('2d'),g=ctx.createLinearGradient(0,0,0,192);
g.addColorStop(0,'#73919f');g.addColorStop(.49,'#cbdce3');g.addColorStop(.55,'#9e9990');g.addColorStop(1,'#494841');
ctx.fillStyle=g;ctx.fillRect(0,0,384,192);
const t=new T.CanvasTexture(env);t.colorSpace=T.SRGBColorSpace;t.mapping=T.EquirectangularReflectionMapping;
scene.environment=t;scene.environmentIntensity=.34;
const c=new T.PerspectiveCamera(48,W/H,.4,7700);
const city=createCity({scene,data,terrain,project,unproject,path,frame});
console.log('city QA: scene constructed',performance.now());
let night=qs.has('night')?1:0,time=3;
if(night){
 scene.background.set(0x24314a);scene.fog.color.copy(scene.background);renderer.toneMappingExposure=1.25;
 sky.color.set(0x5d83b5);sky.intensity=.63;sun.color.set(0x84acd8);sun.intensity=.36;scene.environmentIntensity=.19;
}
const center=qs.has('poi')?qs.get('poi').split(',').map(Number):null;
let poi=center?project(center[0],center[1]):{x:p.x,z:p.z};
const nx=+qs.get('x')||-37, nz=+qs.get('z')||-138, ny=+qs.get('y')||49;
c.position.set(p.x+nx,p.y+ny,p.z+nz);c.lookAt(poi.x,qs.has('aimY')?+qs.get('aimY'):Math.max(p.y,14),poi.z);
const tilePerf=[];
for(let i=0;i<900;i++){
 const t=performance.now();
 city.update({position:p,d,time,night,wet:qs.has('wet')?1:0,quality:qs.get('quality')??'medium'});
 tilePerf.push(performance.now()-t);
 if(i>0&&city.stats().remaining===0)break;
}
console.log('city QA: tiles loaded',performance.now(),city.stats());
renderer.render(scene,c);
console.log('city QA: rendered',performance.now());
const sailing=scene.getObjectByName('Charles River sailing');
const oldSail=sailing?.children[0]?.position.clone();
const boatVisible=Boolean(sailing?.visible);
city.update({position:p,d,time:time+2,night,wet:qs.has('wet')?1:0,quality:qs.get('quality')??'medium'});
const sailingMoved=Boolean(oldSail&&oldSail.distanceTo(sailing.children[0].position)>.01);
city.update({position:p,d,time,night,wet:qs.has('wet')?1:0,quality:qs.get('quality')??'medium'});
window.cityStats={stop,path:path.name,p,d,camera:c.position,boatVisible,sailingMoved,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,
 geo:renderer.info.memory.geometries,city:city.stats(),maxMs:Math.max(...tilePerf),avgMs:tilePerf.reduce((a,b)=>a+b,0)/tilePerf.length};
window.cityTest={
 update(a,quality,t=5) {const q=frame(a).position;city.update({position:q,d:a,time:t,night,wet:0,quality});renderer.render(scene,c);return city.stats()},
 dispose(){city.dispose()}
};
