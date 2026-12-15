import {Group,Quaternion} from 'three';
import {sectionAt} from './geometry.js';
import {platformBasis} from './continuous-view.js';

// Opt in only where all reconstructed rooms on the two platform sides
// have a verified non-overlapping footprint. This does not change where
// fares are collected or invent an unpaid connection between platforms.
const verifiedStops=new Set(['70069','70070']);
export function wantsPhysicalRoom(frame,q){
 return verifiedStops.has(q?.stopId)&&sectionAt(frame.path,q.d).type==='tunnel'&&
  q.key===q.leadKey&&q.lanes?.length===1&&q.face===0&&q.label?.line==='exit'&&q.run.n===0;
}

export function roomBounds(frame,q,profile){
 const out=platformBasis(frame,q);
 const x=[-profile.room-.46,profile.room+.46];
 const y=[-.18,profile.roomHeight+.55];
 const z=[-profile.rear-1.42,0];
 const points=x.flatMap(a=>y.flatMap(b=>z.map(c=>[a,b,c])));
 const e=out.elements;
 const rotated=points.map(([a,b,c])=>[e[0]*a+e[4]*b+e[8]*c+e[12],
   e[1]*a+e[5]*b+e[9]*c+e[13],e[2]*a+e[6]*b+e[10]*c+e[14]]);
 return [0,1,2].map(k=>[Math.min(...rotated.map(p=>p[k])),Math.max(...rotated.map(p=>p[k]))]);
}

export function installPhysicalRoom(scene,frame,state){
 const hall=state.hall,q=state.connection.start;
 if(!wantsPhysicalRoom(frame,q)||hall.streetProfile||hall.profile.ramps||hall.profile.shaft||state.target)
  throw Error('This visit has no surveyed mount contract: '+q.key);
 const out=platformBasis(frame,q),into=out.clone().invert();
 const root=new Group();
 root.name='Native station section · '+q.key;
 root.matrix.copy(out);root.matrixAutoUpdate=false;
 root.userData.physicalStationRoom=q.key;
 // A shared scene supplies hemisphere, directional light, environment and
 // fog. Preserve only the authored local point lights. Avoid duplicate sky.
 for(const child of [...hall.scene.children])if(!child.isLight||child.isPointLight)root.add(child);
 scene.add(root);root.updateMatrixWorld(true);
 return {root,state,template:{...state},out,into,rotation:new Quaternion().setFromRotationMatrix(out),frame,
   dispose(){
    root.removeFromParent();
    // fareKit tears down instance buffers by traversing the owning scene.
    for(const child of [...root.children])hall.scene.add(child);
    hall.dispose();
   }};
}
