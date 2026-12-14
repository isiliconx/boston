import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Q=()=>new T.Quaternion();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const e=(t)=>t*t*(3-2*t);
const UP=V(0,1,0);

// The supplied skins use independent ankle targets and skin the pelvis,
// thigh, calf, and foot. Drive ankle contacts in world space, then solve the
// two-bone support chains at real metre lengths. This avoids translating an
// in-place canned gait and sliding both soles down the platform.
export function attachGait(visual,rig,height,stance){
 rig.updateWorldMatrix(true,true);
 const pelvis=rig.getObjectByName('pelvis');
 if(!pelvis)return ()=>{};
 const limbs=['l','r'].map((suffix,i)=>{
  const thigh=rig.getObjectByName('thigh_'+suffix), calf=rig.getObjectByName('calf_'+suffix), foot=rig.getObjectByName('foot_'+suffix);
  if(!(thigh&&calf&&foot))return null;
  const a=thigh.getWorldPosition(V()), b=calf.getWorldPosition(V()), c=foot.getWorldPosition(V());
  const restVisual=visual.getWorldQuaternion(Q()).invert();
  return {thigh,calf,foot,A:a.distanceTo(b),B:b.distanceTo(c),index:i,side:i===0?1:-1,
   restY:visual.worldToLocal(c).y,offsetX:.096+(height-1.62)*.047,
   footRest:restVisual.multiply(foot.getWorldQuaternion(Q())),
   from:V(),footPlant:V(),next:V(),worldTarget:V(),lastSwing:false};
 });
 if(limbs.some(x=>!x))return ()=>{};
 const standing=visual.worldToLocal(pelvis.getWorldPosition(V()));
 const H=standing.y;
 const pelvisRest=visual.getWorldQuaternion(Q()).invert().multiply(pelvis.getWorldQuaternion(Q()));
 const spine=['spine_01','spine_02','spine_03'].map(name=>rig.getObjectByName(name)).filter(Boolean);
 const spineRest=spine.map(o=>o.quaternion.clone());
 let active=false, activeIdle=false, cycle=.31, pausing=0;
 const root=V(),forward=V(),right=V(), wanted=V(), delta=V(), h=V(), footTarget=V(), vec=V(), bd=V(), bend=V(), knee=V(), qV=Q(), local=Q(), qP=Q(), qTarget=Q(), qBind=Q();
 function orient(bone,at){
  const toward=vec.copy(at).sub(bone.getWorldPosition(h)).normalize();
  bone.getWorldQuaternion(local);
  bd.copy(UP).applyQuaternion(local);
  local.premultiply(qTarget.setFromUnitVectors(bd,toward));
  bone.parent.getWorldQuaternion(qP).invert();bone.quaternion.copy(qP.multiply(local));
  bone.updateWorldMatrix(false,true);
 }
 function plant(limb,slide,dest,ground,spread=0){
  const sideways=limb.side*(limb.offsetX+spread);
  dest.copy(root).addScaledVector(forward,slide).addScaledVector(right,sideways);
  if(ground){
   const on=ground(dest,slide,sideways,limb.index);
   if(on?.isVector3)dest.copy(on);
  }
 }
 function settle(limb,worldFoot,tip){
  const f=limb.foot;
  footTarget.copy(worldFoot).addScaledVector(UP,limb.restY);
  limb.thigh.getWorldPosition(h);
  delta.copy(footTarget).sub(h);
  const D=clamp(delta.length(),.075,limb.A+limb.B-.0035);
  delta.normalize();
  // Knees bend forward and slightly out. Avoid the source rig's outstretched
  // neutral A-pose steering the knees into the neighbouring rider.
  bend.copy(forward).addScaledVector(right,limb.side*.17);
  bend.addScaledVector(delta,-bend.dot(delta)).normalize();
  const U=(limb.A*limb.A-limb.B*limb.B+D*D)/(2*D);
  const Y=Math.sqrt(Math.max(0,limb.A*limb.A-U*U));
  knee.copy(h).addScaledVector(delta,U).addScaledVector(bend,Y);
  orient(limb.thigh,knee);orient(limb.calf,footTarget);
  f.position.copy(f.parent.worldToLocal(footTarget.clone()));
  qBind.copy(qV).multiply(qTarget.setFromAxisAngle(UP,limb.side*.074));
  qBind.multiply(qTarget.setFromAxisAngle(bd.set(1,0,0),tip));
  qBind.multiply(limb.footRest);
  f.quaternion.copy(f.parent.getWorldQuaternion(qP).invert().multiply(qBind));
  f.updateWorldMatrix(false,true);
 }
 return function update(dt,{walk=false,idle=false,speed=0,ground,phase=0,reduced=false,absoluteFeet,shortStep=false,weight=0,heel=0}={}){
  if(!walk&&!idle){active=false;activeIdle=false;return;}
  visual.updateWorldMatrix(true,true);
  visual.getWorldPosition(root);visual.getWorldQuaternion(qV);
  forward.set(0,0,1).applyQuaternion(qV);forward.y=0;forward.normalize();
  right.set(forward.z,0,-forward.x);
  const a=Math.PI*2;
  const pace=clamp(speed,.18,1.83), stride=clamp((shortStep?.279:.34)+pace*.124,.31,.57);
  // A short pause can still be a complete reversal. Restart support from
  // the last standing pose, never from the swing target on the old heading.
  if(walk&&(!active||activeIdle)){
   active=true;activeIdle=false;cycle=.538;
   for(const l of limbs){
    if(l.hadIdle)l.footPlant.copy(l.worldTarget);
    else plant(l,l.index?.082:-.040,l.footPlant,ground);
    l.from.copy(l.footPlant);l.next.copy(l.footPlant);l.worldTarget.copy(l.footPlant);l.lastSwing=false;
   }
  }
  if(walk&&!reduced){
   cycle+=dt*pace/(stride*2)*(cycle<1.52?1.31:1);
   pausing=0;
  }else if(idle){
   if(!activeIdle){activeIdle=true;pausing=0;}
   pausing=Math.min(1,pausing+dt*4.6);
  }
  const swingGain=clamp(pace/1.15,.30,1.34);
  for(const l of limbs){
   const k=(cycle+l.index*.5)%1, swing=k>=.544;
   if(walk){
    if(absoluteFeet?.[l.index])l.worldTarget.copy(absoluteFeet[l.index]);
    else if(swing){
     if(!l.lastSwing){l.from.copy(l.footPlant);plant(l,stride*(cycle<1.52?1.08:1.43),l.next,ground);}
     const t=clamp((k-.544)/(.456),0,1);
     l.worldTarget.copy(l.from).lerp(l.next,e(t));
     l.worldTarget.y+=Math.pow(Math.sin(Math.PI*t),1.25)*(shortStep?.073:.085+.018*swingGain)*swingGain;
    }else{
     if(l.lastSwing)l.footPlant.copy(l.next);
     l.worldTarget.copy(l.footPlant);
    }
    l.lastSwing=swing;
   }else{
    const lead=stance?l.side===stance.hand:l.index===1;
    plant(l,lead?(stance?.lead??.067):(stance?.trailing??-.042),wanted,ground,stance?.spread??0);
    if(active&&pausing<1){
     l.worldTarget.lerp(wanted,e(pausing));
     l.worldTarget.y+=.023*Math.sin(Math.PI*pausing);
    }else l.worldTarget.copy(wanted);
   }
  }

  // Twice-per-cycle body rise and restrained lateral weight shift. The source's
  // exaggerated root oscillation is replaced, while the skinned upper-body
  // rotations, fabric, grip and individual hand animation are retained.
  const onTreads=Boolean(absoluteFeet);
  const hold=stance?(stance.hand*stance.shift):0;
  const sway=walk?(onTreads?.023:.015)*Math.sin(cycle*a):hold+(reduced?0:.009*Math.sin(phase*.694)+weight);
  // Keep a naturally extended support leg on flat decks. The older
  // 6–7% drop was intended for stair contact, but made slow walkers squat
  // even with both feet on the same platform tile.
  let y=walk?(onTreads?H*.933-.022*Math.cos(cycle*a*2):H*.974-.007*Math.cos(cycle*a*2)):
   H*1.012-(reduced?0:.004*Math.cos(phase*.37)+heel);
  const z=walk?.023+.010*Math.sin(cycle*a*2):.009;
  for(const l of limbs){
   const localTarget=visual.worldToLocal(wanted.copy(l.worldTarget));
   const hipX=l.side*.090+sway;
   let across=Math.hypot(localTarget.z-z,localTarget.x-hipX);
   if(!onTreads){
    // A disappearing path or an abrupt evasive turn can strand a support
    // foot beyond a full leg's reach. Let that foot take a recovery step
    // rather than pulling the body half a metre into a crouch. Do not
    // adjust authored stair contacts or a normal reachable planted foot.
    const rise=Math.max(.1,H*.876-l.restY-.01);
    const reach=Math.sqrt(Math.max(.065,(l.A+l.B-.006)**2-rise*rise));
    if(across>reach){
     const k=reach/across;
     localTarget.x=hipX+(localTarget.x-hipX)*k;
     localTarget.z=z+(localTarget.z-z)*k;
     l.worldTarget.copy(localTarget);visual.localToWorld(l.worldTarget);
     if(!l.lastSwing)l.footPlant.copy(l.worldTarget);
     across=reach;
    }
   }
   const possible=Math.sqrt(Math.max(.13,(l.A+l.B-(onTreads?.012:.006))**2-across**2));
   y=Math.min(y,possible+localTarget.y+l.restY+.010);
  }
  wanted.set(sway,y,z);
  pelvis.position.copy(pelvis.parent.worldToLocal(visual.localToWorld(wanted)));
  // Keep the chest stacked over the hips rather than preserving the donor's
  // exaggerated in-place forward/rearward root excursion.
  qBind.copy(qV).multiply(qTarget.setFromAxisAngle(bd.set(1,0,0),walk?.062:.015+(stance?.lean??0)));
  qBind.multiply(qTarget.setFromAxisAngle(UP,walk?.044*Math.sin(cycle*a):(stance?.twist??0)*(stance?.hand??1)+(reduced?0:.018*Math.sin(phase*.54))));
  if(!walk&&stance)qBind.multiply(qTarget.setFromAxisAngle(bd.set(0,0,1),-stance.hand*stance.shift*.79));
  qBind.multiply(pelvisRest);
  pelvis.quaternion.copy(pelvis.parent.getWorldQuaternion(qP).invert().multiply(qBind));
  for(let i=0;i<spine.length;i++){
   const torso=spine[i];torso.quaternion.slerp(spineRest[i],walk?.52:.43);
   // Counter-rotation is small, but not locked to the pelvis when walking.
   if(walk&&!onTreads&&!reduced)torso.rotateOnWorldAxis(UP,-.011*Math.sin(cycle*a+.15));
  }
  pelvis.updateWorldMatrix(false,true);
  for(const l of limbs){
   const k=(cycle+l.index*.5)%1,swing=k>.544,tip=walk&&!absoluteFeet?(swing?.12*Math.sin((k-.544)/.456*Math.PI*2):.18*Math.max(0,(k-.36)/.184)):0;
   settle(l,l.worldTarget,tip);
   l.hadIdle=idle;
  }
  if(idle&&pausing>=1)active=false;
 };
}
