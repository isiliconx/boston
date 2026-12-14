import * as T from 'three';
import {createPedestrian,hashPeople} from './people-rig.js';
import {bodyHalf,cabOffset} from './trainBody.js';
import {insideFloor} from './trainSpec.js';
import {frontOffset} from './trainFace.js';

const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const idle=()=>{};
const clamp=(a,lo,hi)=>Math.max(lo,Math.min(hi,a));

// Reuse the normal GPUPalette-aware passenger rig/pack, with anonymous
// navy work clothes and no badges, bag, phone, cap or identifying marks.
function workwear(rig,owned){
 for(const m of owned.values())m.dispose();
 owned.clear();
 const color=m=>{
  if(!m||!/original top|original bottom|tailored business fabric/i.test(m.name))return m;
  if(owned.has(m))return owned.get(m);
  const v=m.clone();
  v.onBeforeCompile=m.onBeforeCompile;v.customProgramCacheKey=m.customProgramCacheKey;
  v.color.setHex(/original bottom/.test(m.name)?0x303238:0x45566a);
  v.roughness=Math.max(.73,v.roughness);
  owned.set(m,v);return v;
 };
 rig.traverse(o=>{
  if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(color):color(o.material);
  if(/phone|held accessory/i.test(o.name))o.visible=false;
 });
}

// Fit to the real geometry (the same cushion and desk coordinates as the
// operating cabin). The pose follows the articulated front section.
function cabinLayout(car,x){
 const p=car.profile,A=bodyHalf(p),P=cabOffset(p),F=insideFloor(p,A-.736);
 const pcc=p.heritage,tram=p.articulated,blue=p.id==='blue';
 const W=pcc?.86:tram?1.014:blue?1.045:p.id==='orange'?1.09:1.187;
 const d=pcc?.522:tram?.392:blue?.495:.508;
 const z=-A+P-.29;
 return {p,x,z,A,P,F,tram,pcc,scale:pcc?.94:tram?.92:.99,
  hip:point(x,F+.621,z-.014),pedalZ:-A+.943,
  deskX:x+W*.386,deskZ:-A+d+W*.169+.059+.013,
  deskY:F+(pcc?.754:tram?.765:.797)+.006+.013+.012+.153,
  dashBack:-A+d+.144};
}

function jointAim(){
 const a=point(),b=point(),c=point(),world=new T.Quaternion(),parent=new T.Quaternion(),delta=new T.Quaternion();
 return (joint,child,target)=>{
  joint.getWorldPosition(a);child.getWorldPosition(b);
  b.sub(a).normalize();c.copy(target).sub(a).normalize();
  if(b.lengthSq()<.1||c.lengthSq()<.1)return;
  joint.getWorldQuaternion(world).premultiply(delta.setFromUnitVectors(b,c));
  joint.parent.getWorldQuaternion(parent).invert();
  joint.quaternion.copy(parent.multiply(world));joint.updateWorldMatrix(false,true);
 };
}
function limbSolver(rig,a,b,c){
 const upper=rig.getObjectByName(a),hinge=rig.getObjectByName(b),end=rig.getObjectByName(c);
 if(!upper||!hinge||!end)return null;
 const u=point(),h=point(),e=point(),aim=point(),normal=point(),joint=point(),limit=point();
 const orient=jointAim();
 return (target,bend,{reachLimit=Infinity}={})=>{
  upper.getWorldPosition(u);hinge.getWorldPosition(h);end.getWorldPosition(e);
  const U=u.distanceTo(h),V=h.distanceTo(e),D=aim.copy(target).sub(u).length();
  if(!Number.isFinite(D)||D<.04||D>U+V+reachLimit)return false;
  aim.multiplyScalar(1/D);
  const dist=clamp(D,Math.abs(U-V)+.008,U+V-.006);
  const L=(U*U-V*V+dist*dist)/(2*dist),H=Math.sqrt(Math.max(0,U*U-L*L));
  normal.copy(bend).addScaledVector(aim,-bend.dot(aim)).normalize();
  joint.copy(u).addScaledVector(aim,L).addScaledVector(normal,H);
  limit.copy(u).addScaledVector(aim,dist);
  orient(upper,hinge,joint);orient(hinge,end,limit);
  return true;
 };
}

