import {bodyHalf,cabOffset} from './trainBody.js';
import {carSideX,insideFloor,sideDoors} from './trainSpec.js';
import {trainStair} from './train-stairs.js';
import {BODY,cabinRange,walkingFloor} from './walking.js';

const REACH=1.55, EYE=1.20, HEAD=.13;
const staticByProfile=new WeakMap();
const finite=Number.isFinite;
const mix=(a,b,t)=>a+(b-a)*t;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
const modern=p=>['red','orange','type8','type9'].includes(p.id);
const crrc=p=>p.id==='red'||p.id==='orange';
const box=(x,z,w,l)=>({x,z,w:w*.5,l:l*.5});

// Match the dimensions handed to sectionInterior/formedSeat and pccSaloon.
// Commuter anchors are animation origins, not cushion centers (especially in
// a tail cab and in a PCC, which has a second, narrower left row).
function cabinModel(p,role){
  let cache=staticByProfile.get(p);
  if(!cache)staticByProfile.set(p,cache=new Map());
  if(cache.has(role))return cache.get(role);
  const seats=[],fittings=[],sections=[],W=p.width*.5,b=bodyHalf(p)-p.nose;
  for(const [section,[lo,hi]] of (p.articulated?[[-b,-p.artLength*.5],[p.artLength*.5,b]]:[[-b,b]]).entries()){
    const front=section===0&&(role==='lead'||p.articulated||p.heritage);
    const back=p.articulated?section===1:role==='tail'&&!p.heritage;
    const start=lo+(front?cabOffset(p)+.03:.091),end=hi-(back?cabOffset(p)+.03:.091);
    sections.push({start,end});
    for(const s of [-1,1]){
      const doors=sideDoors(p,s).filter(d=>d>lo&&d<hi),gaps=[];
      let last=start;
      for(const d of doors){
        const half=p.doorW*.5,stair=trainStair(p,d,s);
        if(d-half>last)gaps.push([last,d-half-.10]);
        last=Math.max(last,d+half+.1);
        // Reserve the outboard threshold even on level-floor cars. A player
        // in the aisle can pass the vestibule without treating it as seating.
        const inner=stair?.inner??W-.37;
        fittings.push(box(s*(W+inner)*.5,d,W-inner+.04,(stair?.width??p.doorW)+.19));
        for(const sign of [-1,1]){
          const z=d+sign*(half+(crrc(p)?.161:p.heritage?.11:.124));
          if(crrc(p))fittings.push(box(s*(W-.402),z,.558,.063));
          else if(p.heritage)fittings.push(box(s*.965,z,.366,.073));
          else {
            fittings.push(box(s*(W-.306),z,.306,.079));
            // The legacy high-floor end screen is displaced 70 mm past
            // its rail. A Blue/old Red seat can sit beside that screen.
            if(!p.articulated)fittings.push(box(s*(W-.332),d+sign*(half+.165),.288,.121));
          }
        }
      }
      if(end>=last)gaps.push([last,end]);
      for(const [j,[a,c]] of gaps.entries()){
        const len=c-a,mid=(a+c)*.5;
        if(len<.48)continue;
        const longitudinal=!p.heritage&&(modern(p)||len<2.8||(p.id!=='blue'&&Math.abs(mid)<2.2));
        const add=(x,z,fx,fz,w,l,slot,suffix='')=>{
          // Never place an interactive eye in an end partition or gangway,
          // including where a trim mesh narrows the last authored seat bay.
          if(z-l*.5<start-.005||z+l*.5>end+.005)return;
          seats.push({id:`${section}:${s}:${j}:${slot}${suffix}`,
            x,z,fx,fz,cushion:box(x,z,w,l),side:s,section,
            yaw:Math.atan2(-fx,-fz),floor:insideFloor(p,z),
            depth:fx?w:l,longitudinal});
        };
        if(longitudinal){
          const n=Math.floor((len+.04)/(p.id==='blue'||p.id==='red18'?.482:.47));
          const accessible=len>2.3&&(Math.abs(mid)<1.01||p.articulated&&Math.abs(mid)<4.9)&&s>0;
          if(accessible){
            for(const [i,z] of [a+.26,c-.26].entries())add(s*(W-.329),z,-s,0,crrc(p)?.512:.460,.449,i);
          }else for(let i=0;i<n;i++){
            const z=mix(a,c,(i+.5)/n);
            add(s*(W-.326),z,-s,0,crrc(p)?.512:.460,len/n-(crrc(p)?0:.026),i);
          }
        }else{
          const n=Math.floor((len+.14)/.90),at=i=>mix(a,c,(i+.55)/n);
          if(p.heritage&&n>=2){
            fittings.push(box(s*.592,a+.168,.08,.08));
            for(let i=2;i<n-1;i+=3)fittings.push(box(s*.592,(at(i-1)+at(i))*.5,.08,.08));
            if(n>=4&&c-at(n-1)>.34)fittings.push(box(s*.592,c-.102,.08,.08));
          }
          for(let i=0;i<n;i++){
            const z=at(i),facing=Math.abs(z)>1?Math.sign(z):-1;
            add(s*(W-.45),z,0,-facing,.64,p.heritage?.444:.464,i);
            if(p.heritage&&s<0)add(s*(W-.86),z,0,1,.39,.444,i,'i');
          }
        }
        if(!p.heritage&&!crrc(p)&&role==='lead'){
          if(len>1.17)fittings.push(box(s*(W-.64),a+.19,.079,.079));
          if(len>2.13)fittings.push(box(s*(W-.64),c-.19,.079,.079));
        }
      }
    }
    if(p.heritage&&end-start>7.5){
      // The rendered rear bench is beyond the validated walking bounds.
      // Block its footprint without presenting a seat the player cannot reach.
      fittings.push(box(0,end+.207,1.665,.455));
    }
  }
  const model={seats,fittings,sections,aisle:cabinRange(p)};
  cache.set(role,model);return model;
}

