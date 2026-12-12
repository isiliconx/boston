import * as T from 'three';
import {addBox,polygon} from './city-geometry.js';
import {streetLightIndex} from '../assets/city/lights-data.js';

const C=n=>new T.Color(n),slate=C(0x3e4038),black=C(0x292e2d),sand=C(0xa69c87),warm=C(0x705841);
const iron=C(0x353b38),wood=C(0x7b624a),white=C(0xe5ded0),green=C(0x55624f);
const tau=Math.PI*2, capNormal=[0,1,0];
export function surveyedLights(key){
 const text=streetLightIndex[key];
 if(!text)return null;
 const b=atob(text),out=[];
 for(let i=0;i+4<b.length;i+=5)out.push([(b.charCodeAt(i)+b.charCodeAt(i+1)*256)*.25,(b.charCodeAt(i+2)+b.charCodeAt(i+3)*256)*.25,b.charCodeAt(i+4)]);
 return out;
}
function pipe(b,x,y,z,r,h,paint,sides=7,taper=1){
 const a=[],t=[];
 for(let i=0;i<sides;i++){
  const l=i/sides*tau,dx=Math.cos(l),dz=Math.sin(l);
  a.push([x+dx*r,y,z+dz*r]);t.push([x+dx*r*taper,y+h,z+dz*r*taper]);
 }
 for(let i=0;i<sides;i++){
  const j=(i+1)%sides,l=(i+.5)/sides*tau;
  b.quad(a[i],a[j],t[j],t[i],[Math.cos(l),.19*(1-taper),Math.sin(l)],null,paint);
 }
 polygon(b,[t.map(([x,,z])=>[x,z])],y+h,paint);
}
function tube(b,a,d,r,paint,sides=6){
 const axis=new T.Vector3(d[0]-a[0],d[1]-a[1],d[2]-a[2]).normalize();
 const e=new T.Vector3(Math.abs(axis.y)<.90?0:1,Math.abs(axis.y)<.90?1:0,0).cross(axis).normalize();
 const f=axis.clone().cross(e),p=[],q=[];
 for(let j=0;j<sides;j++){
  const phi=j/sides*tau,delta=e.clone().multiplyScalar(Math.cos(phi)*r).addScaledVector(f,Math.sin(phi)*r);
  p.push([a[0]+delta.x,a[1]+delta.y,a[2]+delta.z]);
  q.push([d[0]+delta.x,d[1]+delta.y,d[2]+delta.z]);
 }
 for(let j=0;j<sides;j++){
  const k=(j+1)%sides,phi=(j+.5)/sides*tau;
  const normal=e.clone().multiplyScalar(Math.cos(phi)).addScaledVector(f,Math.sin(phi));
  b.quad(p[j],p[k],q[k],q[j],normal.toArray(),null,paint);
 }
}
function roundPoint(x,z,angle,u,v){
 const co=Math.cos(angle),si=Math.sin(angle);
 return [x+u*co-v*si,z+u*si+v*co];
}
export function luminaire(bat,x,y,z,angle,type=0,arterial=true){
 const post=C(arterial?0x525b5d:0x494d4b),cone=type===2?0xffd3a1:arterial?0xdcd9c9:0xd5d8d1;
 if(type===2){
  pipe(bat.trim,x,y,z,.128,.58,post,8,.71);
  pipe(bat.trim,x,y+.52,z,.075,3.08,post,8,.84);
  pipe(bat.trim,x,y+3.50,z,.131,.21,post,8,.87);
  pipe(bat.bulbs,x,y+3.69,z,.088,.236,C(cone),9,1.64);
  pipe(bat.trim,x,y+3.91,z,.141,.066,post,9,.23);
  return [x,z,5.6,3.6,.5,.32,.17];
 }
 const h=arterial?8.55:6.18,dx=Math.cos(angle),dz=Math.sin(angle);
 pipe(bat.trim,x,y,z,.144,.37,post,8,.86);
 pipe(bat.trim,x,y+.32,z,.112,h-.25,post,8,.54);
 const arm=arterial?2.10:1.43;
 const hook=[[0,h-.31],[.33,h+.01],[.71,h+.18],[arm,h+.18]].map(([u,v])=>[x+dx*u,y+v,z+dz*u]);
 for(let i=1;i<hook.length;i++)tube(bat.trim,hook[i-1],hook[i],.041,post,6);
 const u=x+dx*(arm+.11),v=z+dz*(arm+.11);
 addBox(bat.trim,u,y+h+.087,v,.422,.155,.228,post,angle);
 addBox(bat.bulbs,u,y+h+.064,v,.336,.038,.179,C(cone),angle);
 return [u+dx*.73,v+dz*.73,arterial?11.4:8.15,arterial?6.85:5.0,arterial?.38:.35,arterial?.33:.30,arterial?.22:.21];
}
export function streetFurniture(bat,x,y,z,angle,kind){
 const b=bat.trim, at=(u,v)=>roundPoint(x,z,angle,u,v);
 const box=(u,h,v,w,hh,d,c)=>{
  const [px,pz]=at(u,v);addBox(b,px,y+h,pz,w,hh,d,c,angle);
 };
 if(kind===0){ // painted hydrant, side cap and barrel bonnet
  const red=C(0x8e443c);
  pipe(b,x,y,z,.117,.50,red,8,.89);
  pipe(b,x,y+.468,z,.129,.080,red,8,1);
  pipe(b,x,y+.548,z,.117,.090,red,8,.53);
  pipe(b,x,y+.632,z,.046,.043,red,6,.76);
  box(.133,.28,0,.10,.142,.147,red);box(-.136,.27,0,.095,.16,.15,red);
  box(0,.33,-.15,.18,.18,.12,red.clone().multiplyScalar(.88));
 }else if(kind===1){ // municipal waste bin and side slot
  pipe(b,x,y,z,.262,.797,green,9,.87);
  for(let j=0;j<11;j++){
   const a=j/11*tau;pipe(b,x+Math.cos(a)*.252,y+.04,z+Math.sin(a)*.252,.011,.65,green.clone().multiplyScalar(1.3),4);
  }
  pipe(b,x,y+.76,z,.269,.076,black,10,.94);
  pipe(b,x,y+.836,z,.247,.028,black,10,.91);
  box(0,.58,-.244,.19,.125,.046,black);
 }else if(kind===2){ // lean steel bicycle loops
  for(const u of [-.49,.49]){
   const pos=(t,h,q)=>{const n=at(u+t,q);return [n[0],y+h,n[1]]};
   const p=[pos(-.31,.006,0),pos(-.31,.60,0),pos(-.22,.75,0),pos(.22,.75,0),pos(.31,.60,0),pos(.31,.006,0)];
   for(let j=1;j<p.length;j++)tube(b,p[j-1],p[j],.023,slate);
  }
 }else if(kind===3){ // closely spaced wooden seat slats and iron supports
  for(const u of [-.74,.74]){
   box(u,.01,.16,.077,.43,.09,iron);box(u,.01,-.16,.077,.85,.09,iron);
   box(u,.39,0,.077,.088,.53,iron);
  }
  for(let j=0;j<5;j++)box(0,.438,(j-2)*.094,1.74,.037,.082,wood.clone().multiplyScalar(.89+j*.047));
  for(let j=0;j<3;j++)box(0,.58+j*.079,-.171,1.74,.063,.041,wood.clone().multiplyScalar(.81+j*.061));
 }else if(kind===4){ // glass notice frame / bus information, not a station entrance
  const [px,pz]=at(0,-.03);pipe(b,px,y,pz,.033,2.02,slate,7);
  box(0,1.36,0,.44,.63,.067,white);
  box(0,1.38,-.038,.41,.11,.012,C(0x7c3e35));
  box(0,1.89,-.038,.40,.057,.012,C(0x4f6865));
  for(let j=0;j<5;j++)box(-.026,1.55+.055*j,-.039,.22+(j%3)*.047,.011,.015,slate);
 }else{ // low square planting container
  box(0,.011,0,.61,.44,.64,sand.clone().multiplyScalar(.68));
  box(0,.42,0,.67,.075,.69,sand);
  box(0,.493,0,.52,.013,.53,warm.clone().multiplyScalar(.52));
  for(let i=0;i<10;i++){
   const a=(i+.45)*2.4,r=Math.sqrt(i/10)*.209,px=Math.cos(a)*r,pz=Math.sin(a)*r;
   const [u,v]=at(px,pz);
   pipe(b,u,y+.497,v,.074+(i%3)*.021,.17+(i%4)*.046,colorLeaf(i),5,.33);
  }
 }
}
const colorLeaf=i=>C([0x495536,0x535f39,0x657244,0x4f6338][i%4]);