export function createOperator(train,quality='medium',reverse=false){
 const car=reverse?train?.cars?.at(-1):train?.cars?.[0];
 if(!car||quality==='low'||typeof document==='undefined')return {update:idle,dispose:idle};
 const cab=cabinLayout(car,train.cab.x),parent=reverse?new T.Group():car.sections[0]??car.group;
 if(reverse){
  parent.rotation.y=Math.PI;
  (car.sections[1]??car.group).add(parent);
 }
 const appearance=hashPeople(car.serial+'operator')%3===1?5:1;
 const actor=createPedestrian({style:appearance,lod:'near',shadow:false,bag:false,wear:false,initialPose:'sit'});
 const root=actor.root, owned=new Map();
 root.name='Simulated lead-cab operator';
 root.position.set(cab.x,cab.F,cab.z);root.rotation.y=Math.PI;
 // Heavy-rail drivers sit at upright eye level behind the deeper desk.
 // Keep the same seat anchor while fitting taller body proportions.
 root.scale.set(cab.scale,cab.scale+(cab.pcc?0:cab.tram?.048:.152),cab.scale);
 root.visible=false;parent.add(root);
 let dead=false,rig=null,arm=null,legs=[],last=null,key=-Infinity,valid=false,offset=0;
 const temp=point(),eyeLocal=point(),seatPoint=point(),grip=point(),bend=point(),foot=point();
 const q=new T.Quaternion();
 function update({view='exterior',time=0,night=0,reduced=false,eye,speed=0,door=0,lever=0}={}){
  if(dead)return;
  root.visible=false;
  if(view==='cab'||!actor.ready)return;
  if(eye?.isVector3){
   eyeLocal.copy(eye);parent.worldToLocal(eyeLocal);
   if(eyeLocal.distanceToSquared(cab.hip)>150*150 || (Math.hypot(eyeLocal.x-cab.x,eyeLocal.z-cab.z)<.52&&
       eyeLocal.y>cab.F+.5&&eyeLocal.y<cab.F+1.95))return;
   if(view==='passenger'&&eyeLocal.z>cab.z+.10)return;
  }
  const step=reduced?1e6:eye?.isVector3&&eyeLocal.distanceToSquared(cab.hip)>25*25?.13:.061;
  const next=Math.floor(time/step);
  if(rig===actor.rig&&key===next){root.visible=valid;return;}
  key=next;
  const initial=rig!==actor.rig,dt=last==null?0:clamp(time-last,0,.13);
  last=time;
  const phase=hashPeople(car.serial)%199*.031;
  const check=Number(door)>.63,at=phase+time;
  actor.animate(dt,{pose:'sit',cabin:true,lap:true,reduced,
   lookYaw:reduced?.01:(check?-.19:.012)+.078*Math.sin(at*.73)+.023*Math.sin(at*1.91),
   lookDown:reduced?.035:.019+.043*Math.max(0,Math.sin(at*.44))*Math.max(.18,1-clamp(Math.abs(speed)/12,0,1))
   +.021*Math.abs(Number(lever)||0),sway:reduced?0:.009*Math.sin(at*.86)});
  if(initial){
   rig=actor.rig;workwear(rig,owned);
   arm=limbSolver(rig,'upperarm_r','lowerarm_r','hand_r');
   legs=['l','r'].map(side=>limbSolver(rig,'thigh_'+side,'calf_'+side,'foot_'+side));
  }
  const {head,pelvis}=actor.bones;
  if(!head||!pelvis){valid=false;return;}
  parent.worldToLocal(pelvis.getWorldPosition(seatPoint));
  root.position.add(temp.copy(cab.hip).sub(seatPoint));
  root.updateWorldMatrix(false,true);
  parent.getWorldQuaternion(q);
  for(let i=0;i<2;i++){
   const ankle=rig.getObjectByName(i?'foot_r':'foot_l');
   if(!ankle||!legs[i])continue;
   const S=i?1:-1,zC=cab.pcc?cab.pedalZ:Math.max(cab.dashBack+.089,cab.z-.404);
   const offset=.10+(cab.pcc?.047:0);
   foot.set(cab.x+S*offset,cab.F+(cab.pcc?.198:.097),Math.min(cab.z-.13,zC+i*.020));
   // Limit the offset to a plausible pedal reach. A tucked-in foot is less
   // conspicuous than a heel sliding through the front frame of the desk.
   if(cab.pcc)foot.z-=clamp((Number(lever)||0)*S,0,1)*.020;
   bend.set(S*.17,.71,-.98).applyQuaternion(q);
   legs[i](parent.localToWorld(foot),bend);
  }
  if(arm&&!cab.pcc){
   const l=clamp(Number(lever)||0,-1,1);
   grip.set(cab.deskX-.032,cab.deskY-.018,cab.deskZ+.089+l*.047);
   bend.set(.67,-.81,.30).applyQuaternion(q);
   // Do not visibly stretch to pretend a hand is on an out-of-reach lever.
   arm(parent.localToWorld(grip),bend,{reachLimit:.025});
  }
  parent.worldToLocal(head.getWorldPosition(temp));
  const crown=temp.y+.142*root.scale.y+(reduced?.016:.024);
  // Refuse cabs in which a head would intersect the shell, tuck behind
  // its driver's opaque fascia, or protrude through the simulated glass.
  const shield=-cab.A+frontOffset(cab.p,temp.x,temp.y);
  valid=crown<cab.p.shoulder-.10&&temp.y>cab.p.windowBottom+.035&&
   temp.z>shield+.145&&Math.abs(temp.x)<cab.p.width*.5-.19;
  root.visible=valid;
  if(Number.isFinite(night)&&owned.size){
   const lift=clamp(night,0,1)*.035;
   if(Math.abs(lift-offset)>.006){
    offset=lift;for(const m of owned.values()){m.emissive.copy(m.color);m.emissiveIntensity=lift;}
   }
  }
 }
 function dispose(){
  if(dead)return;dead=true;actor.dispose();
  if(reverse)parent.removeFromParent();
  for(const m of owned.values())m.dispose();
  owned.clear();
 }
 return {update,dispose};
}
