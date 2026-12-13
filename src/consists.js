import * as T from 'three';
import {createTrain} from './train.js';
import {createOperator} from './operator.js';
import {overhead} from './railworks.js';
import {trainLabel} from './service.js';
import {clamp,mix,smooth} from './geometry.js';
import {orientRunningGear} from './train-running.js';
const rot=new T.Euler(0,0,0,'YXZ'),inv=new T.Quaternion(),truckPose=new T.Quaternion();
const chord=(front,rear,orientation)=>orientation.setFromEuler(rot.set(
  Math.atan2(front.y-rear.y,Math.hypot(front.x-rear.x,front.z-rear.z)),
  Math.atan2(rear.x-front.x,rear.z-front.z),0,'YXZ'));
const opposite=new WeakMap();
function readArc(values,d,pad){
  const t=d+pad,i=clamp(Math.floor(t),0,values.length-2);
  return values[i]+(values[i+1]-values[i])*(t-i);
}
function oppositeMetric(frame){
  let metric=opposite.get(frame);if(metric)return metric;
  const pad=194,count=Math.ceil(frame.path.length)+pad*2+2,values=new Float64Array(count);
  const at=d=>frame.point(d,-frame.spacing(d));
  let p=at(-pad);
  for(let j=1;j<count;j++){
    const q=at(j-pad);
    values[j]=values[j-1]+Math.max(.001,Math.hypot(q.x-p.x,q.z-p.z));
    p=q;
  }
  const distance=d=>readArc(values,d,pad);
  const seek=(d,delta)=>{
    if(!delta)return d;
    const target=distance(d)+delta;
    let a=0,b=values.length-1;
    while(b-a>1){const c=(a+b)>>1;if(values[c]<=target)a=c;else b=c;}
    return a+(target-values[a])/(values[b]-values[a])-pad;
  };
  metric={distance,seek};opposite.set(frame,metric);return metric;
}

function poseTrucks(car,frame,at,seek,a,dir,travel){
  const gear=car.running;if(!gear)return;
  const {group}=car,{x,y,z,w}=group.quaternion,prior=gear.pose;
  if(prior?.frame===frame&&prior.a===a&&prior.dir===dir&&prior.x===x&&prior.y===y&&prior.z===z&&prior.w===w)return;
  gear.pose={frame,a,dir,x,y,z,w};
  inv.copy(group.quaternion).invert();
  for(const truck of gear.supports){
    const {center,carrier,span}=truck;
    const s=seek(a,-dir*center),r=span*.5;
    const frontAt=seek(s,dir*r),rearAt=seek(s,-dir*r);
    const front=at(frontAt),rear=at(rearAt);
    chord(front,rear,truckPose);
    carrier.quaternion.multiplyQuaternions(inv,truckPose);
    carrier.position.copy(front).lerp(rear,.5).sub(group.position).applyQuaternion(inv);
    truck.frontAt=frontAt;truck.rearAt=rearAt;
  }
  orientRunningGear(gear,travel);
}
const direct=(d,k)=>d+k;
export function animateTrain(train,frame,direction,d,state){
  const angles=[],sectionAngles=[];
  const other=direction<0,metric=other?oppositeMetric(frame):null,seek=metric?.seek??direct;
  const at=t=>frame.point(t,other?-frame.spacing(t):0),travel=other?-metric.distance(d):d;
  let z=train.total*.5;
  for(const car of train.cars){
    const a=seek(d,direction*(z-car.length*.5));z-=car.length;
    const g=car.group;
    if(!other)g.visible=!(state.view==='cab'&&car!==train.cars[0]);
    const wheelbase=car.profile.wheelbase||car.length*.32;
    const f=at(seek(a,direction*wheelbase)),b=at(seek(a,-direction*wheelbase));
    chord(f,b,g.quaternion);
    const center=at(a);
    if(car.sections.length){
      g.position.copy(center);
      const arm=car.length*.25,art=frame.yaw(a+direction*arm)-frame.yaw(a-direction*arm);
      angles.push(art);
      // The road clearance envelope was validated on the symmetric hinge
      // pose. Keep that body silhouette through the street, including the
      // overhang, while the trucks still run on independently steered axles.
      let free=1;
      for(const s of frame.path.sections)if(s.type==='street'){
        const margin=Math.max(0,s.start-a,a-s.end)-car.length*.56;
        free=Math.min(free,smooth(0,17,margin));
      }
      if(free===0)sectionAngles.push(null);
      else{
        const q=inv.copy(g.quaternion).invert(),F=f.clone().sub(center).applyQuaternion(q),
          B=b.clone().sub(center).applyQuaternion(q),old=clamp(art,-.68,.68)*.5;
        sectionAngles.push([mix(old,Math.atan2(-F.x,-F.z),free),mix(-old,Math.atan2(B.x,B.z),free)]);
      }
    }else{
      g.position.copy(f).lerp(b,.5);
      angles.push(0);sectionAngles.push(null);
    }
    g.rotateZ(Math.sin(state.time*2.22+z*.26)*.002*clamp(state.speed/14,0,1));
    poseTrucks(car,frame,at,seek,a,direction,travel);
    if(car.shadow)car.shadow.visible=true;
  }
  train.update({...state,articulation:angles,sectionAngles,overhead:overhead(frame.path,d)});
}
export function createConsist(scene,path,vehicle,low=false,quality='medium'){
  const label=vehicle.carriages?.length?vehicle.carriages.join('-'):trainLabel(vehicle);
  const train=createTrain({route:path.route,headsign:vehicle.headsign||path.headsign,label,
    variant:{path:low?undefined:path,detail:low?'low':'high',fleet:vehicle.fleet||undefined}});
  train.total=train.cars.reduce((n,c)=>n+c.length,0);
  for(const car of train.cars){
    scene.add(car.group);
    car.group.traverse(o=>{
      if(!o.isMesh)return;
      o.receiveShadow=true;
      o.castShadow=!low&&!o.material.transparent&&o.material.opacity>.9;
    });
  }
  if(!low)train.operator=createOperator(train,quality);
  return train;
}
