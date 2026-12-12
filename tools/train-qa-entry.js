import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createTrain } from '../src/train.js';
import { createCommuters } from '../src/commuters.js';

const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:false,powerPreference:'high-performance'});
const ratio=1;
render.setPixelRatio(ratio);
render.setSize(window.innerWidth, window.innerHeight);
render.toneMapping=T.ACESFilmicToneMapping;
render.toneMappingExposure=1.15;
render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;
document.body.appendChild(render.domElement);
const env=new RoomEnvironment();const pmrem=new T.PMREMGenerator(render);
const scene=new T.Scene();scene.environment=pmrem.fromScene(env,.035).texture;env.dispose();pmrem.dispose();
scene.background=new T.Color('#273039');
scene.fog=new T.Fog('#273039',17,76);
const hemi=new T.HemisphereLight('#d0e4fa','#716058',1.19);scene.add(hemi);
const key=new T.DirectionalLight('#fff1da',2.77);key.position.set(-8,12,-5);scene.add(key,key.target);key.target.position.set(0,0,0);
key.castShadow=true;key.shadow.camera.left=-13;key.shadow.camera.right=13;key.shadow.camera.top=13;key.shadow.camera.bottom=-13;key.shadow.camera.far=45;key.shadow.normalBias=.015;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0005;
const rim=new T.DirectionalLight('#c8dcff',.93);rim.position.set(10,7,4);scene.add(rim);
const camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.045,110);

function box(col,x,y,z,w,h,d,rough=.89,metal=0) {
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:col,roughness:rough,metalness:metal}));
 o.position.set(x,y,z);scene.add(o);o.receiveShadow=true;return o;
}
box(0x343a3e,0,-.21,0,54,.22,108,.88,.11);
for(const s of [-1,1]){
 box(0x76797b,s*6.5,.915,0,8.95,.55,76,.84,.1);
 box(0xb69c4d,s*2.23,1.197,0,.44,.026,76,.73,.1);
 for(let j=0;j<110;j++)box(0x8e7b46,s*2.235,1.213,(j-55)*.695,.378,.008,.018);
 box(0x7a7d7e,s*.717,-.065,0,.072,.095,76,.35,.58);
 box(0x979b9a,s*.717,-.013,0,.074,.026,76,.27,.72);
 for(const z of [-28,-18,-8,2,12,22,32]){
   box(0x6c777c,s*7.0,4, z,.24,6,.343,.9,.17);
   box(0x464a50,0,6.86,z,15.20,.18,.21,.8,.12);
 }
}
for(let j=0;j<150;j++)box(j%2?0x3d3835:0x423d37,0,-.102,(j-75)*.53,2.47,.106,.192,.97,.05);
let train=null,crowdPack=null;
window.trainQA=({route='Red',variant='',headsign='ALEWIFE',angle='hero',night=0,door=0,side=0,articulation=0,wet=0,crowd=false}={})=>{
 crowdPack?.dispose();crowdPack=null;
 train?.dispose();
 train=createTrain({route,variant,headsign});
 let cursor=0, previous=0;
 train.cars.forEach(({group,length},i)=>{
  if(i)cursor+=(previous+length)*.5;
  previous=length;group.position.z=cursor;
  group.traverse(o=>{if(o.isMesh){o.castShadow=o.material.name!=='glass';o.receiveShadow=true;}});
  scene.add(group);
 });
 const car=train.cars[0];
 if(crowd) {
  crowdPack=createCommuters({train,run:{speed:15,vehicle:{id:route+'-'+variant},path:{id:route}},quality:'high'});
  crowdPack.update({time:2.2,night,view:angle==='hero'?'exterior':'passenger'});
 }
 const a=car.length*.5;
 train.update({door,side,speed:15,throttle:.55,night,articulation,overhead:true,wet,time:1.42});
 if(angle==='hero') {camera.fov=39;camera.position.set(-6.0,4.47,-a-8.1);camera.lookAt(-.05,1.78,-a+3.10);}
 if(angle==='human'){
  const r=crowdPack.people.find(x=>x.stance==='seated');
  camera.fov=48;
  const q=r.root.position;
  camera.position.set(0,q.y+1.67,q.z+1.50);
  camera.lookAt(q.x*.85,q.y+.82,q.z+.027);
 }
 if(angle==='door') {camera.fov=50;camera.position.set(5.80,3.11,0);camera.lookAt(0,2.0,0);}
 if(angle==='cab') {
  camera.fov=54;camera.position.copy(train.cab);
  if(car.sections.length)camera.position.applyAxisAngle(new T.Vector3(0,1,0),articulation*.5);
  camera.lookAt(camera.position.x-.02,camera.position.y-.33,camera.position.z-3.5);
 }
 if(angle==='passenger'){
  camera.fov=60;camera.position.copy(train.passenger);
  camera.position.z=car.profile.articulated?2.0:Math.min(5.3,a*.66);
  camera.lookAt(.07,camera.position.y-.40,-a);
 }
 if(angle==='joint'){
  camera.fov=37;camera.position.set(-6.3,2.84,-2.5);camera.lookAt(0,1.5,0);
 }
 lum(night);
 camera.updateProjectionMatrix();
 render.render(scene,camera);
 return {renderer:render.info.render,type:train.series,cars:train.cars.map(c=>c.profile.series),cab:train.cab.toArray(),riders:crowdPack?.people.length??0};
};
function lum(n){scene.environmentIntensity=n?.62:1.19;hemi.intensity=n?.75:1.19;key.intensity=n?.59:2.77;rim.intensity=n?.7:.93;}
