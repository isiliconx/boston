import {Vector3} from 'three';

const listenerRight=new Vector3(),source=new Vector3();
const subjects=new WeakMap(),cars=new WeakMap();
let subjectId=0,carId=0;
function token(map,node,counter){
 let n=map.get(node);
 if(n===undefined){n=counter();map.set(node,n)}
 return n;
}
// No synthetic count inferred from the time of day. Only actors placed
// in this hall or this particular car contribute to the diffuse bed.
export function murmurField(people,camera,car=null){
 if(!people?.length)return;
 listenerRight.set(1,0,0).applyQuaternion(camera.quaternion);
 let count=0,pan=0;const candidates=car?[]:null;
 for(const p of people){
  const node=p.actor?.root??p.root;
  if(!node?.visible||p.claimed||car&&p.car!==car)continue;
  const head=p.actor?.bones?.head;
  if(head?.isObject3D)head.getWorldPosition(source);
  else{
   node.getWorldPosition(source);
   source.y+=p.pose==='sit'?1.10:1.49;
  }
  source.sub(camera.position);
  const d=source.length();
  if(!Number.isFinite(d)||d>=14)continue;
  const w=(1-d/14)**2/(1+(d/5.8)**2);
  count+=w;
  const bearing=source.dot(listenerRight)/Math.max(.95,d);
  pan+=w*bearing;
  if(candidates&&d<10.1&&p.activity!=='book'&&!p.reader&&!p.circulation&&p.actor?.ready!==false){
   candidates.push({id:token(subjects,node,()=>++subjectId),distance:d,pan:bearing,x:source.x,y:source.y,z:source.z,
    handset:p.pose==='phone',seated:p.pose==='sit'});
  }
 }
 if(count<.001)return;
 const talk=candidates?.length?{
  car:token(cars,car,()=>++carId),candidates:candidates.sort((a,b)=>a.distance-b.distance).slice(0,8)
 }:undefined;
 return {level:1-Math.exp(-count*(car?.82:1.06)),pan:Math.max(-1,Math.min(1,pan/count)),...(talk?{talk}:{})};
}