export function surfaceGrate(bat,x,y,z,angle,drain=true){
 const face=(u,v,w,d,h,c)=>{
  const p=[[-w*.5,-d*.5],[w*.5,-d*.5],[w*.5,d*.5],[-w*.5,d*.5]].map(([a,b])=>{
   const [q,r]=roundPoint(x,z,angle,u+a,v+b);return [q,y+h,r];
  });
  bat.trim.quad(...p,capNormal,null,c);
 };
 if(drain){
  face(0,0,.66,.307,.020,C(0x5c5e54));
  face(0,0,.58,.228,.025,black);
  for(let i=0;i<8;i++)face((i-3.5)*.071,0,.026,.226,.028,slate);
 }else{
  const a=[],r=.29;
  for(let j=0;j<12;j++)a.push([x+Math.cos(j/12*tau)*r,z+Math.sin(j/12*tau)*r]);
  polygon(bat.trim,[a],y+.027,slate);
  for(let j=0;j<7;j++)face(0,(j-3)*.071,2*Math.sqrt(r*r-((j-3)*.071)**2)*.84,.012,.034,black);
 }
}
export function farragutFence(bat,points,height){
 // Approximate the NPS-catalogued low stone wall, pilasters and iron pickets.
 const stone=C(0x9b8d7b),red=C(0x734c3f);
 for(let i=0;i<points.length-1;i++){
  const [a,b]=[points[i],points[i+1]],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),angle=Math.atan2(dz,dx);
  if(l<2)continue;
  const intervals=Math.max(1,Math.round(l/5.66)),span=l/intervals;
  const xyz=t=>{const x=a[0]+dx*t,z=a[1]+dz*t;return [x,height(x,z),z]};
  for(let k=0;k<intervals;k++){
   const [x,y,z]=xyz((k+.5)/intervals);
   addBox(bat.trim,x,y,z,span+.12,.39,.32,stone,angle);
   addBox(bat.trim,x,y+.37,z,span+.12,.11,.43,stone.clone().multiplyScalar(1.09),angle);
   for(const h of [.78,1.48])addBox(bat.trim,x,y+h,z,span,.035,.038,iron,angle);
   const bars=Math.floor(span/.214);
   for(let q=0;q<bars;q++){
    const [u,v,w]=xyz((k+(q+.5)/bars)/intervals);
    addBox(bat.trim,u,v+.473,w,.026,1.12+(q%2)*.09,.024,iron,angle);
   }
   const [p,q,r]=xyz(k/intervals);
   addBox(bat.trim,p,q,r,.58,1.83,.61,red,angle);
   addBox(bat.trim,p,q+1.78,r,.66,.16,.67,stone,angle);
  }
 }
}
