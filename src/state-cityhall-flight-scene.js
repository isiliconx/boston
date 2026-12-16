import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';
import {buildCityHallFare} from './state-cityhall-fare-scene.js';
import {buildCityHallStreetScene} from './state-cityhall-street-scene.js';
import {CITY_HALL_STREET as S} from './state-cityhall-street.js';
import {
 STATE_CITYHALL_FLIGHT as F,cityHallBeltHeight as beltY,cityHallBeltPhase as phase,
 cityHallEscalatorStep as tread,cityHallStepCount as count,makeCityHallFlightMotion
} from './state-cityhall-flight.js';

export function cityHallSurface(kind,wall=false){
 const c=document.createElement('canvas'),b=document.createElement('canvas');c.width=b.width=1024;c.height=b.height=512;
 const a=c.getContext('2d'),u=b.getContext('2d'),r=stateNoise(kind==='brick'?1055371:2761);
 const palettes={brick:[92,63,51],gray:[124,125,119],cream:[184,185,177],charcoal:[60,59,54],orange:[134,49,25]};
 const base=palettes[kind]; const d=2.6;
 const css=col=>'rgb('+col.map(Math.round).join(',')+')';
 a.fillStyle=css(base.map(n=>n*.66));a.fillRect(0,0,1024,512);
 u.fillStyle='#333';u.fillRect(0,0,1024,512);
 const cw=kind==='brick'&&wall?72:kind==='orange'?38:kind==='brick'?92:122,ch=kind==='brick'&&wall?124:kind==='orange'?62:kind==='brick'?48:62;
 const nx=Math.ceil(1024/cw),ny=Math.ceil(512/ch),w=1024/nx,h=512/ny;
 for(let j=0;j<ny;j++)for(let i=-1;i<nx;i++){
  const x=(i+(kind==='brick'&&!wall&&j%2?.5:0))*w,y=j*h;const shade=(r()-.5)*(kind==='brick'?22:18);
  const color=base.map((a,k)=>a+shade*(1+.10*k)+(r()-.5)*5);
  for(const dx of [0,1024]){
   const g=a.createLinearGradient(x,y,x,y+h);g.addColorStop(0,css(color.map(v=>v+13)));g.addColorStop(.16,css(color));g.addColorStop(1,css(color.map(v=>v-6)));
   a.fillStyle=g;a.fillRect(x+d+dx,y+d,w-2*d,h-2*d);
   const f=u.createLinearGradient(x,y,x,y+h);f.addColorStop(0,'#777');f.addColorStop(.08,'#c5c5c5');f.addColorStop(.91,'#b7b7b7');f.addColorStop(1,'#777');
   u.fillStyle=f;u.fillRect(x+d+dx,y+d,w-2*d,h-2*d);
  }
 }
 for(let i=0;i<23000;i++){
  const x=r()*1024,y=r()*512,s=.3+r()*3;
  a.fillStyle=i%2?'rgba(218,197,166,.085)':'rgba(18,13,11,.15)';a.fillRect(x,y,s,s*(r()+.22));
  if(i%3===0){u.fillStyle=i%7?'rgba(4,3,3,.09)':'rgba(250,250,250,.13)';u.fillRect(x,y,s,s*.8);}
 }
 for(let i=0;i<122;i++){
  const x=r()*1024,y=r()*512,l=r()*59+1;
  const g=a.createRadialGradient(x,y,0,x,y,l);
  g.addColorStop(0,i%3?'rgba(30,28,26,.17)':'rgba(192,184,171,.125)');g.addColorStop(1,'rgba(45,43,40,0)');a.fillStyle=g;a.fillRect(x-l,y-l,l*2,l*2);
 }
 const rep=wall?[1,1]:[1.3,1.08];
 return new T.MeshStandardMaterial({map:mapped(T,c,{repeat:rep}),bumpMap:mapped(T,b,{repeat:rep,color:false}),
  bumpScale:kind==='brick'?.008:.0055,roughness:kind==='brick'?.86:kind==='orange'?.50:.67,side:T.DoubleSide});
}
const lampMaterial=new T.MeshStandardMaterial({color:0xf0eee0,emissive:0xece8d6,emissiveIntensity:1.56,roughness:.34});
const packed=new WeakMap();
function patch(group,points,mat,repeat=[1,1],off=[0,0]){
 if(!packed.has(group))packed.set(group,new Map());
 const set=packed.get(group);if(!set.has(mat))set.set(mat,{pos:[],uv:[]});const {pos,uv}=set.get(mat);
 for(const i of [0,1,2,0,2,3]){
  const p=points[i];pos.push(...p);const q=[[0,0],[repeat[0],0],[repeat[0],repeat[1]],[0,repeat[1]]][i];uv.push(q[0]+off[0],q[1]+off[1]);
 }
}
function flushPatches(group){
 for(const [mat,{pos,uv}]of packed.get(group)||[]){
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.computeVertexNormals();
  const o=new T.Mesh(geom,mat);o.castShadow=true;o.receiveShadow=true;group.add(o);
 }
 packed.delete(group);
}
function graphic(){
 return print(T,1280,848,(g,w,h)=>{
  const r=stateNoise(7191);g.fillStyle='#cecac0';g.fillRect(0,0,w,h);
  g.fillStyle='#245a84';g.fillRect(0,0,w*.46,h*.108);g.fillStyle='#b94b23';g.fillRect(w*.46,0,w*.54,h*.108);
  g.fillStyle='#f7f2e5';g.font='600 67px Arial';g.fillText('BLUE LINE',41,69);g.fillText('ORANGE LINE',w*.482,69);
  g.fillStyle='#272625';g.font='600 64px Arial';g.fillText('↙ ALL TRAINS',40,166);
  for(let i=0;i<95;i++){
   const x=29+r()*w*.45,y=190+r()*h*.74;
   g.lineWidth=1.38;g.strokeStyle=i%4?'#979a92':'#666e72';
   g.beginPath();g.moveTo(x,y);g.lineTo(x+77*r(),y+95*(r()-.5));g.lineTo(x+104*r(),y+144*(r()-.5));g.stroke();
  }
  g.lineWidth=6;g.strokeStyle='#3d789b';g.beginPath();g.moveTo(75,481);g.lineTo(185,481);g.lineTo(308,358);g.lineTo(567,304);g.stroke();
  g.strokeStyle='#a44d35';g.beginPath();g.moveTo(58,590);g.lineTo(224,516);g.lineTo(379,459);g.lineTo(490,512);g.lineTo(604,513);g.stroke();
  g.strokeStyle='#56524c';g.lineWidth=5;g.strokeRect(3,3,w-6,h-6);g.beginPath();g.moveTo(w*.49,100);g.lineTo(w*.49,h);g.stroke();
 });
}

