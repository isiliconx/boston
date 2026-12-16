import * as T from 'three';
import {mapped,print,stateNoise} from './landmark-state-materials.js';
import {CITY_HALL_FARE_STUDY as F,makeCityHallFareMotion} from './state-cityhall-fare.js';

const mat=(color,roughness=.75,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const box=(g,m,x,y,z,w,h,d)=>{
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.receiveShadow=true;g.add(o);return o;
};
export function buildCityHallFare({group,kit}){
 const {box:batch,cyl:circle,rod,mat:cached}=kit,nav=makeCityHallFareMotion();
 const steel=mat(0xa8a69b,.35,.74),char=mat(0x2b2b28,.58,.21),mesh=mat(0x444140,.69,.52),bolt=mat(0x615f53,.38,.55);
 const glass=new T.MeshPhysicalMaterial({color:0x232017,opacity:.74,transparent:true,roughness:.23,metalness:.10,depthWrite:false,side:T.DoubleSide});
 const safety=new T.MeshStandardMaterial({color:0xa4ac84,emissive:0x3f6645,emissiveIntensity:.48,roughness:.50});
 const red=cached(0x94422e,.80),gray=cached(0x403b35,.77);
 const z=F.z,gateSet={};
 const [a,b]=F.serviceBay;
 // Existing side gate and overhead mesh are distinct from paid lanes.
 for(const [zx,x0,x1,y0,y1]of [[z,a,b,.065,2.315],[z,b,2.15,2.14,2.31]]){
  for(const y of [y0,y1])batch((x0+x1)/2,y,zx,x1-x0,.044,.048,mesh);
  for(const x of [x0,x1])batch(x,(y0+y1)/2,zx,.043,y1-y0,.051,mesh);
  for(let x=x0+.029;x<x1;x+=.042)batch(x,(y0+y1)/2,zx,.006,y1-y0,.0067,mesh);
  for(let y=y0+.035;y<y1;y+=.052)batch((x0+x1)/2,y,zx,x1-x0,.008,.008,mesh);
 }
 batch((a+b)/2,.87,z,.44,.165,.052,char);
 batch((a+b)/2,.89,z-.039,.198,.045,.025,steel);
 batch((a+b)/2,.89,z+.038,.198,.045,.028,steel);
 for(const x of [a+.049,b-.017,2.102])batch(x,1.153,z,.059,2.29,.074,char);
 batch(-.85,2.307,z,2.558,.081,.086,mesh);batch(1.30,2.307,z,1.697,.081,.086,mesh);
 for(let i=0;i<3;i++){
  const x=F.fareBank[i];
  // Elliptical brushed cabinet, dark reader recess and separate front face.
  const g=new T.CylinderGeometry(.207,.216,.926,28),o=new T.Mesh(g,steel);
  o.position.set(x,.465,z+.068);o.scale.z=1.437;group.add(o);
  batch(x,.516,z+.062,.348,.942,.338,steel);
  batch(x,.507,z-.235,.100,.232,.026,char);
  batch(x,.491,z+.364,.090,.206,.027,char);
  batch(x,.904,z,.322,.062,.593,steel);
  batch(x,.957,z-.122,.268,.107,.244,steel);
  batch(x,1.017,z-.118,.193,.018,.181,safety);
  batch(x,.977,z-.257,.087,.010,.014,safety);
  batch(x,.556,z+.381,.056,.032,.011,safety);
  for(const l of [-1,1]){
   batch(x+l*.112,1.014,z-.118,.011,.028,.168,bolt);
   circle(x+l*.081,1.029,z-.135,.009,.009,.008,bolt,8);
  }
  const label=print(T,384,194,(g,w,h)=>{
   g.fillStyle='#c5bca1';g.fillRect(0,0,w,h);g.fillStyle='#353f32';
   g.font='bold 111px Arial';g.textAlign='center';g.fillText('T',w*.255,132);
   g.font='600 37px Arial';g.fillText('TAP',w*.646,87);g.fillText('HERE',w*.646,134);
  });
  const badge=new T.Mesh(new T.PlaneGeometry(.147,.089),label);
  badge.position.set(x,.974,z-.259);badge.rotation.y=Math.PI;group.add(badge);
 }
 for(const {id,range:[l,r]}of nav.lanes){
  const leaves=[];
  for(const x of [l-.016,r+.016]){
   const hinge=new T.Group();hinge.position.set(x,.045,z+.059);group.add(hinge);
   const side=x<l?1:-1,tw=(r-l)*.493;
   box(hinge,glass,side*tw*.5,.827,0,tw,1.65,.022);
   box(hinge,char,side*tw,.825,0,.014,1.649,.029);
   box(hinge,steel,side*tw*.5,.064,0,tw,.079,.038);
   leaves.push({hinge,side});
  }
  gateSet[id]=leaves;
 }
 for(const x of [-2.19,2.13]){
  batch(x,.44,z+2.24,.039,.903,.623,red);
  batch(x,.094,z+2.48,.058,.184,.676,gray);
  for(const k of [0,.145])rod([x,.60,z+2.36+k],[x,1.91,z+2.36+k],.012,mesh,7);
 }
 // Original line-over-line sign, visible in both directions. It is
 // navigation context, not a bitmap of the historic source photograph.
 const wallSign=print(T,980,250,(g,w,h)=>{
  g.fillStyle='#d0caba';g.fillRect(0,0,w,h);
  g.fillStyle='#2b2d29';g.font='bold 85px Arial';g.textAlign='center';g.fillText('WASHINGTON MALL',w*.5,h*.385);
  g.fillStyle='#9c4f2a';g.fillRect(0,h*.51,w,h*.4);g.fillStyle='#eee9d5';
  g.font='600 65px Arial';g.fillText('ORANGE LINE · OAK GROVE',w*.5,h*.795);
 });
 const sign=new T.Mesh(new T.PlaneGeometry(1.82,.425),wallSign);wallSign.side=T.FrontSide;
 sign.position.set(.644,2.10,z-.554);sign.rotation.y=Math.PI;group.add(sign);
 batch(.644,2.1,z-.529,1.842,.446,.037,gray);
 const out=print(T,940,232,(g,w,h)=>{
  g.fillStyle='#d0caba';g.fillRect(0,0,w,h);g.fillStyle='#2c2d29';g.font='bold 92px Arial';g.textAlign='center';g.fillText('↑  CITY HALL',w*.5,h*.48);g.font='600 54px Arial';g.fillText('WASHINGTON MALL',w*.5,h*.83);
 });
 out.side=T.FrontSide;const backSign=new T.Mesh(new T.PlaneGeometry(1.82,.425),out);backSign.position.set(.644,2.10,z-.501);group.add(backSign);
 return {nav,update(state){
  for(const [id,set]of Object.entries(gateSet)){
   const f=state?.held?.id===id?Math.min(1,heightEase((state.held.time-.025)/.31)):0;
   for(const {hinge,side}of set)hinge.rotation.y=-side*f*1.53*(state?.held?.from==='paid'?-1:1);
  }
 }};
}
function heightEase(n){const v=Math.max(0,Math.min(1,n));return v*v*(3-2*v);}
