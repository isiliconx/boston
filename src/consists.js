import * as T from 'three';
import {createTrain} from './train.js';
import {createOperator} from './operator.js';
import {overhead} from './railworks.js';
import {trainLabel} from './service.js';
import {clamp} from './geometry.js';
const rot=new T.Euler(0,0,0,'YXZ');
export function animateTrain(train,frame,direction,d,state){
  const angles=[];
  let z=train.total*.5;
  for(const car of train.cars){
    const a=d+direction*(z-car.length*.5);z-=car.length;
    const g=car.group,other=direction<0;
    if(!other)g.visible=!(state.view==='cab'&&car!==train.cars[0]);
    const h=frame(a),wheelbase=car.profile.wheelbase||car.length*.32;
    const at=t=>frame.point(t,other?-frame.spacing(t):0);
    const f=at(a+direction*wheelbase),b=at(a-direction*wheelbase);
    const q=new T.Quaternion().setFromEuler(rot.set(
      Math.atan2(f.y-b.y,Math.hypot(f.x-b.x,f.z-b.z)),
      Math.atan2(b.x-f.x,b.z-f.z),0,'YXZ'));
    g.quaternion.copy(q);
    const center=at(a);
    if(car.sections.length){
      g.position.copy(center);
      const arm=car.length*.25;
      angles.push(frame.yaw(a+direction*arm)-frame.yaw(a-direction*arm));
    }else{
      g.position.copy(f).lerp(b,.5);
      angles.push(0);
    }
    g.rotateZ(Math.sin(state.time*2.22+z*.26)*.002*clamp(state.speed/14,0,1));
    if(car.shadow)car.shadow.visible=true;
  }
  train.update({...state,articulation:angles,overhead:overhead(frame.path,d)});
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