function actorsAt(people,car,index){
  const list=Array.isArray(people)?people:people?.people??[];
  const dynamic=[];
  for(const person of list){
    if(!person||(person.car?person.car!==car:person.index!==index))continue;
    const seat=person.seat,root=person.root?.position??person.actor?.root?.position;
    const seated=seat?.stance==='seated'||person.pose==='sit'||person.stance==='seated';
    if(seated&&finite(seat?.x)&&finite(seat?.z)){
      // An assigned slot remains occupied even if its actor is hidden by LOD
      // or has just been claimed for alighting. Forgetting it frees the seat.
      dynamic.push({seated,x:seat.x,z:seat.z,capsule:box(seat.x,seat.z,.40,.40)});
    }else if(finite(root?.x)&&finite(root?.z)||finite(seat?.x)&&finite(seat?.z)){
      const at=finite(root?.x)&&finite(root?.z)?root:seat;
      dynamic.push({seated:false,x:at.x,z:at.z,capsule:box(at.x,at.z,.44,.44)});
    }
  }
  return dynamic;
}

// Slab-based continuous segment test (not just checking the endpoints).
function intersects(a,b,q,pad){
  let lo=0,hi=1;
  for(const axis of ['x','z']){
    const h=q[axis==='x'?'w':'l']+pad,v=b[axis]-a[axis],at=a[axis]-q[axis];
    if(Math.abs(v)<1e-9){if(Math.abs(at)>h)return false;continue}
    const p=(-h-at)/v,r=(h-at)/v;
    lo=Math.max(lo,Math.min(p,r));hi=Math.min(hi,Math.max(p,r));
    if(lo>hi)return false;
  }
  return true;
}

function clear(model,dynamic,a,b,pad,aboveBacks=false){
  for(const q of model.fittings)if(intersects(a,b,q,pad))return false;
  if(!aboveBacks)for(const s of model.seats)if(intersects(a,b,s.cushion,pad))return false;
  for(const actor of dynamic)if(intersects(a,b,actor.capsule,pad))return false;
  return true;
}

