import * as T from 'three';
import {prepareLayers} from '../../src/materials.js';
import {createMetricFrame,sectionAt} from '../../src/geometry.js';
import {Run,scenario} from '../../src/service.js';
import {createTrain} from '../../src/train.js';
import {createStation} from '../../src/station.js';
import {createCommuters} from '../../src/commuters.js';
import net from '../../data/network.json';
import rail from '../../data/transit-rail.json';
import terrain from '../../data/city-terrain.json';
const scene=new T.Scene(), renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;
document.body.append(renderer.domElement);
scene.background=new T.Color('#6e8492');
scene.add(new T.HemisphereLight('#dfedff','#6b655c',1.50));
const light=new T.DirectionalLight('#fff2da',2.38);light.position.set(-8,8,-5);scene.add(light);
const camera=new T.PerspectiveCamera(56,innerWidth/innerHeight,.04,240);
async function start(){
 await prepareLayers();
 let t=0,active=null;
 window.launch=({id='Orange-3-0',name='Forest Hills'}={})=>{
  active?.commuters.dispose();active?.train.dispose();active?.station.group.removeFromParent();
  const p=net.paths.find(p=>p.id===id),frame=createMetricFrame(p,terrain,rail), index=p.stops.findIndex(s=>s.name===name);
  const run=new Run(p,frame,scenario(p,index)), route=p.route, train=createTrain({route,headsign:p.headsign});
  train.total=train.cars.reduce((n,c)=>n+c.length,0);const g=train.cars[0].group,car=train.cars[0];
  let offset=train.total*.5;
  for(const c of train.cars){
   const g=c.group;
   const a=run.d+offset-c.length*.5;offset-=c.length;
   const f=frame.point(a+c.profile.wheelbase),b=frame.point(a-c.profile.wheelbase);
   g.position.copy(f).lerp(b,.5);
   g.rotation.set(Math.atan2(f.y-b.y,Math.hypot(f.x-b.x,f.z-b.z)),Math.atan2(b.x-f.x,b.z-f.z),0,'YXZ');
   scene.add(g);
  }
  const stop=run.stop;
  const station=createStation({route,stop,type:sectionAt(run.path,stop.d).type,frame,headsign:p.headsign,direction:p.direction,quality:'medium'});
  scene.add(station.group);
  const commuters=createCommuters({train,run,quality:'medium',boarding:true});
  active={run,train,g,car,station,commuters};
  return window.go({to:0});
 };
 window.go=({to=0,angle='in',close=false}={})=>{
  const {run,train,g,car,commuters}=active;
  if(close)run.close();
  for(let i=0;run.clock+.0005<to&&i<900;i++){
   const step=Math.min(.033,to-run.clock);
   run.advance(step);train.update({door:run.door,side:run.side});
   commuters.update({time:run.clock,door:run.door,station:run.stop});
  }
  const z=run.path.route==='Blue'?-3.65:0,x=run.side;
  const eye=angle==='out'?new T.Vector3(x*2.60,2.73,z+2.28):new T.Vector3(-x*.29,car.profile.floor+1.47,z+2.18);
  const aim=angle==='out'?new T.Vector3(x*1.43,1.94,z):new T.Vector3(x*1.47,car.profile.floor+.80,z-.05);
  camera.position.copy(g.localToWorld(eye));camera.lookAt(g.localToWorld(aim));
  renderer.render(scene,camera);
  return {state:commuters.boarding?.state,door:run.door,time:run.clock,stage:commuters.boarding?.transit.x,stats:renderer.info.render};
 };
 window.loaded=true;
}
start();
