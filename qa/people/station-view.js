import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createMetricFrame,sectionAt} from '../../src/geometry.js';
import {Run,scenario} from '../../src/service.js';
import {scheduledPlatformCalls} from '../../src/transit.js';
import {createTrain} from '../../src/train.js';
import {createStation,platformNavigation} from '../../src/station.js';
import {createCommuters} from '../../src/commuters.js';
import {berthDoors} from '../../src/boarding.js';
import {createPlatformPeople,passengerLocation} from '../../src/platform-people.js';
import {preparePeople} from '../../src/people-assets.js';

const fetchJson=async url=>(await fetch(url)).json();
const canvas=document.querySelector('canvas'), renderer=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight,false);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
const gen=new T.PMREMGenerator(renderer), env=gen.fromScene(new RoomEnvironment(),.037).texture;
const network=await fetchJson('/data/network.json'),terrain=await fetchJson('/data/city-terrain.json'),rail=await fetchJson('/data/transit-rail.json');
window.loaded=preparePeople(await(await fetch('/people.pack')).arrayBuffer());
const V=(...args)=>new T.Vector3(...args);
let S;
function animateTrain(train,frame,d,{time,night,view,speed,side,door}){
 let z=train.total*.5;const art=[];
 for(const car of train.cars){
  const a=d+z-car.length*.5;z-=car.length;
  const g=car.group,w=car.profile.wheelbase,h=frame(a);
  const f=frame.point(a+w),b=frame.point(a-w);
  g.rotation.set(Math.atan2(f.y-b.y,Math.hypot(f.x-b.x,f.z-b.z)),Math.atan2(b.x-f.x,b.z-f.z),0,'YXZ');
  if(car.sections?.length){g.position.copy(h.position);art.push(frame.yaw(a+car.length*.25)-frame.yaw(a-car.length*.25));}
  else{g.position.copy(f).lerp(b,.5);art.push(0);}
  g.updateWorldMatrix(true,true);
 }
 train.update({time,night,view,speed,side,door,articulation:art});
}
window.stationSetup=({path='Orange-3-0',name='Forest Hills',view='platform',variant,qu='high',lead=false,sideOffset=0,atD=0,other=false,crowdTime,publishedDwell=false}={})=>{
 if(S){S.crowd.dispose();S.c?.dispose();S.train.dispose();S.st.group.removeFromParent();}
 const native=network.paths.find(p=>p.id===path);
 const index=native.stops.findIndex(s=>s.name===name);
 if(index<0)throw new Error('Unknown station '+name+' '+path);
 const frame=createMetricFrame(native,terrain,rail),run=new Run(native,frame,scenario(native,index));
 if(publishedDwell){
  const call=scheduledPlatformCalls(window.stationTimetable,[{path:native,stop:native.stops[index],index}],crowdTime-6,{lookAhead:950,limit:12})
   .find(d=>d.closeAt-d.arrival>14);
  if(!call)throw Error('No published dwell >14s at '+name);
  run.dwell=call.closeAt-call.arrival;
 }
 const p=run.path,stop=p.stops[index],type=sectionAt(p,stop.d).type;
 const scene=new T.Scene();scene.environment=env;scene.environmentIntensity=.66;
 const train=createTrain({route:p.route,headsign:p.headsign,variant});
 train.total=train.cars.reduce((s,c)=>s+c.length,0);
 const nav=platformNavigation({route:p.route,stop,type,frame,direction:p.direction,headsign:p.headsign});
 const c=other?null:createCommuters({train,run,quality:qu});
 for(const car of train.cars)scene.add(car.group);
 const crowd=createPlatformPeople({scene,run,train:other?null:train,quality:qu,commuters:c});
 const st=createStation({route:p.route,stop,type,frame,quality:"low"});
 scene.add(st.group);
 const outdoors=type!=='tunnel';
 const ground=new T.Mesh(new T.PlaneGeometry(600,600),new T.MeshStandardMaterial({color:0x545553,roughness:.95}));
 ground.rotation.x=-Math.PI*.5;ground.position.copy(frame.point(stop.d));ground.position.y-=.25;
 if(outdoors)scene.add(ground);
 scene.background=new T.Color(outdoors?'#a5b5c0':'#282b30');
 scene.add(new T.HemisphereLight(outdoors?0xd4e4ff:0xebf1fc,0x6e6257,outdoors?1.7:.99));
 if(outdoors){const sun=new T.DirectionalLight(0xfff1d6,1.58);sun.position.set(3,7,-8);scene.add(sun);}
 const camera=new T.PerspectiveCamera(55,innerWidth/innerHeight,.055,850);
 S={run,publishedDwell:publishedDwell?run.dwell:null,p,scene,train,c,frame,crowd,nav,stop,st,camera,time:0,view,type,lead,sideOffset,atD,crowdTime};
 return {d:stop.d,publishedDwell:S.publishedDwell,length:nav.length,side:stop.side,name,route:p.route,type};
};
function pointCam(s,view=s.view){
 const {frame,stop,nav,lead,train,camera}=s;
 const signed=nav.preferredSide, a=stop.d+(lead?train.total*.5-train.cars[0].length*.52:0)+(s.atD??0);
 const floor=nav.sample(a,signed), y=floor.floor;
 if(view==='passenger'){
  const c=train.cars[0];camera.position.copy(c.group.localToWorld(V(.02,c.profile.floor+1.57,train.passenger.z+1.22)));
  camera.lookAt(c.group.localToWorld(V(.10,c.profile.floor+1.42,train.passenger.z-7.1)));
 }else{
  const x=floor.edge+signed*(Math.min(floor.width-.46,2.36)+s.sideOffset);
  camera.position.copy(passengerLocation(frame,a,x,y+1.64));
  camera.lookAt(passengerLocation(frame,a+7.8,floor.edge+signed*.19,y+1.39));
 }
}
window.stationAdvance=({to,manualClose=-1,reduced=false,view,render=true,gone=false,other=false}={})=>{
 const {scene,camera,run,train,crowd,frame,nav,c,stop}=S;
 for(let t=S.time;t<to-1e-6;){
  const dt=Math.min(.027,to-t);t+=dt;
  if(manualClose>=0&&t>=manualClose){run.takeControl();run.close();}
  run.advance(dt);
  const v=view??S.view;
  animateTrain(train,frame,run.d,{time:t,night:0,view:v,speed:run.speed,side:run.side,door:run.door});
  pointCam(S,v);
  c?.update({time:t,view:v,door:run.door,eye:camera.position,reduced});
  crowd.update({time:t,door:run.door,station:stop,navigation:nav,reduced,view:v,
    eye:camera.position,consist:gone?null:train,trainD:run.d,trainState:run,crowdTime:S.crowdTime});
 }
 S.time=to;
 if(render)renderer.render(scene,camera);
 return {time:to,clock:run.clock,door:run.door,commandOpen:run.commandOpen,d:run.d,speed:run.speed,
  ...crowd.statistics(),riders:c?.people.length??0,
  donors:c?.people.filter(p=>p.pose!=='sit').map(p=>[p.car.profile.id,p.index,p.root.position.x,p.root.position.z,p.car.group.visible,p.actor.ready]),
  gates:berthDoors({train,trainD:run.d,run,station:stop,nav,platformPosition:passengerLocation}).map(g=>[g.index,g.z,g.d-stop.d,g.gap]),
  render:{...renderer.info.render},p:crowd.passengers.map(a=>[a.d,a.x,a.velocity,a.phaseType,a.actor.root.visible])};
};
