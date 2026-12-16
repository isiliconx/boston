import {KENMORE_WEST_EXTENT} from './kenmore-west-plan.js';
import {streetPeople} from './landmark-people.js';
import {createPedestrian} from './people-rig.js';
import * as T from 'three';
import {makeKenmoreSurface} from './kenmore-street.js';
import {makeKenmoreCanopy} from './kenmore-canopy.js';
import {makeKenmoreBeaconStreet} from './kenmore-beacon-street.js';
import {BEACON_APRON} from './kenmore-beacon-plan.js';
import {makeKenmoreFrontages} from './kenmore-frontages.js';
import {cutStationGeometry} from './station-voids.js';
import {makeKenmoreRoadTraffic} from './kenmore-road-traffic.js';
import {makeKenmoreWestFronts} from './kenmore-west-fronts.js';

export const KENMORE_CITY_RECT=Object.freeze({low:[KENMORE_WEST_EXTENT.minX,-16,-76.0],high:[78.2,7.2,37.75]});
export function kenmoreShafts(plan){
 const holes=[...plan.cells.values()].filter(c=>c.door&&c.openTop).map(c=>({
  a:c.a,u:c.u,v:c.v,lw:-c.width*.5-(c.door==='beacon'?.032:.10),hw:c.width*.5+(c.door==='beacon'?.032:.10),
  lo:Math.max(.025,c.length*(plan.outdoorY(...c.b)-2.65-c.h0)/Math.max(.02,c.h1-c.h0)),hi:c.length+(c.door==='beacon'?.012:.10)}));
 for(const l of plan.lifts){
  if(!l.levels.some(p=>p.area==='street'))continue;
  holes.push({a:l.at,u:1,v:0,lw:-l.width*.51,hw:l.width*.51,lo:-l.width*.51,hi:l.width*.51});
 }
 return holes;
}
function clipCurb(mesh,holes){
 for(const {a,u,v,lw,hw,lo,hi} of holes){
  const g=mesh.geometry,p=g.attributes.position,coords=[];
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)-a[0],z=p.getZ(i)-a[1];coords.push(x*u+z*v,p.getY(i),z*u-x*v);
  }
  const cut=cutStationGeometry(g,coords,[{low:[lo,-.35,lw],high:[hi,2.75,hw]}]);
  if(!cut){mesh.removeFromParent();g.dispose();break;}
  if(cut!==g){g.dispose();mesh.geometry=cut;}
 }
}
export function makeKenmoreNeighborhood(plan,{quality='medium',local=false,pedestrians=!local}={}){
 const root=new T.Group();root.name='Kenmore Square · above the station box';
 if(!local)root.position.set(plan.origin.x,0,plan.origin.z);
 const curb=makeKenmoreSurface({quality,grade:plan.outdoorY});root.add(curb.root);
 const holes=kenmoreShafts(plan);
 for(const mesh of [...curb.root.children]){
  if(!mesh.isMesh||mesh.isInstancedMesh||!mesh.geometry?.attributes?.position)continue;
  const g=mesh.geometry;g.computeBoundingBox();if(g.boundingBox.max.y<-.35||g.boundingBox.min.y>2.75)continue;
  clipCurb(mesh,holes);
 }
 const canopy=makeKenmoreCanopy({quality});canopy.root.position.y=1.76;root.add(canopy.root);
 const facade=makeKenmoreFrontages({quality,groundY:1.245,southFace:29.42,facadeAngle:0,mouthGroundY:plan.exterior.commonwealth.y,mouthOpen:true,stairAt:plan.exterior.commonwealth.point,streetLift:plan.exterior['south-lift'].point,includeNorth:false,includeSouthLift:true});root.add(facade.root);
 const beacon=makeKenmoreBeaconStreet({quality,grade:1.036,drawCurb:false});root.add(beacon.root);
 const western=makeKenmoreWestFronts({quality,grade:plan.outdoorY});root.add(western.root);
 const district={id:'kenmore',floor:plan.outdoorY,stops:[],route:[[-47,23.94],[-15,23.87],[12.3,24.27],[36.6,25.34]],
  paths:[{points:BEACON_APRON.filter(([x])=>x>-125&&x<36).map(([x,z])=>[x,z-1.11]),width:.40},
   {points:[[-28,-3.2],[-13.6,-2.8],[2,-2.9]],width:1.3},
   {points:[[29,-39.2],[30,-25.0],[36.3,-22.1]],width:1.4},
   {points:[[-115.9,-16.3],[-99,-16.3],[-83,-18.05],[-69,-21.04]],width:.55},
   {points:[[-118.32,6.16],[-105.6,6.93],[-91.6,6.87],[-81.3,5.52]],width:.45}]};
 const actors=pedestrians?streetPeople({district,group:root,quality,actorFactory:createPedestrian}):null;
 const look=new T.PerspectiveCamera(),cars=makeKenmoreRoadTraffic(root,quality);
 return {root,holes,actors,cars,update(e){
  curb.update(e);canopy.update?.(e);facade.update?.(e);beacon.update?.(e);western.update(e);
  const camera=e.camera;
  const localEye=camera?look:undefined;
  if(camera){look.copy(camera,false);look.position.copy(camera.position).sub(root.position);look.updateMatrixWorld(true);}
  actors?.update({...e,camera:localEye});
  cars.update({...e,camera:localEye,obstacles:actors?.obstacles,observer:e.outside?look.position:undefined});
 },dispose(){
  actors?.dispose();cars.dispose();
  curb.dispose();canopy.dispose();facade.dispose();beacon.dispose();western.dispose();root.removeFromParent();
 }};
}
