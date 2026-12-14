import {primeCuts} from './program-prep.js';
import {streetLight} from './street-light.js';
import * as T from 'three';
import {Atmosphere} from './atmosphere.js';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {landingOf,streetProfile,clamp} from './landmark-paths.js';
import {streetPeople} from './landmark-people.js';
import * as common from './landmark-common.js';
import * as copley from './landmark-copley.js';
import * as state from './landmark-state.js';
import * as wharf from './landmark-wharf.js';

const places={common,copley,state,wharf};
const up=new T.Vector3(0,1,0);
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export function addLanding(option,profile){
 const d=landingOf(option);
 if(!d||!profile.connection)return;
 const path=streetProfile(option,profile,places[d.id].district);
 if(path){profile.gateway=path;profile.rear=profile.gate+path.flat}
}

// Cut one rectangular stair well out of the neighborhood, not out of the
// hall or its treads. Planes are in the continuous hall frame, including
// during the oblique view from the platform. They cannot move with the eye.
const shaftUsers=new WeakMap();
function releaseShaft(renderer){
 const use=shaftUsers.get(renderer);
 if(!use||--use.count>0)return;
 renderer.localClippingEnabled=use.original;
 shaftUsers.delete(renderer);
}
function openShaft(renderer,group,p){
 const historical=p.def.id==='state';
 const wharf=p.def.id==='wharf',left=historical?-6:wharf?-1.538:-1.799,right=historical?6:wharf?3.774:1.799;
 const a=historical?p.heel-49:p.heel-p.def.head+.022,b=p.heel-(historical?.084:.017);
 const cuts=[new T.Plane(new T.Vector3(-1,0,0),left),new T.Plane(new T.Vector3(1,0,0),-right),
  new T.Plane(new T.Vector3(0,0,1),a),new T.Plane(new T.Vector3(0,0,-1),-b),
  new T.Plane(up.clone(),-p.level-(historical?4.14:.218))];
 if(!shaftUsers.has(renderer))shaftUsers.set(renderer,{original:renderer.localClippingEnabled,count:0});
 shaftUsers.get(renderer).count++;
 renderer.localClippingEnabled=true;
 group.updateMatrixWorld(true);
 const zone=new T.Box3(new T.Vector3(left,p.level-8,-b),new T.Vector3(right,p.level+(historical?4.14:.218),-a));
 if(p.turn){
  const transform=new T.Matrix4().makeRotationY(-Math.PI/2);
  transform.setPosition(p.turn.radius-p.turn.after,0,-p.turn.before-p.turn.radius);
  zone.applyMatrix4(transform);
  for(const cut of cuts)cut.applyMatrix4(transform);
 }
 const sphere=new T.Sphere();
 group.traverse(o=>{
  if(!o.isMesh)return;
  const src=o.isInstancedMesh?o:o.geometry;
  if(!src.boundingSphere)src.computeBoundingSphere();
  sphere.copy(src.boundingSphere).applyMatrix4(o.matrixWorld);
  if(!sphere.intersectsBox(zone))return;
  for(const m of [].concat(o.material||[])){
   if(!m.isMeshStandardMaterial&&!m.isMeshBasicMaterial&&!m.isMeshLambertMaterial)continue;
   m.clippingPlanes=cuts;m.clipIntersection=true;m.clipShadows=true;
  }
 });
 // At State the street and the ceramic lobby floor have adjacent edges at
 // grade. Keep the deeper lobby behind the masonry, not through the sidewalk.
 if(historical)return streetSide=>{
  cuts[1].constant=-(streetSide?2.341:6);
  cuts[2].constant=p.heel-(streetSide?11.716:49);
  cuts[4].constant=-p.level-(streetSide?.127:4.14);
 };
}
function historicMasonry(scene,p){
 if(p.def.id!=='state')return;
 const planes=[new T.Plane(new T.Vector3(-1,0,0),200),new T.Plane(new T.Vector3(0,0,-1),200)];
 for(const o of scene.children){
  if(!o.isMesh||o.geometry?.type==='BoxGeometry'&&o.material?.isShaderMaterial)continue;
  const m=o.material;
  if(m?.isMeshStandardMaterial||m?.isMeshBasicMaterial){
   m.clippingPlanes=planes;
  }
 }
 return streetSide=>{
  planes[0].constant=streetSide?2.349:200;
  planes[1].constant=streetSide?-p.heel+11.78:200;
 };
}
const c0=new T.Color(0x373632),warm=new T.Color(0xf5eee3),stone=new T.Color(0xa28f7a);
export function cityLight({scene,renderer,skySource,skyEnv,quality}){
 if(!renderer?.shadowMap||!skySource?.material?.uniforms?.panorama?.value||!skyEnv)return null;
 // The sky texture and PMREM are shared; all uniforms, the shadow map and
 // precipitation are local. Looking back down through the door cannot move
 // the sun or the rain in the live station scene.
 const a=new Atmosphere(scene,renderer,null,quality,{env:skyEnv,sky:skySource.material.uniforms.panorama.value});
 scene.remove(a.lamp,a.lamp.target,a.cabin,a.platform);
 scene.environmentIntensity=.315;
 const f=quality==='high'?72:64;
 Object.assign(a.sun.shadow.camera,{left:-f,right:f,top:f,bottom:-f});
 a.sun.shadow.camera.updateProjectionMatrix();
 return a;
}

