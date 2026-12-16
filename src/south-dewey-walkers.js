import {Vector3} from 'three';
import {createPedestrian,pedestrianStyles} from './people-rig.js';
import {southDeweyGrade,southDeweySurface} from './south-dewey-walk.js';
import {SOUTH_DEWEY_PEDESTRIANS,southDeweyPedestrianAt} from './south-dewey-walker-paths.js';

const chosen=[
 {style:1,lod:'far',bag:'daypack',phase:.913},
 {style:8,lod:'far',bag:'tote',phase:3.421},
 {style:9,lod:'far',bag:false,phase:1.316},
 {style:3,lod:'far',bag:false,phase:2.659},
 {style:7,lod:'far',bag:false,phase:.356},
];
export const southDeweyWalkerModels=Object.freeze([...new Set(chosen.map(a=>pedestrianStyles[a.style].id))]
 .map(id=>Object.freeze({id,lod:'far'})));
const B=(v,a,b)=>Math.min(b,Math.max(a,v));
export function makeSouthDeweyWalkers(parent,quality='medium'){
 const toLocal=new Vector3(),out=new Vector3(),eye=new Vector3();
 const locate=(p,h)=>{
  parent.worldToLocal(toLocal.copy(p));out.set(toLocal.x,southDeweyGrade(toLocal.x,toLocal.z)+h,toLocal.z);
  return parent.localToWorld(out);
 };
 const ground=p=>locate(p,.006),contact=p=>locate(p,.008);
 let frozen=false,ref=0,offset=0,clock=0;
 const defs=chosen.slice(0,quality==='low'?Math.min(4,SOUTH_DEWEY_PEDESTRIANS.length):SOUTH_DEWEY_PEDESTRIANS.length);
 const people=defs.map((s,i)=>{
  const a=createPedestrian({...s,initialPose:'walk',shadow:true});
  a.root.name='Dewey Square · procedural pedestrian '+(i+1);a.root.visible=false;parent.add(a.root);
  return {a,s,i,last:null,q:null};
 });
 function update({time=0,camera=null,reduced=false,outside=1,night=0}={}){
  // Reduced motion freezes the existing position, not a reset to a new
  // pose across the square. Resume from the same travel clock.
  if(reduced&&!frozen)offset=clock;
  else if(!reduced&&frozen)ref=time-offset;
  frozen=!!reduced;
  clock=frozen?offset:Math.max(0,time-ref);
  const v=camera?.isVector3?camera:camera?.getWorldPosition?.(eye);
  for(const r of people){
   const q=southDeweyPedestrianAt(r.i,clock);r.q=q;
   const {x,z,yaw,speed}=q,y=southDeweyGrade(x,z);
   const {a,s}=r;
   a.root.position.set(x,y+.007,z);a.root.rotation.y=yaw;
   const visible=a.ready&&outside>.02;
   a.root.visible=visible;
   const d=r.last===null||frozen?0:B(clock-r.last,0,.12);r.last=frozen?null:clock;
   if(!visible)continue;
   a.animate(d,{pose:frozen||speed<.072?'idle':'walk',speed:frozen?0:speed,reduced:frozen,quality:'far',
    lighting:night>.55?'platform-night':'outdoor',ground,contactGround:contact,contactSun:night?.25:.61,
    lookYaw:Math.sin(clock*.630+s.phase)*.071+Math.sin(clock*.213+r.i)*.106,
    lookDown:.041+Math.sin(clock*.434+s.phase)*.035});
   if(v)a.fadeNear(v);
  }
 }
 function at(){
  return people.map(({q,i,a})=>q?{
   id:i,at:[q.x,southDeweyGrade(q.x,q.z),q.z],nightVisible:a.root.visible,ready:a.ready,terrain:southDeweySurface(q.x,q.z),
   speed:q.speed,lassitude:quality,heading:q.yaw
  }:null).filter(Boolean);
 }
 function dispose(){for(const r of people)r.a.dispose();}
 return {update,at,dispose};
}
