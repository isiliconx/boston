import {Vector3} from 'three';

const listenerRight=new Vector3(),source=new Vector3();
// No synthetic count inferred from the time of day. Only actors placed
// in this hall or this particular car contribute to the diffuse bed.
export function murmurField(people,camera,car=null){
 if(!people?.length)return;
 listenerRight.set(1,0,0).applyQuaternion(camera.quaternion);
 let count=0,pan=0;
 for(const p of people){
  const node=p.actor?.root??p.root;
  if(!node?.visible||p.claimed||car&&p.car!==car)continue;
  node.getWorldPosition(source);
  source.y+=p.pose==='sit'?1.10:1.49;
  source.sub(camera.position);
  const d=source.length();
  if(!Number.isFinite(d)||d>=14)continue;
  const w=(1-d/14)**2/(1+(d/5.8)**2);
  count+=w;
  pan+=w*source.dot(listenerRight)/Math.max(.95,d);
 }
 if(count<.001)return;
 return {level:1-Math.exp(-count*(car?.82:1.06)),pan:Math.max(-1,Math.min(1,pan/count))};
}
