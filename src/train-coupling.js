import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const up=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3(),span=new T.Vector3();
let geometry;
export const couplingY=p=>p.articulated?.437:p.threshold-.427;
export const couplingZ=p=>p.length*.5-(p.heritage?.12:.19)+.045;

function drawbar(){
  if(geometry)return geometry;
  const parts=[
    new T.CylinderGeometry(.068,.068,1,10),
    new T.CylinderGeometry(.11,.11,.258,10),
    new T.CylinderGeometry(.103,.103,.118,10).translate(0,.351,0),
    new T.CylinderGeometry(.103,.103,.118,10).translate(0,-.351,0),
  ];
  geometry=mergeGeometries(parts);
  for(const p of parts)p.dispose();
  return geometry;
}

export function mountDrawbars(cars){
  const linked=[];
  for(let i=1;i<cars.length;i++){
    const lead=cars[i-1],next=cars[i];
    const bar=new T.Mesh(drawbar(),lead.materials.primer);bar.name='inter-car drawbar';
    bar.position.set(0,couplingY(lead.profile),couplingZ(lead.profile));bar.scale.y=.016;
    lead.group.add(bar);linked.push({lead,next,bar});
  }
  lineUpDrawbars(linked);
  return linked;
}

export function lineUpDrawbars(linked){
  for(const {lead,next,bar} of linked){
    const nodeA=lead.sections[1]??lead.group,nodeB=next.sections[0]??next.group;
    bar.visible=lead.group.visible&&next.group.visible&&lead.group.position.distanceToSquared(next.group.position)>.001;
    if(!bar.visible)continue;
    nodeA.localToWorld(a.set(0,couplingY(lead.profile),couplingZ(lead.profile)));
    nodeB.localToWorld(b.set(0,couplingY(next.profile),-couplingZ(next.profile)));
    lead.group.worldToLocal(a);lead.group.worldToLocal(b);
    span.copy(b).sub(a);
    const gap=span.length();
    bar.position.copy(a).lerp(b,.5);
    bar.scale.y=Math.max(.016,gap);
    if(gap>.001)bar.quaternion.setFromUnitVectors(up,span.divideScalar(gap));
  }
}
