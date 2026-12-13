import {Vector3} from 'three';
import {carSideX,insideFloor,sideDoors} from './trainSpec.js';

const right=new Vector3(),v=new Vector3();
// The sound at a door belongs to the room outside that door, not the loudspeaker
// in the centre of the train. Aperture directions must turn with the listener.
// Blend bearings by angular contribution so passing the midpoint between two
// doors never causes the whole reflected room to jump from ear to ear.
export function doorwayField(car,side,camera,target={}){
 if(!car||!Number.isFinite(side))return target;
 const p=car.profile;
 right.set(1,0,0).applyQuaternion(camera.quaternion);
 let minimum=Infinity,total=0,x=0;
 car.group.updateWorldMatrix(true,false);
 for(const section of car.sections??[])section.updateWorldMatrix(false,false);
 for(const s of [-1,1]){
  if(side!==0&&s!==side)continue;
  for(const z of sideDoors(p,s)){
   const y=insideFloor(p,z)+1.34;
   const parent=car.sections?.[Number(z>0)]||car.group;
   v.set(s*(carSideX(p,y)-.048),y,z).applyMatrix4(parent.matrixWorld).sub(camera.position);
   const d2=v.lengthSq(),r=Math.sqrt(d2+.035);
   const w=1/((d2+.72)*(d2+.72));
   minimum=Math.min(minimum,d2);
   x+=w*v.dot(right)/r;
   total+=w;
  }
 }
 if(total>0){target.doorDistance=Math.sqrt(minimum);target.doorPan=x/total}
 return target;
}
