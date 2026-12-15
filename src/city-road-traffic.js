import * as T from 'three';
import {ROAD_CAR_MODELS} from './bridge-traffic.js';
import {createVehicleBatch,roadwayPaint} from './road-vehicle-visuals.js';
import {railTrafficGuard,safeTrafficRuns,roadVehicleOverlaps,sweptCarHalfLength,sweptCarHalfWidth} from './road-traffic-clearance.js';
import {MeshBatch} from './city-geometry.js';
import {rng} from './city-materials.js';

const smooth=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const mod=(x,n)=>(x%n+n)%n;
const STREET_Y=-.128,UP=[0,1,0],deckColor=new T.Color(0xd6d3cd);
const EPS=.003;
const CAR_FORWARD=V(0,0,-1),CAR_SIDE=V(1,0,0),CAR_AXLE_ROLL=V(0,0,1);
export function huntingtonPavementY(outward){
 return outward<2.52?T.MathUtils.lerp(-.048,-.090,clamp((outward-1.46)/1.06,0,1)):
  T.MathUtils.lerp(-.090,STREET_Y,smooth(outward,2.52,3.19));
}
const nativeOffsetStops=['Fenwood Road','Riverway'];
const curbsideStops=new Set([...nativeOffsetStops,'Mission Park','Back of the Hill']);
export const isStreetRailCurb=name=>curbsideStops.has(name);
const carModel=[ROAD_CAR_MODELS[0],ROAD_CAR_MODELS[1],ROAD_CAR_MODELS[2]];
function orient(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 return new T.Quaternion().setFromEuler(new T.Euler(Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(-dx,-dz),0,'YXZ'));
}
export function curbRoadEdges(path,d,dir){
 let curb=4.98,center=3.60;
 const isInbound=(path.direction===1)===(dir>0);
 for(const stop of path.stops){
  if(!nativeOffsetStops.includes(stop.name))continue;
  const span=Math.abs(d-stop.d),weight=1-smooth(span,37,67);
  const fenwood=stop.name==='Fenwood Road';
  if(!fenwood&&isInbound){
   // The inside Riverway curve moves the outside tyre/bumper envelope
   // beyond the straight offset. Follow the local road edge outward before
   // it rejoins the reconstructed curb throat.
   const bend=1-smooth(Math.abs(span-66),0,25);
   curb+=.26*bend;center+=.122*bend;
  }
  if(weight<=0)continue;
  const branchEdge=fenwood?(isInbound?4.80:4.25):(isInbound?5.65:8.25);
  const bend=fenwood&&!isInbound?(1-smooth(Math.abs((d-stop.d)*dir-26.5),2,11))*.063:0;
  const useCenter=branchEdge<4.6?2.99+bend:branchEdge<5?3.39:3.66;
  curb+=(Math.min(curb,branchEdge)-curb)*weight;
  center+=(useCenter-center)*weight;
 }
 return {curb,center};
}
const sectionFor=p=>p?.route==='Green-E'?p.sections.find(s=>s.type==='street'&&s.grade===3&&s.end-s.start>260):null;
export function huntingtonTrafficPlan(path,frame,guard=railTrafficGuard(path,frame)){
 const s=sectionFor(path);if(!s)return null;
 const start=s.start+25,end=s.end-26,span=end-start,seed=rng(7120793);
 const curbStops=path.stops.filter(s=>curbsideStops.has(s.name)&&s.d>=start&&s.d<=end);
 const cars=[],lanes=[];
 for(const dir of [1,-1]){
  const at=(d,x=curbRoadEdges(path,d,dir).center,y=STREET_Y)=>{
   const F=frame(clamp(d,start,end)),offset=dir>0?x:-F.spacing-x;
   return V(offset,y,0).applyQuaternion(F.quaternion).add(F.position);
  };
  const pose=(d,model,roll=0)=>{
   const x=curbRoadEdges(path,d,dir).center,axle=model.width*.5-.186*.371;
   const inward=huntingtonPavementY(x-axle),outward=huntingtonPavementY(x+axle);
   const c=at(d,x,(inward+outward)*.5+EPS),before=at(d-dir*1.30),after=at(d+dir*1.30);
   const bodyRoll=Math.atan2(outward-inward,2*axle);
   const orientation=orient(before,after).multiply(new T.Quaternion().setFromAxisAngle(CAR_AXLE_ROLL,bodyRoll));
   return {position:c,orientation,roll,d,model,live:true};
  };
  const toD=u=>dir>0?start+u:end-u;
  // A conservative worst profile reserves clear intervals; individual
  // render poses are checked again. Do not shrink a vehicle over the rails.
  const worst=carModel[1];
  const safe=safeTrafficRuns(span,u=>pose(toD(u),worst),p=>!guard.intersects(p.position,p.orientation,worst),{step:1.0,minimum:24});
  for(const [lo,hi]of safe){
   const entry=lo+3.27,exit=hi-3.33,length=exit-entry;
   if(length<21)continue;
   const count=Math.min(11,Math.max(1,Math.floor(length/77)));
   const sectionCars=[];
   for(let j=0;j<count;j++){
    const pick=seed(),model=pick>.71?carModel[2]:pick>.51?carModel[1]:carModel[0];
    const offset=length*(j+.32+(seed()-.5)*.17)/count;
    const car={model,dir,color:roadwayPaint(Math.floor(seed()*14)),id:cars.length,limit:6.5+seed()*2.8,offset,
      u:entry+offset,v:6.8,roll:offset/model.wheel,section:sectionCars};
    sectionCars.push(car);cars.push(car);
   }
   lanes.push({dir,at,pose,toD,entry,exit,length,cars:sectionCars});
  }
 }
 return {path,start,end,span,cars,lanes,curbStops,guard};
}
export function huntingtonTrafficSample(plan,lane,car){
 const d=lane.toD(car.u),pose=lane.pose(d,car.model,car.roll);
 pose.live=!plan.guard.intersects(pose.position,pose.orientation,car.model);
 pose.speed=car.v;
 return pose;
}
function nearestReservation(stops,distance,max){
 let hit=null,best=max;
 for(const stop of stops){
  const delta=Math.abs(distance-stop.d);
  if(delta<best){best=delta;hit=stop;}
 }
 return hit;
}
const guardedStop=(plan,{trainD=Infinity,eyeD=Infinity,roadHold=false}={})=>
 (roadHold?nearestReservation(plan.curbStops,eyeD,48):null)??nearestReservation(plan.curbStops,trainD,132);