export function streetWorld({scene,renderer,quality,reduced,actorFactory,profile,entry,interior,lighting}){
 const p=profile.gateway,district=p.district,id=district.id;
 const camera=new T.PerspectiveCamera(71,1,.042,9400);
 const inverse=new T.Quaternion().setFromAxisAngle(up,-p.streetYaw);
 const sunlight=new T.Vector3(),aim=new T.Vector3(),origin=new T.Vector3(p.origin.x,p.level,-p.origin.s);
 const fade=1/(id==='state'?4.46:8.37);
 const streetPoint=new T.PointLight(0xffe8bb,0,9.7,1.8);
 const fixture=p.place(-.24,p.heel-2.713);
 streetPoint.position.set(fixture.x,p.level+1.94,-fixture.s);
 scene.add(streetPoint);
 let kit,people,script,bounds,radiance,info=null,visible=true;
 const shell=historicMasonry(scene,p);
 function build(){
  if(kit||!renderer||typeof document==='undefined')return;
  kit=landmarkKit(id,quality);
  kit.group.position.copy(origin);kit.group.rotation.y=p.streetYaw;
  scene.add(kit.group);
  script=places[id].buildDistrict(kit);
  kit.finish();
  radiance=streetLight(kit.group,id,quality,lighting,district.floor);
  bounds=openShaft(renderer,kit.group,p);
  people=streetPeople({district,group:kit.group,quality,reduced,actorFactory});
  // The initial gate camera must not draw unlit city batches through the
  // ceiling. prime() prepares a single real exterior pass at the exit.
  kit.group.visible=false;
 }
 function update({dt=0,time=0,hour=15.1,solar,eye,weather='clear',night=0,ordinal,passage,reduced,camera:worldCamera}){
  if(!eye)return;
  entry.update(eye);
  const r=passage?.street,onFoot=!!r,open=r?.stage==='outside';
  const ahead=r?p.travel-r.d:p.travel+Math.max(0,profile.length-(passage?.step??0));
  const exposed=open?1:ease(1,0,ahead*fade),dist2=r?r.point[0]**2+r.point[1]**2:0;
  const stillInside=!open||dist2<(id==='state'?14:24)**2;
  const current=stillInside&&!(id==='state'&&open&&p.home(r.point).s<-.15);
  if(visible!==current){for(const obj of interior)obj.visible=current;visible=current}
  if(passage?.stage==='passage'&&(onFoot||passage.step>=profile.length-22))build();
  const beyond=id==='state'&&(open||ahead<.215);
  shell?.(beyond);bounds?.(beyond);
  const seen=open||ahead<(id==='state'?17:p.turn?12:p.travel+2.1);
  if(kit)kit.group.visible=seen;
  if(solar)sunlight.set(solar.x,solar.y,solar.z);
  else sunlight.set(.35,.71,.6).normalize();
  aim.copy(sunlight).applyAxisAngle(up,p.streetYaw);
  if(lighting){
   const {sun,ambient}=lighting;
   const source={x:aim.x,y:aim.y,z:aim.z,night};
   lighting.update({hour,weather,clock:time,eye,lead:eye,front:eye,tunnel:0,platform:0,view:'platform',solarPosition:source});
   lighting.weather.update(eye,time,weather,open?ease(.18,1.63,Math.sqrt(dist2)):0);
   lighting.sky.visible=seen;
   const inside=1-exposed;
   if(inside>.001){
    // Let the top lamp be a warm pool at night while the street and the
    // cool sky come into view. The gate retains its own lit interior.
    ambient.color.lerp(warm,inside);ambient.groundColor.lerp(stone,inside);
    ambient.intensity+=(1.59-ambient.intensity)*inside;
    sun.intensity+=(.62-sun.intensity)*inside;
    scene.fog.color.lerp(c0,inside);
    scene.fog.near+=(1-scene.fog.near)*inside;
    scene.fog.far+=(101-scene.fog.far)*inside;
    scene.environmentIntensity+=(.33-scene.environmentIntensity)*inside;
   }
   scene.environmentRotation.y+=p.streetYaw;
   streetPoint.intensity=2.9+night*22;
  }
  if(kit&&seen){
   camera.position.copy(eye).sub(origin).applyQuaternion(inverse);
   if(worldCamera){
    camera.quaternion.copy(inverse).multiply(worldCamera.quaternion);
    camera.fov=worldCamera.fov;camera.aspect=worldCamera.aspect;camera.zoom=worldCamera.zoom;
    camera.updateProjectionMatrix();
   }
   camera.updateMatrixWorld(true);
   const params={dt,time,ordinal,weather,night,day:1-night,rain:+(weather==='rain'),camera,sun:sunlight,solar,reduced,horizon:lighting?.sky?.material?.uniforms?.haze?.value};
   radiance.update(params);params.directLight=radiance.directLight;
   people?.update(params);
   params.obstacles=[camera.position,...(people?.obstacles??[])];
   kit.update(params);script?.update?.(params);
  }
  const surface=!open?'stone':id==='wharf'?(r.point[0]<279?'brick':'stone'):
   id==='common'?(r.point[1]<-143?'brick':'gravel'):id==='copley'&&r.point[0]<34?'brick':'stone';
  info=!onFoot?null:{id,night,point:r.point,pan:0,outside:exposed,stairs:!open&&p.at(r.d).stairs,surface,
   listeners:people?.nearby??0,pedestrians:people?.pedestrians??[],traffic:script?.traffic?.()??[],
   gate:open?0:ease(2.41,.89,Math.hypot(p.at(r.d).s-p.gate-.835,r.x*.73)),moving:0};
 }
 function prime(cam){
  if(!kit)return;
  // Initialize the street matrix, skylight, shadow casters and mirrors for
  // the driver's first actual draw. Do not advance the simulation or move
  // a walker, and do not leave the gate open on the platform preview.
  const r={stage:'entry',d:p.travel-.32,point:[0,0],x:0};
  const u=p.place(0,p.heel-.32);
  cam.position.set(u.x,p.level+1.60,-u.s);
  cam.rotation.set(-.03,p.heading(p.heel),0,'YXZ');
  cam.updateMatrixWorld(true);
  update({eye:cam.position,camera:cam,reduced:true,passage:{stage:'passage',street:r}});
  try{primeCuts(kit.group,()=>renderer.render(scene,cam))}
  finally{kit.group.visible=false;info=null}
 }
 return {profile:p,build,update,prime,get root(){return kit?.group},get info(){return info},
  dispose(){
   people?.dispose();script?.dispose?.();radiance?.dispose();
   if(kit){disposeDistrict(kit.group);releaseShaft(renderer)}
   lighting?.dispose();entry.dispose();streetPoint.dispose?.();
  }};
}
