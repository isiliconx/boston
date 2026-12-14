import {streetFleet} from './landmark-street-fleet.js';

// Boylston is one-way here. No vehicle belongs to Dartmouth, the station
// sidewalk, or the park. Environment/player coordinates use district metres.
const yRoad=-.14,from=-263,to=407,L=to-from,ang=Math.atan(.0589);
export const boylstonAt=u=>-10.684+u*.0589;
const line=(u,lane)=>boylstonAt(u)+[-3.3,.11,5.94][lane];
const clearance=5.7;
export function copleyCars({K,group,xy,mat,yaw},timeSignal){
 const specs=[
  [0,-231,5.5,0x9d5947],[0,-108,7.8,0xd6d6d1],[0,-20,5.4,0x245384],[0,41,0,0x4c5049],[0,144,8.8,0x99958c],[0,277,7.4,0x6a7881],
  [1,-208,7.2,0x786f64],[1,-69,6.5,0x36514c],[1,7,5.8,0xf0d8b2],[1,89,6.71,0xbf6c43],[1,236,6.38,0x3d4245],[1,355,7.02,0x74818b],
  [2,-203,0,0x414b53,1],[2,-91,0,0x817e79,1],[2,111,0,0x673d31,1],[2,207,0,0x2e4354,1],[2,271,0,0xd7dad5,1]
 ];
 const cars=specs.map(([lane,u,speed,paint,parked])=>({lane,u,speed,paint,parked,velocity:speed}));
 const {rear,head,batches,shadows,dispose}=streetFleet(K,group,mat,cars,'Copley · Boylston');
 const v=new K.Vector3(),angle=new K.Quaternion().setFromAxisAngle(new K.Vector3(0,1,0),yaw-ang),
  one=new K.Vector3(1,1,1),M=new K.Matrix4();
 let last=NaN;
 function far(u,d){const x=d-u;return x<0?x+L:x}
 const local=(p)=>{const C=Math.cos(yaw),S=Math.sin(yaw);return [
   C*(p.x??p[0])-S*(p.z??p[1]),S*(p.x??p[0])+C*(p.z??p[1]) ]};
 function update({time=0,night=0,camera,obstacles=[]}={}){
  const elapsed=Number.isFinite(last)&&time>last?Math.min(time-last,.15):0;
  last=time;
  const people=camera?.position?[camera.position,...obstacles]:obstacles;
  const ped=people.filter(p=>(p?.y??1.6)>-.28).map(local).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));
  if(elapsed>0){
   const step=Math.max(1,Math.ceil(elapsed/.03)),dt=elapsed/step;
   for(let z=0;z<step;z++){
    for(const car of cars){
     if(car.parked)continue;
     let blocked=Infinity;
     for(const front of cars){
      if(front===car||front.lane!==car.lane)continue;
      blocked=Math.min(blocked,far(car.u,front.u)-clearance);
     }
     // Crosswalk stripes are centered north-south at u≈50 and u≈75.
     // Signal and queue both use front-bumper clearance. A person occupying
     // the active lane has right of way even during the green phase.
     if(!timeSignal(time)&&car.u<47)blocked=Math.min(blocked,47-car.u);
     for(const [u,v] of ped)if(Math.abs(v-line(u,car.lane))<=1.52&&u>=car.u-2.5)
      blocked=Math.min(blocked,Math.max(0,u-car.u-3.36));
     const goal=Math.min(9,Math.max(car.speed,5.4),Math.sqrt(2*3.75*Math.max(0,blocked)));
     const diff=Math.max(-3.8*dt,Math.min(1.8*dt,goal-car.velocity));
     car.velocity=Math.max(0,car.velocity+diff);
     const change=Math.max(0,Math.min(car.velocity*dt,blocked));
     car.u+=change;
     if(car.u>=to)car.u-=L;
     if(blocked<.045)car.velocity=0;
    }
   }
  }
  rear.emissiveIntensity=.12+night*.82;head.emissiveIntensity=.035+night*1.2;
  for(let i=0;i<cars.length;i++){
   const p=cars[i],[x,z]=xy(p.u,line(p.u,p.lane));v.set(x,yRoad+.01,z);M.compose(v,angle,one);
   one.set(i%6===0?.93:i%5===0?1.045:1,i%7===0?1.105:1,i%4===0?.965:1);
   M.compose(v,angle,one);
   batches.forEach(o=>o.setMatrixAt(i,M));
   v.y=yRoad+.0062;M.compose(v,angle,one);shadows.setMatrixAt(i,M);

  }
  batches.forEach(o=>{o.instanceMatrix.needsUpdate=true});shadows.instanceMatrix.needsUpdate=true;
 }
 update({});
 return {update,dispose,
  traffic(){return cars.flatMap((p,id)=>p.parked?[]:[{id:'copley-'+id,point:xy(p.u,line(p.u,p.lane)),speed:p.velocity}])},
  poses(){return cars.map(({lane,u,velocity,parked})=>[lane,u,line(u,lane),velocity,!!parked])}};
}