export function seekHuntingtonTraffic(plan,clock,context={}){
 const stop=guardedStop(plan,context);
 for(const lane of plan.lanes){
  for(const car of lane.cars){
   car.u=lane.entry+mod(car.offset+clock*6.45,lane.length);car.v=Math.min(7.1,car.limit);
   car.roll=car.u/car.model.wheel;
  }
  if(!stop)continue;
  const u=lane.dir>0?stop.d-plan.start:plan.end-stop.d;
  const hold=lane.cars.filter(car=>Math.abs(car.u-u)<35+sweptCarHalfLength(car.model));
  const occupied=lane.cars.filter(car=>!hold.includes(car));
  for(const car of hold.sort((a,b)=>b.u-a.u)){
   const half=sweptCarHalfLength(car.model),space=v=>occupied.every(o=>Math.abs(o.u-v)>half+sweptCarHalfLength(o.model)+3.75);
   let p=u+35+half+.08;
   while(p<lane.exit&&!space(p))p+=.65;
   if(p>=lane.exit){
    p=u-35-half-.08;
    while(p>lane.entry&&!space(p))p-=.65;
    car.v=0;
   }
   car.u=clamp(p,lane.entry,lane.exit);car.roll=car.u/car.model.wheel;occupied.push(car);
  }
 }
}