export function makeCityHallFlightScene({running=true,quality='medium'}={}){
 const nav=makeCityHallFlightMotion({running}),kit=landmarkKit('State · Washington Mall paid circulation',quality);
 const {group,box,rod,cyl,mat,finish}=kit;
 const fare=buildCityHallFare({group,kit}),back=F.box[2];
 const tile=cityHallSurface('brick'),wallBrick=cityHallSurface('brick',true),gray=cityHallSurface('gray',true),char=cityHallSurface('charcoal'),orange=cityHallSurface('orange');
 const steel=mat(0x8f908f,.36,.72),stainless=mat(0xb6b2a8,.30,.77),dark=mat(0x353531,.55,.36),
  rubber=mat(0x1b1c19,.81,.04),soffit=mat(0xccc8b9,.82),brown=mat(0x6d5b4d,.86),soil=mat(0x625e53,.84),
  well=mat(0xa9a89d,.78,.12),silver=mat(0x76766d,.49,.73),nosing=mat(0x9b8260,.61,.56),brass=mat(0xa88440,.67,.39);
 const shaftSheet=mat(0xa5a3a0,.73,.31);shaftSheet.side=T.DoubleSide;
 const runnerY=z=>-(F.stairRise/F.stairTread)*Math.max(0,Math.min(F.run,z));
 const [sx0,sx1]=F.stairX,[ex0,ex1]=F.beltX,[cx0,cx1]=F.combX,left=F.box[0],right=F.box[1];
 const sMid=(sx0+sx1)*.5,eMid=(ex0+ex1)*.5;
 // Corridor slab ends at the actual two flight apertures.
 const apron=(x0,x1,z0,z1,y)=>{
  box((x0+x1)/2,y-.083,(z0+z1)/2,x1-x0,.166,z1-z0,soil);
  const p=(x,z)=>[x,y+.002,z];
  patch(group,[p(x0,z0),p(x1,z0),p(x1,z1),p(x0,z1)],tile,[(x1-x0)/1.91,(z1-z0)/1.21]);
 };
 apron(left,right,back,F.beltHead,0);
 apron(left,cx0,F.beltHead,0,0);apron(cx1,right,F.beltHead,0,0);
 apron(left,cx0,F.run,F.beltToe,F.toY);apron(cx1,right,F.run,F.beltToe,F.toY);
 apron(left,right,F.beltToe,F.box[3],F.toY);
 for(const x of [left,right]){
  const full=x===right?[[back,S.connector.z1],[S.connector.z2,-.017]]:[[back,-.017]];
  for(const [a,b]of full){
   box(x+Math.sign(x)*.086,1.236,(a+b)/2,.164,2.494,b-a,brown);
   patch(group,[[x,0,a],[x,0,b],[x,2.465,b],[x,2.465,a]],wallBrick,[(b-a)*.456,1.69]);
   box(x,.053,(a+b)/2,.13,.106,b-a,steel);
  }
  if(x===right)box(x,2.367,(S.connector.z1+S.connector.z2)/2,.165,.180,S.connector.z2-S.connector.z1,steel);
 }
 box(0,1.23,back-.057,4.54,2.51,.145,brown);
 box(0,2.455,back/2,4.56,.136,-back,soffit);
 for(const [x,z]of [[1.26,-3.42],[-1.67,-.89]]){
  cyl(x,2.342,z,.062,.076,.058,steel,12);
  cyl(x,2.307,z,.05,.039,.050,dark,12);
 }
 for(let z=back+.29,i=0;z<-.18;z+=1.022,i++){
  box(0,2.339,z,4.494,.126,.098,brown);
  box(0,2.284,z,4.452,.023,.104,mat(0x4c433b,.89));
  box(-.53,2.287,z+.213,2.96,.058,.223,soffit);
  box(-.54,2.256,z+.215,2.85,.048,.114,lampMaterial);
  if(i%2){
   const q=new T.PointLight(0xe9eded,5.7,5.3,1.73);q.position.set(-.22,2.173,z+.23);group.add(q);
  }
 }
 for(const x of [left+.064,right-.064])for(let i=0;i<3;i++){
  rod([x+(i-1)*.026,2.29,back+.03],[x+(i-1)*.026,2.29,-.08],.011,steel,6);
 }
 const a=new T.Mesh(new T.PlaneGeometry(1.821,1.208),graphic());a.position.set(left+.044,1.498,-1.985);a.rotation.y=Math.PI/2;a.material.side=T.FrontSide;group.add(a);
 box(left+.014,1.495,-1.984,.037,1.232,1.848,steel);
 // Deep shaft walls, polished kerbs, reflector bars and exposed conduits
 // follow the full elevation drop, so no single front face pops in.
 for(const s of [-1,1]){
  const x=s<0?left:right;
  patch(group,[[x,-.15,-.024],[x,F.toY-.15,F.run],[x,F.toY+2.63,F.run],[x,2.63,-.024]],gray,[4.8,1.28]);
  patch(group,[[x-.006*s,F.toY,F.run],[x-.006*s,F.toY,F.box[3]],[x-.006*s,F.toY+2.58,F.box[3]],[x-.006*s,F.toY+2.58,F.run]],gray,[1.7,1.3]);
  rod([x-.068*s,2.417,.09],[x-.068*s,F.toY+2.417,F.run-.08],.012,steel,6);
 }
 patch(group,[[left,F.toY,F.box[3]],[right,F.toY,F.box[3]],[right,F.toY+2.58,F.box[3]],[left,F.toY+2.58,F.box[3]]],gray,[1.4,1.26]);
 patch(group,[[left,2.55,-.02],[right,2.55,-.02],[right,F.toY+2.55,F.run],[left,F.toY+2.55,F.run]],shaftSheet);
 for(const x of [-1.63,-.06,1.58])rod([x,2.537,-.01],[x,F.toY+2.537,F.run],.006,steel,6);
 const ly=F.toY+2.493;
 patch(group,[[left,ly,F.run],[right,ly,F.run],[right,ly,F.box[3]],[left,ly,F.box[3]]],gray,[1.3,2.1]);
 for(const z of [13.51,14.58,15.67,16.74,17.55])box(0,ly-.065,z,4.442,.095,.137,well);
 for(let z=.52;z<F.run;z+=2.04){
  const y=runnerY(z)+2.29;
  box(0,y+.151,z,4.45,.075,.091,steel);
  for(const [x,w,l]of [[-1.55,.70,.136],[.64,.128,.86],[1.66,.395,.138]]){
   box(x,y-.013,z,w,.044,l,lampMaterial);
   box(x,y+.015,z,w+.045,.052,l+.047,well);
  }
  const q=new T.PointLight(0xe8e9e6,9.35,6.2,1.82);q.position.set(.16,y-.18,z+.12);group.add(q);
 }
 for(const x of [-1.95,1.2]){
  box(x,F.toY+2.375,15.49,1.327,.073,.171,lampMaterial);
  const q=new T.PointLight(0xffedda,13.3,6.15,1.77);q.position.set(x,F.toY+2.21,15.29);group.add(q);
 }
 // Closed underside and edge gaps below the fixed treads. Each stair
 // stays in its own spot and has a brushed contrasting anti-slip nosing.
 patch(group,[[sx0,-.25,0],[sx1,-.25,0],[sx1,F.toY-.25,F.run],[sx0,F.toY-.25,F.run]],char,[1.0,5.8]);
 for(let j=0;j<F.lower.risers;j++){
  const z=(j+.5)*F.stairTread,y=-(j+1)*F.stairRise;
  box(sMid,y-.087,z,sx1-sx0,.172,F.stairTread+.0004,char);
  box(sMid,y+.006,z-F.stairTread*.5+.015,sx1-sx0-.06,.012,.046,nosing);
  for(let g=0;g<3;g++)box(sMid,y+.013,z-F.stairTread*.5+.011+g*.014,sx1-sx0-.065,.006,.0048,dark);
 }
 const dividerTop=z=>runnerY(z)+.94+.15*Math.exp(-z*z/1.4);
 for(const x of [sx1+.009,cx0-.006]){
  patch(group,[[x,-.24,-.018],[x,F.toY-.19,F.run],[x,dividerTop(F.run),F.run],[x,dividerTop(0),-.018]],orange,[5.2,1.1]);
 }
 patch(group,[[sx1,0,-.023],[cx0,0,-.023],[cx0,dividerTop(0),-.023],[sx1,dividerTop(0),-.023]],orange,[.39,.95]);
 patch(group,[[sx1,F.toY,F.run],[cx0,F.toY,F.run],[cx0,dividerTop(F.run),F.run],[sx1,dividerTop(F.run),F.run]],orange,[.39,.95]);
 for(let z=0;z<F.run;z+=.22){
  const end=Math.min(F.run,z+.22);
  patch(group,[[sx1,dividerTop(z),z],[cx0,dividerTop(z),z],[cx0,dividerTop(end),end],[sx1,dividerTop(end),end]],orange,[.41,.15]);
 }
 function rail(x,planeHeight,y,color,r){
  let prev=[x,planeHeight(0)+y,0];
  for(let z=.25;z<=F.run+1e-6;z+=.25){
   const now=[x,planeHeight(z)+y,z];rod(prev,now,r,color,8);prev=now;
  }
 }
 for(const x of [sx0+.08,sx1-.05]){
  rail(x,runnerY,.84,dark,.022);
  for(let z=.28;z<F.run;z+=1.04){
   const y=runnerY(z)+.77;
   rod([x+(x< -1?-.063:.038),y,z],[x,y+.07,z],.013,steel,6);
  }
 }
 // Machine housing and moving escalator steps are independently batched.
 for(const x of [cx0,cx1]){
  let last=[x,beltY(F.beltHead)+.91,F.beltHead];
  for(let z=F.beltHead;z<F.beltToe;z+=.135){
   const z1=Math.min(F.beltToe,z+.135),u=beltY(z),v=beltY(z1);
   const soft=Math.min(1,(z-F.beltHead)/.35,(F.beltToe-z)/.35),top=.87+.07*Math.max(0,soft);
   patch(group,[[x,u-.085,z],[x,v-.085,z1],[x,v+top,z1],[x,u+top,z]],steel);
   const here=[x,v+top+.012,z1];rod(last,here,.029,rubber,8);last=here;
  }
 }
 const deck=mat(0x2f3433,.76,.38);
 patch(group,[[cx0,-.223,F.beltHead],[cx1,-.223,F.beltHead],[cx1,F.toY-.235,F.beltToe],[cx0,F.toY-.235,F.beltToe]],deck,[1,1]);
 patch(group,[[cx1,-.019,0],[right,-.019,0],[right,F.toY-.02,F.run],[cx1,F.toY-.02,F.run]],well,[1,1]);
 for(const [z,y]of [[F.beltHead,0],[F.beltToe,F.toY]]){
  box(eMid,y-.018,z,cx1-cx0,.038,.144,steel);
  box(eMid,y+.005,z,cx1-cx0-.105,.012,.054,brass);
  for(let i=0;i<33;i++)box(ex0+(i+.5)*(ex1-ex0)/33,y+.008,z,.009,.019,.074,stainless);
 }
 if(!running)for(const [i,z]of nav.closureZ.entries()){
  const y=i?F.toY:0;
  for(const x of [cx0+.047,cx1-.047]){
   box(x,y+.042,z,.205,.081,.22,silver);
   cyl(x,y+.517,z,.023,.029,1.02,steel,14);
  }
  for(const dy of [.62,.932])rod([cx0+.047,y+dy,z],[cx1-.047,y+dy,z],.021,brass,8);
  box(eMid,y+.76,z,.448,.25,.039,brass);
 }
 buildCityHallStreetScene({kit,materials:{tile,wallBrick,gray,char},patch,steel,soil,soffit});
 flushPatches(group);finish();
 const stepMat=mat(0x5c5c53,.55,.58),stepRib=mat(0x2d302d,.42,.72),stepEdge=mat(0xb18f4f,.57,.53);
 const boxGeo=new T.BoxGeometry(1,1,1),base=new T.InstancedMesh(boxGeo,stepMat,count),lines=new T.InstancedMesh(boxGeo,stepRib,count*19),trim=new T.InstancedMesh(boxGeo,stepEdge,count*2);
 for(const o of [base,lines,trim]){o.frustumCulled=false;o.receiveShadow=true;o.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(o);}
 const m=new T.Matrix4(),p=new T.Vector3(),s=new T.Vector3(),n=new T.Quaternion();
 const piece=(o,i,x,y,z,w,h,d)=>o.setMatrixAt(i,m.compose(p.set(x,y,z),n,s.set(w,h,d)));
 function update(t,state){
  fare.update(state);
  let k=0,j=0,q=0;
  for(let i=0;i<count;i++){
   const step=tread((i-.5)*F.beltPitch-phase(t,running));if(!step)continue;
   const dz=step.z1-step.z0,len=Math.max(.0001,dz-.0025),z=(step.z0+step.z1)*.5,y=step.top;
   piece(base,k++,eMid,y-step.h*.5,z,ex1-ex0,step.h,len);
   for(let g=0;g<19;g++)piece(lines,j++,ex0+(g+.5)*(ex1-ex0)/19,y+.001,z,.014,.009,len);
   for(const x of [ex0+.014,ex1-.014])piece(trim,q++,x,y+.0005,z,.013,.007,len);
  }
  for(const [o,a]of [[base,k],[lines,j],[trim,q]]){o.count=a;o.instanceMatrix.needsUpdate=true;}
 }
 update(0);
 return {root:group,nav,fare:fare.nav,update,dispose(){disposeDistrict(group)}};
}
