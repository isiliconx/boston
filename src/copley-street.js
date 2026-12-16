import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {buildDistrict,district} from './landmark-copley.js';
import {streetLight} from './street-light.js';
import {streetPeople} from './landmark-people.js';
import {createPedestrian} from './people-rig.js';
import {cutStationGeometry} from './station-voids.js';
import {COPLEY_STREET,copleyWorld,copleyLocal} from './copley-layout.js';

export const COPLEY_CITY_RECT=Object.freeze({low:[-102,-6,-91],high:[252,5,131]});
const pt=new T.Vector3(),origin=copleyWorld(0,0);
export function copleyShafts(plan){
 const holes=[];
 for(const [id,door] of plan.outside){
   const c=plan.cells.get(id);
   if(!c)continue;
   const depth=c.kind==='lift'?c.dn:c.kind==='stairs'?Math.min(c.dn,3.5/Math.max(.04,(c.h1-c.h0)/c.dn)):c.dn;
   const start=c.kind==='lift'?-0.05:c.dn-depth,end=c.dn+.09;
   const p=(u,v)=>[c.a[0]+c.u*u-c.v*v,c.a[1]+c.v*u+c.u*v];
   const L=c.width*.5+.075;
   const vertices=[p(start,-L),p(start,L),p(end,L),p(end,-L)];
   holes.push({door,p,vertices,from:c.a,axis:[c.u,c.v],low:[start,-COPLEY_STREET-8,-L],high:[end,.68,L]});
 }
 return holes;
}
export function cutCopleyStreet(geo,placed,shafts){
 let result=geo;
 for(const {from,axis,low,high} of shafts){
   const p=result.attributes.position;
   const c=new Float64Array(p.count*3);
   const [x,z]=from,[u,v]=axis;
   for(let i=0;i<p.count;i++){
    pt.fromBufferAttribute(p,i).applyMatrix4(placed);
    const a=copleyLocal(origin.x+pt.x,origin.z+pt.z);
    c[i*3]=(a[0]-x)*u+(a[1]-z)*v;
    c[i*3+1]=pt.y;
    c[i*3+2]=(a[1]-z)*u-(a[0]-x)*v;
   }
   const next=cutStationGeometry(result,c,[{low,high}]);
   if(next!==result&&result!==geo)result.dispose();
   result=next;if(!result)break;
 }
 return result;
}
export function installCopleyStreet(scene,plan,quality,atmosphere){
 const origin=copleyWorld(0,0),kit=landmarkKit('copley',quality),group=kit.group;
 group.position.set(origin.x,COPLEY_STREET,origin.z);group.name='Copley Square • same world as Green Line';
 const source=buildDistrict(kit);kit.finish();group.updateMatrixWorld(true);
 // A shaft is an actual absence of slab triangles in the shared world.
 // The neighborhood stays loaded when the eye is below the pavement.
 const shafts=copleyShafts(plan),edits=[];
 for(const o of [...group.children]){
   if(!o.isMesh||o.isInstancedMesh||!o.geometry?.attributes?.position)continue;
   o.updateMatrix();
   const bb=o.geometry.boundingBox??(o.geometry.computeBoundingBox(),o.geometry.boundingBox);
   if(bb.min.y+o.position.y>.37||bb.max.y+o.position.y<-.52)continue;
   const cut=cutCopleyStreet(o.geometry,o.matrix,shafts);
   if(cut===o.geometry)continue;
   edits.push(o.geometry);
   if(cut)o.geometry=cut;else group.remove(o);
 }
 scene.add(group);
 const sun=new T.Vector3(),local=new T.PerspectiveCamera(71,1,.042,9400);
 const light=streetLight(group,'copley',quality,atmosphere,district.floor);
 const people=streetPeople({district,group,quality,reduced:false,actorFactory:createPedestrian});
 return {group,shafts,update(camera,e,state){
  const {time=0,calendar,weather='clear',night=0,solar}=e;
  const dt=Math.min(.1,Math.max(0,time-(this.last??time)));this.last=time;
  // The permanent street remains in sight from the shafts; dynamic updates
  // aren't needed until the street becomes visible through a stair opening.
  if(!state||state.y<-4.75)return;
  local.position.copy(camera.position).sub(group.position);
  local.quaternion.copy(camera.quaternion);local.fov=camera.fov;local.aspect=camera.aspect;local.updateProjectionMatrix();
  sun.set(solar?.x??.36,solar?.y??.72,solar?.z??.58);
  const env={time,dt,ordinal:calendar?.ordinal,weather,night,day:1-night,rain:Number(weather==='rain'),camera:local,sun,solar,
    reduced:!!e.reduced,directLight:light.directLight};
  light.update(env);people.update(env);
  env.obstacles=[local.position,...people.obstacles];
  kit.update(env);source.update(env);
 },sound(camera,pan,night,s,outside){
   return {id:'copley',point:[camera.position.x-origin.x,camera.position.z-origin.z],
    pan,night,outside,stairs:s.mode==='stairs',surface:s.mode==='street'?'stone':undefined,
    listeners:people.nearby,pedestrians:people.pedestrians,traffic:source.traffic(),moving:Math.min(1,s.speed/1.6)};
 },dispose(){
   people.dispose();light.dispose();source.dispose();disposeDistrict(group);
   for(const g of edits)g.dispose();
 }};
}