export function stepHuntingtonTraffic(plan,dt,context={}){
 dt=clamp(dt,0,.13);
 if(!dt)return;
 const stop=guardedStop(plan,context);
 for(const lane of plan.lanes){
  const {cars,entry,exit,dir}=lane;
  if(!cars.length)continue;
  const toU=d=>dir>0?d-plan.start:plan.end-d;
  const target=stop?toU(stop.d)-35:Infinity;
  const winners=cars.slice().sort((a,b)=>b.u-a.u);
  let lead=null;
  for(const car of winners){
   const h=sweptCarHalfLength(car.model);
   const margin=lead?sweptCarHalfLength(lead.model)+h+3.75:0;
   let limit=lead?Math.max(car.u,lead.u-margin):Infinity;
   // Once a car is in the reserved zone let it clear rather than braking
   // alongside the car doors. Reserve before the train actually arrives.
   if(stop&&car.u<target+.060)limit=Math.min(limit,target-h);
   const gap=Math.max(0,limit-car.u);
   const wanted=Math.min(car.limit,Math.sqrt(gap*2*2.65));
   car.v+=clamp(wanted-car.v,-3.9*dt,1.65*dt);
   const progress=Math.min(gap,Math.max(0,car.v*dt));
   if(progress<1e-5&&gap<.017)car.v=0;
   car.u+=progress;car.roll+=progress/car.model.wheel;
   lead=car;
  }
  for(const car of winners){
   if(car.u<=exit)continue;
   const free=cars.every(o=>o===car||o.u<entry-2||o.u>entry+sweptCarHalfLength(o.model)+sweptCarHalfLength(car.model)+5);
   if(!free){car.u=exit;car.v=0;continue;}
   car.u=entry;car.v=Math.min(5.5,car.limit);
  }
 }
}
function streetBed(path,frame,plan,material){
 if(!material)return null;
 const bat=new MeshBatch();
 for(const dir of [1,-1]){
  // Keep the paved rail slab visible inward of x=2.52m. This narrow strip
  // guarantees an asphalt shoulder under the outside lane where the
  // independently collected road center is offset from the track survey.
  const at=(d,inset,y)=>{
   const f=frame(d),o=dir>0?inset:-f.spacing-inset;
   return V(o,y,0).applyQuaternion(f.quaternion).add(f.position);
  };
  const s0=plan.start,s1=plan.end;
  const n=Math.ceil((s1-s0)/2.65);
  for(let k=0;k<n;k++){
   const a=s0+(s1-s0)*k/n,b=s0+(s1-s0)*(k+1)/n;
   const e=d=>Math.min(curbRoadEdges(path,d,dir).curb,curbRoadEdges(path,d,dir).center+1.36);
   const ribs=[2.45,2.57,2.77,2.99,3.19,null];
   for(let i=1;i<ribs.length;i++){
    const x=ribs[i-1],ea=ribs[i]??e(a),eb=ribs[i]??e(b);
    const pt=(d,t)=>at(d,t,huntingtonPavementY(t)-.0018);
    const pts=[pt(a,x),pt(a,ea),pt(b,eb),pt(b,x)];
    bat.quad(...pts.map(p=>p.toArray()),UP,pts.map(p=>[p.x*.16,p.z*.16]),deckColor);
   }
  }
 }
 const g=bat.geometry(),m=new T.Mesh(g,material);m.name='Huntington through-lane asphalt outside railway';m.receiveShadow=true;return m;
}
export function createStreetTraffic(path,frame,world,{assets,guard,material}={}){
 const plan=huntingtonTrafficPlan(path,frame,guard);
 if(!plan||!assets)return {update(){},dispose(){}};
 const modelGroup=new T.Group();modelGroup.name='Green E · Huntington physically separate road traffic';world.add(modelGroup);
 const deck=streetBed(path,frame,plan,material);
 if(deck)modelGroup.add(deck);
 const batch=createVehicleBatch(modelGroup,assets,plan.cars,{label:'Huntington curbside cars',showDistance:430,projectLights:true});
 const laneOf=new Map();
 for(const lane of plan.lanes)for(const car of lane.cars)laneOf.set(car,lane);
 let previous=null;
 function update(time,night,wet,trainD,eyeD,roadHold,eye,quality){
  const n=Number.isFinite(time)?time:0;
  const context={trainD,eyeD,roadHold};
  let dt=previous===null?Infinity:n-previous;
  if(dt<0||dt>1.59){
   // A clock jump reconstructs a road phase with room around doors;
   // it is not physical acceleration in the visible lane.
   seekHuntingtonTraffic(plan,n,context);dt=0;
  }
  while(dt>1e-5){const step=Math.min(.09,dt);stepHuntingtonTraffic(plan,step,context);dt-=step;}
  previous=n;
  modelGroup.visible=eyeD>plan.start-420&&eyeD<plan.end+420;
  if(!modelGroup.visible)return;
  batch?.update(car=>{
   const p=huntingtonTrafficSample(plan,laneOf.get(car),car);p.viewDistance=eye?.isVector3?eye.distanceTo(p.position):Math.abs(p.d-eyeD);return p;
  },eye,quality!=='low');
 }
 return {plan,update,dispose(){
  batch?.dispose();deck?.geometry.dispose();modelGroup.removeFromParent();modelGroup.clear();
 }};
}

