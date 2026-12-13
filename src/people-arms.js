import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion();
const UP=V(0,1,0);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// The crowd skins have real upper-arm, forearm, palm and finger joints.
// These two-bone reaches are evaluated after the base clip: one palm can
// stay on a fixed pole while the torso breathes or sways under acceleration.
export function attachCabinArms(rig,visual){
 const limbs=['l','r'].map((s,i)=>{
  const shoulder=rig.getObjectByName('upperarm_'+s),elbow=rig.getObjectByName('lowerarm_'+s),hand=rig.getObjectByName('hand_'+s);
  if(!shoulder||!elbow||!hand)return null;
  const A=shoulder.getWorldPosition(V()).distanceTo(elbow.getWorldPosition(V()));
  const B=elbow.getWorldPosition(V()).distanceTo(hand.getWorldPosition(V()));
  const fingers=['index','middle','ring','pinky','thumb'].map(id=>[1,2,3].map(j=>rig.getObjectByName(`${id}_0${j}_${s}`)).filter(Boolean));
  return {i,side:i===0?1:-1,shoulder,elbow,hand,A,B,fingers};
 }).filter(Boolean);
 const feet=['foot_l','foot_r'].map(n=>rig.getObjectByName(n));
 const footL=V(),footR=V();
 const root=V(),dir=V(),right=V(),base=V(),target=V(),north=V(),aim=V(),a0=V(),pole=V(),r=V(),out=V(),
  elbow=V(),spare=V(),handAim=V(),handBase=V(),qWorld=Q(),qLocal=Q(),qTurn=Q(),qTwist=Q();
 const x=V(1,0,0),y=V(0,1,0),z=V(0,0,1);
 function orient(b,o){
  const u=aim.copy(o).sub(b.getWorldPosition(a0)).normalize();
  b.getWorldQuaternion(qWorld);
  north.copy(y).applyQuaternion(qWorld);
  qWorld.premultiply(qTurn.setFromUnitVectors(north,u));
  b.parent.getWorldQuaternion(qLocal).invert();
  b.quaternion.copy(qLocal.multiply(qWorld));
  b.updateWorldMatrix(false,true);
 }
 function solve(l,w,bend){
  l.shoulder.getWorldPosition(base);
  const d=target.copy(w).sub(base).length();
  const D=clamp(d,.09,l.A+l.B-.0032);
  target.normalize();
  const U=(l.A*l.A-l.B*l.B+D*D)/(2*D);
  const H=Math.sqrt(Math.max(0,l.A*l.A-U*U));
  const offset=spare.copy(bend).addScaledVector(target,-bend.dot(target)).normalize();
  elbow.copy(base).addScaledVector(target,U).addScaledVector(offset,H);
  orient(l.shoulder,elbow);orient(l.elbow,w);
 }
 function curl(l,level){
  for(const [j,chain]of l.fingers.entries())for(const [k,b]of chain.entries()){
   // The thumb closes from the opposing side; the last knuckle rolls into
   // the palm. Keep it in the existing anatomically-authored hand limits.
   const strength=j===4?.18+k*.17:.22+k*.22;
   b.quaternion.multiply(qTwist.setFromAxisAngle(x,(j===4?-l.side:l.side)*strength*level));
  }
 }
 return function pose({grip,lap=false,seated=false,phase=0,reduced=false,relaxed=false,walking=false}={}){
  if(!limbs.length||!grip&&!lap&&!relaxed)return null;
  visual.getWorldPosition(root);visual.getWorldQuaternion(qWorld);
  dir.copy(z).applyQuaternion(qWorld);right.copy(x).applyQuaternion(qWorld);
  let contact=null;
  if(grip?.isVector3){
   pole.copy(grip);
   out.copy(root).sub(pole);out.y=0;out.normalize();
   const candidates=limbs.map(l=>{
    const shoulder=l.shoulder.getWorldPosition(V());
    const wrist=pole.clone().addScaledVector(out,.072).addScaledVector(UP,-.016);
    const d=shoulder.distanceTo(wrist);
    const outside=Math.sign(out.dot(right));
    return {l,wrist,d,score:d/(l.A+l.B)+(l.side===outside?.07:0)};
   }).sort((a,b)=>a.score-b.score);
   const C=candidates.find(p=>p.d<p.l.A+p.l.B-.004);
   if(C){
    const l=C.l;
    r.copy(right).multiplyScalar(l.side*.39).addScaledVector(UP,-.76).addScaledVector(dir,-.13).normalize();
    solve(l,C.wrist,r);
    handAim.copy(pole).addScaledVector(UP,.021).addScaledVector(out,.012);
    orient(l.hand,handAim);
    curl(l,.90);
    contact={id:l.i,world:l.hand.getWorldPosition(V()),target:C.wrist.clone()};
   }
  }
  if(lap&&seated){
   for(const l of limbs){
    const f=reduced?0:Math.sin(phase*.69+l.i*1.8)*.013;
    handBase.copy(root).addScaledVector(right,l.side*(.132+l.i*.012))
     .addScaledVector(dir,l.i===0?-.117:-.194).addScaledVector(UP,.598+f+(l.i===1?.018:0));
    r.copy(right).multiplyScalar(l.side*.90).addScaledVector(dir,-.60).addScaledVector(UP,-.21);
    solve(l,handBase,r);
    handAim.copy(handBase).addScaledVector(dir,.079).addScaledVector(UP,-.012);
    orient(l.hand,handAim);curl(l,.23);
   }
  }
  if(relaxed&&!contact&&!seated){
   const delta=walking&&feet.every(Boolean)?
    feet[0].getWorldPosition(footL).sub(feet[1].getWorldPosition(footR)).dot(dir):0;
   for(const l of limbs){
    const draw=reduced?0:.012*Math.sin(phase*.86+l.i*1.94);
    l.shoulder.getWorldPosition(handBase);
    // Preserve the swing on its natural fore-aft axis. An almost lateral
    // elbow axis on the donor locomotion clips makes knit and suit sleeves
    // flare out unnaturally even when the passenger is only waiting.
    handBase.addScaledVector(right,l.side*(.039+draw*.27))
     .addScaledVector(UP,-(l.A+l.B)*.965)
     .addScaledVector(dir,.014+draw-clamp(delta*l.side*.23,-.087,.087));
    r.copy(right).multiplyScalar(l.side*.10).addScaledVector(dir,-.92).addScaledVector(UP,-.21);
    solve(l,handBase,r);
    handAim.copy(l.hand.getWorldPosition(footL)).addScaledVector(UP,-.080).addScaledVector(dir,.013);
    orient(l.hand,handAim);curl(l,.12);
   }
  }
  return contact;
 };
}