function candidateRoute(p,model,seat,people,origin,preferredStand){
  const {aisle,sections}=model,{start,end}=sections[seat.section],floor=seat.floor;
  const eye={x:seat.x+seat.fx*.029,y:floor+EYE,z:seat.z+seat.fz*.029};
  if(origin&&dist(origin,eye)>REACH)return null;
  if(Math.abs(eye.x)+HEAD+.10>carSideX(p,eye.y)||eye.y+HEAD>p.shoulder-.20)return null;
  // A second rider in an adjoining narrow seat can put their shoulders or
  // knees into this camera path, even without claiming the very same slot.
  if(people.some(actor=>dist(actor,eye)<(actor.seated?.357:.412)))return null;
  const pad=BODY+.005;
  // Follow the seat's open face. Crossways seats must be entered in front
  // of the cushion, not through the back of the previous row.
  const lip=seat.depth*.5+pad+.021;
  const knee={x:seat.x+seat.fx*lip,z:seat.z+seat.fz*lip};
  const zoneFloor=pt=>pt.z>=Math.max(start+.22,aisle.minZ+.04)&&pt.z<=Math.min(end-.22,aisle.maxZ-.04)&&
    Math.abs(walkingFloor(p,pt.z)-floor)<.045;
  if(!zoneFloor(knee)||!zoneFloor(eye)||origin&&(!zoneFloor(origin)||
    Math.abs(origin.x)+BODY+.065>carSideX(p,walkingFloor(p,origin.z)+1.55)))return null;
  // Once the feet reach the knee point, the seat action moves the eye above
  // the cushion/backs. This is essential for the shared-width PCC pairs;
  // the person's feet never free-walk through that footprint.
  if(!clear(model,people,knee,eye,HEAD+.019,true))return null;
  const l=aisle.left+.022,r=aisle.right-.022,near=limit(origin?.x??0,l,r);
  const preferred=finite(preferredStand?.x)&&preferredStand.x>=l&&preferredStand.x<=r&&
    Math.abs(preferredStand.z-knee.z)<1e-6?preferredStand.x:null;
  let best=null,length=Infinity;
  for(const x of new Set([preferred,near,limit(knee.x,l,r),limit(.09,l,r),limit(0,l,r),(l+r)*.5])){
    if(x===null)continue;
    const stand={x,z:knee.z};
    const approach=(origin?dist(origin,stand):0)+dist(stand,knee)+dist(knee,eye);
    // Radius and actual walked distance are independently bounded. A small
    // extra allowance covers one turn into a transverse row, not a detour.
    if(approach>REACH+.17||approach>=length||!zoneFloor(stand))continue;
    if(origin&&!clear(model,people,origin,stand,pad))continue;
    if(!clear(model,people,stand,knee,pad))continue;
    best={...eye,stand:{...stand,y:walkingFloor(p,stand.z)},knee:{...knee,y:walkingFloor(p,knee.z)},length:approach};
    if(x===preferred)return best;
    length=approach;
  }
  return best;
}

function activeCar(train,index){
  const car=train?.cars?.[index],p=car?.profile;
  if(!p||!finite(p.length)||!finite(p.width)||!p.id||train.lowDetail===true)return null;
  const role=index===0?'lead':index===train.cars.length-1?'tail':'middle';
  return {car,p,model:cabinModel(p,role)};
}

// Feet and pan are local to the current car. The returned y is the actual
// LOCAL EYE elevation (not another 1.61 m offset), and yaw aims a -Z camera.
export function nearestSeat({train,index=0,x,z,pan=0,people}={}){
  if(!finite(x)||!finite(z)||!finite(pan))return null;
  const selected=activeCar(train,index);
  if(!selected)return null;
  const {car,p,model}=selected,origin={x,z},dynamic=actorsAt(people,car,index);
  let best=null,rank=Infinity;
  const lookX=-Math.sin(pan),lookZ=-Math.cos(pan);
  for(const seat of model.seats){
    const d=dist(origin,seat);
    if(d>REACH+.035)continue;
    const view=d>1e-4?((seat.x-x)*lookX+(seat.z-z)*lookZ)/d:0;
    const score=d-.29*view;
    if(score>=rank)continue;
    const pose=candidateRoute(p,model,seat,dynamic,origin);
    if(!pose)continue;
    rank=score;
    best={...pose,id:seat.id,index,section:seat.section,yaw:seat.yaw,side:seat.side,
      cushion:{x:seat.x,z:seat.z,floor:seat.floor},facing:{x:seat.fx,z:seat.fz}};
  }
  return best;
}

// Check the exact chosen seat again before starting a stand transition; a
// newly moved rider can occupy this route after the original selection.
export function seatStandingPoint({train,index=0,seat,people}={}){
  const selected=activeCar(train,index);
  if(!selected||seat?.index!==index)return null;
  const {car,p,model}=selected,target=model.seats.find(s=>s.id===seat?.id);
  if(!target)return null;
  const pose=candidateRoute(p,model,target,actorsAt(people,car,index),null,seat.stand);
  return pose?{...pose.stand,knee:pose.knee}:null;
}