/** MassGIS tile traffic keeps the surveyed carriageway; each lane is bounded
 * by the nearest road polygon and sliced before same-grade track conflicts. */
export function cityRoadPlans(rows,{ox=0,oz=0,seed=1,guard,streetDatum,quality='medium',roadGround,excluded,parked=[]}={}){
 const R=rng(seed),out=[];
 const ordered=joinRoadTrafficRows(rows).sort((a,b)=>a.cls-b.cls||b.len-a.len);
 for(const row of ordered){
  if(row.len<28||row.bridge===2||row.bridge===3||R()<.29||(row.cls>1&&R()<.39))continue;
  const pts=row.pts,segments=[];let length=0;
  for(let i=1;i<pts.length;i++){
   const [x,z]=pts[i-1],[u,v]=pts[i],l=Math.hypot(u-x,v-z);
   if(l<.35)continue;
   segments.push({x,z,dx:(u-x)/l,dz:(v-z)/l,a:row.heights[i-1],b:row.heights[i],at:length,l});length+=l;
  }
  if(length<28)continue;
  const which=R()>.53?-1:1;
  const dirs=row.width>=7.4?[which,-which]:[which];
  for(const dir of dirs){
   const model=carModel[Math.floor(R()*carModel.length)],phase=R(),pace=row.cls===0?13+R()*4.5:6.35+R()*3.7;
   const side=Math.max(1.31,Math.min(3.97,row.width*.245,row.width*.5-sweptCarHalfWidth(model)-.19));
   if(side+sweptCarHalfWidth(model)+.09>row.width*.5)continue;
   function along(distance){
    const z=clamp(distance,0,length),s=segments.find(v=>v.at+v.l>=z)??segments.at(-1),delta=z-s.at;
    let x=s.x+s.dx*delta-s.dz*dir*side,t=s.z+s.dz*delta+s.dx*dir*side;
    // Match the neighboring miter rather than snap across it at a polyline vertex.
    const i=segments.indexOf(s),id=delta<s.l*.5?i-1:i+1,neighbor=segments[id],edge=delta<s.l*.5?delta:s.l-delta;
    if(neighbor&&edge<2.15&&s.dx*neighbor.dx+s.dz*neighbor.dz>.47){
     const w=(1-smooth(edge,0,2.15))*.49; x+=(s.dz-neighbor.dz)*dir*side*w;t+=(neighbor.dx-s.dx)*dir*side*w;
    }
    const h=row.bridge?T.MathUtils.lerp(s.a,s.b,clamp(delta/s.l,0,1)):roadGround?roadGround(x,t)+.055:T.MathUtils.lerp(s.a,s.b,clamp(delta/s.l,0,1));
    return V(x,h+.005,t);
   }
   function pose(d){
    const p=along(d),ahead=along(d+dir*1.27),behind=along(d-dir*1.27);
    return {position:p,world:p.clone().add(V(ox,0,oz)),orientation:orient(behind,ahead),d};
   }
   function clear(st){
    if(guard?.intersects(st.world,st.orientation,model))return false;
    if(parked.some(p=>roadVehicleOverlaps({position:st.world,orientation:st.orientation},model,p,p.model,.12)))return false;
    const side=CAR_SIDE.clone().applyQuaternion(st.orientation).multiplyScalar(sweptCarHalfWidth(model));
    const fore=CAR_FORWARD.clone().applyQuaternion(st.orientation).multiplyScalar(sweptCarHalfLength(model));
    const bound=(row.width*.5-.018)**2;
    for(const j of [-1,1])for(const k of [-1,1]){
     const x=st.position.x+j*side.x+k*fore.x,z=st.position.z+j*side.z+k*fore.z;
     if(!segments.some(q=>{
      const u=clamp((x-q.x)*q.dx+(z-q.z)*q.dz,0,q.l);
      return (x-q.x-u*q.dx)**2+(z-q.z-u*q.dz)**2<bound;
     }))return false;
    }
    const data=streetDatum?.(st.world.x,st.world.z);
    if(data?.shared&&data.dist<data.spacing*.5+6.45)return false; // Dedicated Huntington system owns this band.
    return !excluded?.(st.world);
   }
   const runs=safeTrafficRuns(length,pose,clear,{step:1.43,minimum:19});
   for(const [a,b]of runs){
    const lo=Math.max(a,3.2),hi=Math.min(b,length-3.2);if(hi-lo<17)continue;
    const count=Math.min(row.cls===0?3:2,Math.max(1,Math.floor((hi-lo)/64))),lane={};
    for(let n=0;n<count;n++){
     out.push({model,lane,lo,hi,pitch:hi-lo,phase:(n+(phase*.67+.17))/count,dir,pace,pose,clear,color:roadwayPaint(Math.floor(R()*14))});
     if(out.length>=(quality==='low'?6:quality==='high'?15:10))return out;
    }
   }
  }
 }
 return out;
}
function joinRoadTrafficRows(rows){
 // The Road Inventory is chopped at many junctions and tile seams. Join
 // straight same-class continuations before laying out cars, so they don't
 // repeatedly reappear within a single block. Never guess a turn across
 // an unrelated way or an overpass.
 const used=new Set(),out=[],bins=new Map();
 const near=(x,z)=>Math.floor(x/1.15)+','+Math.floor(z/1.15);
 function edge(r,last){
  const i=last?r.pts.length-1:0,j=last?i-1:1;
  return {p:r.pts[i],q:r.pts[j],y:r.heights[i]};
 }
 for(const row of rows)for(const last of [false,true]){
  if(row.pts.length<2)continue;
  const {p}=edge(row,last),k=near(...p);
  if(!bins.has(k))bins.set(k,[]);
  bins.get(k).push({row,last});
 }
 for(const row of [...rows].sort((a,b)=>b.len-a.len)){
  if(used.has(row)||row.pts.length<2)continue;
  used.add(row);
  const chain={...row,pts:row.pts.slice(),heights:row.heights.slice()};
  for(const end of [true,false])for(let t=0;t<4;t++){
   const {p,q,y}=edge(chain,end),ax=p[0]-q[0],az=p[1]-q[1],a=Math.hypot(ax,az),matches=[];
   if(a<.2)break;
   const [ix,iz]=near(...p).split(',').map(Number);
   for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++)for(const e of bins.get(x+','+z)??[]){
    if(used.has(e.row)||e.row.cls!==row.cls||Boolean(e.row.bridge)!==Boolean(row.bridge)||Math.abs(e.row.width-row.width)>1.18)continue;
    const b=edge(e.row,e.last),d=Math.hypot(p[0]-b.p[0],p[1]-b.p[1]);
    const bx=b.q[0]-b.p[0],bz=b.q[1]-b.p[1],l=Math.hypot(bx,bz);
    if(d>.98||Math.abs(y-b.y)>.44||l<.20)continue;
    const dot=(bx*ax+bz*az)/(a*l);
    if(dot<.93)continue;
    matches.push({e,d,dot});
   }
   if(!matches.length)break;
   matches.sort((a,b)=>a.d-b.d+(b.dot-a.dot));
   const {e}=matches[0];used.add(e.row);
   const nodes=e.row.pts.slice(),h=e.row.heights.slice();
   if(e.last===end){nodes.reverse();h.reverse();}
   if(end){chain.pts.push(...nodes.slice(1));chain.heights.push(...h.slice(1));}
   else{chain.pts.unshift(...nodes.slice(0,-1));chain.heights.unshift(...h.slice(0,-1));}
   chain.width=Math.min(chain.width,e.row.width);chain.len+=e.row.len;
  }
  out.push(chain);
 }
 return out;
}
export function genericRoadTraffic(group,rows,assets,options={}){
 const cars=cityRoadPlans(rows,options);
 const batch=createVehicleBatch(group,assets,cars,{label:'MassGIS local traffic',quality:options.quality,nearDistance:71,showDistance:310});
 if(!batch)return null;
 const lanes=new Map();
 for(const car of cars){
  if(!lanes.has(car.lane))lanes.set(car.lane,[]);
  lanes.get(car.lane).push(car);
 }
 let previous=null;
 function poseAt(car,u=car.drive){
  const d=car.dir>0?car.lo+u:car.hi-u,p=car.pose(d);
  p.live=car.clear(p);p.roll=car.roll;return p;
 }
 function occupied(car,pose){
  for(const other of cars){
   if(other===car||other.lane===car.lane||!other.current?.live)continue;
   if(roadVehicleOverlaps(pose,car.model,other.current,other.model,.22))return true;
  }
  return false;
 }
 return {update(time,eye){
  const jump=previous===null||time<previous||time-previous>1.6;
  const dt=jump?0:Math.min(.13,time-previous);
  if(jump){
   for(const car of cars)car.current=null;
   for(const car of cars){
    car.drive=mod(car.phase*car.pitch+time*car.pace,car.pitch);
    car.roll=car.drive/car.model.wheel;car.current=poseAt(car);
    car.speed=car.pace;
    // Delay a conflicting arrival instead of seeding two cars in the same
    // intersection. Release it once the reserved footprint is available.
    if(occupied(car,car.current))car.current.live=false;
   }
  }
  for(const cars of lanes.values()){
   if(dt<.0001)continue;
   const ordered=cars.slice().sort((a,b)=>b.drive-a.drive);
   let lead=null;
   for(const car of ordered){
    const gap=lead?sweptCarHalfLength(lead.model)+sweptCarHalfLength(car.model)+2.65:0;
    const limit=lead?Math.min(car.pitch,lead.drive-gap):car.pitch;
    const remaining=Math.max(0,limit-car.drive);
    const speed=Math.min(car.pace,Math.sqrt(remaining*5.15));
    const move=Math.min(remaining,dt*speed),proposed=poseAt(car,car.drive+move);
    car.speed=0;
    if(!occupied(car,proposed)&&proposed.live){
     car.speed=dt>0?move/dt:0;
     car.drive+=move;car.roll+=move/car.model.wheel;car.current=proposed;car.current.roll=car.roll;
    }else if(!car.current?.live){
     car.current=proposed;car.current.live=false;
    }
    if(!lead&&car.drive>=car.pitch-.14){
     const entry=car.pose(car.dir>0?car.lo:car.hi).world;
     const exit=car.pose(car.dir>0?car.hi:car.lo).world;
     const quiet=!eye?.isVector3||Math.min(eye.distanceTo(entry),eye.distanceTo(exit))>75;
     if(quiet&&cars.every(o=>o===car||o.drive>sweptCarHalfLength(o.model)+sweptCarHalfLength(car.model)+2.65)){
      const first=poseAt(car,0);
      if(first.live&&!occupied(car,first)){
       car.drive=0;car.current=first;
       // The rest of this batch still have priority at the exit.
       lead=null;continue;
      }
     }
    }
    lead=car;
   }
  }
  previous=time;
  batch.update(car=>{
   const st=car.current??poseAt(car);
   st.viewDistance=eye?.isVector3?eye.distanceTo(st.world):0;return st;
  },null);
 },sound(eye,tag){
  return cars.flatMap((car,i)=>car.current?.live&&car.current.world?.distanceToSquared(eye)<67**2?
    [{id:tag+'/'+i,x:car.current.world.x,z:car.current.world.z,speed:car.speed??0}]:[]);
 },dispose:batch.dispose};
}

export function addParkedRoadCars(parent,slots,assets,terrain,guard,{roadSurface=null}={}){
 const rows=[];
 for(const [x,z,yaw,tone]of slots){
  const model=carModel[Math.abs(tone|0)%carModel.length],y=roadSurface?.(x,z)??(terrain(x,z)+.055);
  const position=V(x,y+.004,z),orientation=new T.Quaternion().setFromAxisAngle(V(0,1,0),yaw);
  if(guard?.intersects(position,orientation,model)||rows.some(p=>roadVehicleOverlaps({position,orientation},model,p,p.model,.35)))continue;
  rows.push({model,color:roadwayPaint(tone),position,orientation,live:true,roll:(tone|0)*.27});
 }
 const batch=createVehicleBatch(parent,assets,rows,{label:'Parallel-parked city vehicles',nearDistance:118,parked:true});
 batch?.update(p=>p);
 if(batch)batch.footprints=rows;
 return batch;
}
