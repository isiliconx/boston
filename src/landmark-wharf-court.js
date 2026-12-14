// The service apron west of the Chart House, in the same 12° local
// building frame. Static scene dressing only; the south Harborwalk and
// all its approaches belong to the player, never to a moving vehicle.
import {streetFleet} from './landmark-street-fleet.js';

const yaw=Math.PI/15,C=Math.cos(yaw),S=Math.sin(yaw);
const position=(u,v)=>[165.1+u*C+v*S,-33.1-u*S+v*C];
export const apronParking=[
 // Position in the bay, facing, paint.
 [-5.75,-5.27,-1.59,0x333e4a],
 [-8.55,-5.38,1.55,0xe1dfd3],
 [-14.29,-5.25,-1.55,0x59646a],
 [-17.04,-5.42,-1.614,0xa6a6a0],
 [-5.67,-18.84,1.56,0xb7bbb9],
 [-11.32,-18.72,-1.60,0x6f443c]
].map(([u,v,a,paint])=>({point:position(u,v),turn:yaw+a,paint,parked:true}));
export const wharfParking=[...apronParking,
 {point:[-35.1,26.4],turn:-1.479,paint:0x464f55,parked:true},
 {point:[-47.2,-30.5],turn:-1.67,paint:0x8a8472,parked:true}
];

export function serviceCourt(k,m,flat){
 function b(u,y,v,w,h,d,mat,a=0){const [x,z]=position(u,v);k.box(x,y,z,w,h,d,mat,yaw+a)}
 function cyl(u,y,v,r,h,mat,n=8){const [x,z]=position(u,v);k.cyl(x,y,z,r,r,h,mat,n)}
 function surf(poly,h,mat,scale=2.64){flat(k,poly.map(v=>position(...v)),h,mat,scale,scale,yaw)}
 // Leave room at the brick vestibule, along the hotel and behind the
 // sidewalk furniture. The gate and lane are outside the play corridor.
 surf([[-25.8,.36],[-19.88,.36],[-19.41,-2.59],[-5.14,-2.59],[-3.93,-3.83],[-3.93,-20.59],[-5.2,-21.97],[-17.6,-21.97],[-18.82,-20.7],[-18.82,-14.56],[-25.17,-14.56]],.021,m.road,1.71);
 const stripe=k.mat(0xaca79a,.9);
 for(let i=0;i<=5;i++){
  const u=-4.305-i*2.835;
  for(const side of [1,-1]){
   const z=side>0?-5.88:-18.53;
   b(u,.029,z,.079,.009,4.9,stripe);
   if(i===5)continue;
   b(u-1.41,.106,z+side*2.19,1.63,.172,.194,m.postConcrete);
   for(const offset of [-.53,.53])b(u-1.41+offset,.194,z+side*2.19,.045,.007,.045,m.iron);
  }
 }
 for(let i=0;i<10;i++)b(-4.96-i*1.466,.067,-2.59,1.454,.119,.202,m.coping);
 for(let i=0;i<4;i++){
  const u=-4.37-i*4.56;
  cyl(u,.49,-2.09,.071,.96,m.iron,10);cyl(u,.992,-2.09,.081,.068,m.iron,10);
  cyl(u,.867,-2.09,.074,.059,m.finish,10);
 }
 // A small striped barrier with a drive housing and pivot on the return.
 b(-25.06,.516,-.83,.443,1.001,.437,m.paint);
 b(-25.06,1.064,-.83,.44,.144,.437,m.stripe);
 b(-22.524,.937,-.582,4.985,.111,.082,m.white);
 for(let i=0;i<6;i++)b(-24.61+i*.784,.933,-.579,.393,.116,.097,m.signal);
 b(-20.08,.429,-.58,.115,.859,.102,m.zinc);
 const fleet=streetFleet(k.group,wharfParking,'Long Wharf · Service court',k.quality);
 wharfParking.forEach(({point:[x,z],turn},i)=>fleet.set(i,x,.024,z,turn));
 fleet.update();
 return fleet;
}
