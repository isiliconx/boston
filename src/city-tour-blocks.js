import * as T from 'three';
import {addBox,building,polygon,groundPolygon,boundsOf,unpack,lamp} from './city-geometry.js';
import {hash} from './city-materials.js';
import {addCoolidgeStreetscape} from './city-streetfront.js';

// Building IDs are the actual MassGIS survey outlines, not invented rectangular lots.
export const TOUR_BUILDING_IDS=new Set([6094,4600193,18902973,18901507,97284,97285,99811]);
const col=s=>new T.Color(s),up=[0,1,0];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const m=(x,y,t)=>x+(y-x)*t;
function roofPrint(data,key,id){
 const record=data.tiles[key]?.b?.find(r=>r[3]===id);
 if(!record)return null;
 const [x,z]=key.split(',').map(n=>Number(n)*data.tileSize);
 return {h:record[0]/data.scale,shape:unpack(record[4],data.scale).map(r=>r.map(([a,b])=>[a+x,b+z]))};
}
function clip(ring,x,sign){
 const out=[];
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],c=(a[0]-x)*sign,d=(b[0]-x)*sign;
  if(c<=0)out.push(a);
  if(c*d<0)out.push([x,m(a[1],b[1],c/(c-d))]);
 }
 return out;
}
function prep(a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),u=dx/l,v=dz/l;
 return {l,point:(s,y,w=0)=>[a[0]+u*s-v*w,y,a[1]+v*s+u*w],n:[-v,0,u],yaw:Math.atan2(-v,u)};
}
function quad(batch,F,x0,x1,y0,y1,off,c){
 const pr=[F.point(x0,y0,off),F.point(x1,y0,off),F.point(x1,y1,off),F.point(x0,y1,off)];
 batch.quad(...pr,F.n,[[0,0],[(x1-x0)*.54,0],[(x1-x0)*.54,(y1-y0)*.67],[0,(y1-y0)*.67]],c);
}
function shell(bat,shape,y,h,c,roof,design=null){
 for(const outline of shape){
  const area=outline.reduce((sum,p,i)=>sum+p[0]*outline[(i+1)%outline.length][1]-p[1]*outline[(i+1)%outline.length][0],0);
  const ring=area>0?[...outline].reverse():outline;
  for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],f=prep(a,b);
  if(f.l<.05)continue;
  if(design)design(f,a,b);
  else quad(bat.trim,f,0,f.l,y,y+h,0,col(c).multiplyScalar(.90+.12*hash(i,6)));
  }
 }
 polygon(bat.roof,shape,y+h,col(roof),.12);
}
function plane(bat,bounds,terrain,c,key='paving',rise=.075){
 groundPolygon(bat[key],[bounds],(x,z)=>terrain(x,z)+rise,col(c),3.8);
}
function pilaster(bat,F,x,y,h,w=.52,dep=.27,c=0xb9ac99){
 const [a,b,d]=F.point(x,y+h*.5,dep*.23);
 addBox(bat.trim,a,b,d,w,h,dep,col(c),F.yaw);
}
function pointedGlass(bat,F,x,y,w,h,c=0x3d4650){
 const outline=[[x-w*.5,y],[x+w*.5,y],[x+w*.5,y+h*.57],[x+w*.41,y+h*.73],
  [x+w*.24,y+h*.88],[x,y+h],[x-w*.24,y+h*.88],[x-w*.41,y+h*.73],[x-w*.5,y+h*.57]];
 const flat=x0=>F.point(x0[0],x0[1],.014);
 const center=F.point(x,y+h*.40,.018),tint=col(c);
 for(let n=0;n<outline.length;n++){
  const a=outline[n],b=outline[(n+1)%outline.length];
  bat.trim.face(center,flat(a),flat(b),F.n,[[.5,.3],[0,0],[1,1]],tint.clone().multiplyScalar(.75+hash(n,65)*.24));
  const pad0=[x+(a[0]-x)*1.15,y+(a[1]-y)*1.067-.04],pad1=[x+(b[0]-x)*1.15,y+(b[1]-y)*1.067-.04];
  bat.trim.quad(flat(a),flat(b),flat(pad1),flat(pad0),F.n,null,col(0xc7beaa));
 }
 for(let j=-1;j<=1;j++)quad(bat.trim,F,x+j*w*.228-.034,x+j*w*.228+.034,y+.02,y+h*(j?.76:.92),.038,col(0xb6ad9d));
 for(const f of [.32,.66])quad(bat.trim,F,x-w*.49,x+w*.49,y+h*f-.036,y+h*f+.036,.048,col(0x8e887c));
}
function campusLimestone(bat,shape,y,h,id){
 shell(bat,shape,y,h,0xc5bba6,0x666f65,(F,a,b)=>{
  const variation=.92+hash(Math.floor(a[0]),Math.floor(b[1]))*.10;
  quad(bat.trim,F,0,F.l,y,y+h,0,col(0xc6bfac).multiplyScalar(variation));
  for(const [z,w,c] of [[.45,.16,0xaaa596],[1.16,.21,0xc4ba9f],[h-2.33,.32,0xaeaa9b],[h-.40,.26,0xa3a199]])
   quad(bat.trim,F,0,F.l,y+z,y+z+w,.035,col(c));
  if(F.l<2.3)return;
  const bays=Math.max(1,Math.round(F.l/3.52));
  for(let j=0;j<bays;j++){
   const s=(j+.5)*F.l/bays,width=Math.min(.88,F.l/bays*.165);
   for(let k=0;k<Math.floor((h-2.0)/3.57);k++){
    const yy=y+1.45+k*3.57;
    if((id+13*j+23*k)%17===1)continue;
    quad(bat.trim,F,s-width-.09,s+width+.09,yy-.07,yy+1.68,.023,col(0x9d9c90));
    quad(bat.trim,F,s-width,s+width,yy,yy+1.54,.029,col(k%3===2?0x48535b:0x455153));
    quad(bat.trim,F,s-.028,s+.028,yy,yy+1.53,.047,col(0x827f74));
    quad(bat.trim,F,s-width-.12,s+width+.12,yy-.092,yy-.027,.069,col(0xd0c5ad));
   }
  }
 });
}
function marsh(bat,terrain){
 const x=-3817.25,z=594.8,phi=.162,c=Math.cos(phi),s=Math.sin(phi),v=(u,t)=>[x+c*u-s*t,z+s*u+c*t];
 const Q=[v(-7.62,-15.85),v(7.62,-15.85),v(7.62,15.85),v(-7.62,15.85)];
 const y=terrain(x,z)-.08;
 campusLimestone(bat,[Q],y,15.8,735);
 const F=prep(Q[3],Q[2]),cx=F.l*.5;
 quad(bat.trim,F,0,F.l,y+.22,y+15.82,.075,col(0xcfcaaf));
 // Long nave ridge and monumental south gable; divisions are geometry, not a photograph.
 const g=y+20.1,a=F.point(0,y+15.6,.083),b=F.point(F.l,y+15.6,.083),mid=F.point(cx,g,.083);
 bat.trim.face(a,b,mid,F.n,[[0,0],[1,0],[.5,1]],col(0xcfc3aa));
 const back=v(0,-15.85),front=v(0,15.85);
 for(const side of [-1,1]){
  const l=v(side*7.72,-15.85),r=v(side*7.72,15.85);
  bat.roof.quad([l[0],y+15.69,l[1]],[r[0],y+15.69,r[1]],[front[0],g,front[1]],[back[0],g,back[1]],[-side*.30,1,0],null,col(0x667069));
 }
 pointedGlass(bat,F,cx,y+6.20,5.15,11.8,0x454d53);
 for(const d of [-2.46,0,2.46])pointedGlass(bat,F,cx+d,y+.182,1.54,3.64,0x2e2721);
 for(const a of [1.63,F.l-1.63]){
  pilaster(bat,F,a,y+.05,18.90,.61,.52,0xc5c1ab);
  for(const [r,h,w] of [[18.85,.92,.52],[19.65,.87,.39],[20.44,.68,.22],[21.06,.62,.11]])pilaster(bat,F,a,y+r,h,w,.44,0xc3baa6);
 }
 for(let i=0;i<5;i++){
  const loc=F.point(cx,y+.07+i*.105,-.95+i*.23);
  addBox(bat.trim,...loc,7.68-i*.11,.22,2.31-i*.34,col(0xb8ad9b),F.yaw);
 }
 // On the plaza-facing side the cathedral abuts a low pointed-arch arcade.
 const arc=prep(v(7.4,13.8),v(24.3,13.8));
 quad(bat.trim,arc,0,arc.l,y+.36,y+4.18,.046,col(0xc5bfa9));
 for(let a=1.32;a<arc.l-1;a+=2.52)pointedGlass(bat,arc,a,y+.14,1.61,2.92,0x4a4d44);
}
function buGarage(bat,terrain,R){
 const [a,b,c,d]=boundsOf(R.shape[0]),y=terrain((a+c)/2,(b+d)/2)-.08;
 shell(bat,R.shape,y,14.6,0xaaa49b,0x70736d,(F)=>{
  quad(bat.trim,F,0,F.l,y,y+14.6,0,col(0xa3988e));
  const N=Math.max(1,Math.round(F.l/4.10)),w=F.l/N;
  for(let i=0;i<N;i++){
   const a=i*w;
   quad(bat.retail,F,a+.22,a+w-.25,y+.36,y+3.21,.026,col(i%4===0?0x4b4d44:0x424947));
   if(F.n[2]<-.6){
    quad(bat.trim,F,a+.29,a+w-.23,y+3.06,y+3.30,.054,col(i%4===2?0x35534a:i%4===3?0x794940:0x666659));
    quad(bat.trim,F,a+w*.5-.043,a+w*.5+.043,y+.37,y+3.19,.034,col(0x928d7f));
   }
   for(let k=0;k<3;k++){
    const yy=y+4.93+2.79*k;
    quad(bat.trim,F,a+.32,a+w-.33,yy,yy+1.23,.022,col(k===2?0x4d514c:0x444747));
    quad(bat.trim,F,a+.30,a+w-.30,yy+1.19,yy+1.36,.042,col(0xaca799));
   }
   pilaster(bat,F,a+.06,y,14.4,.34,.24,0xa59d91);
  }
  for(const h of [3.40,4.61,7.38,10.19,13.91])quad(bat.trim,F,0,F.l,y+h,y+h+.185,.066,col(0xb6aea0));
 });
}
function miltonMill(bat,R,y,id){
 const red=id!==18902973;
 const n=id===99811?5:id===18901507?3:id===18902973?3:4,h=R.h,step=(h-.66)/n;
 shell(bat,R.shape,y,h,red?0x804a3b:0x9eaba5,red?0x514c44:0x7d8b85,(F)=>{
  if(red){
   quad(bat.bank,F,0,F.l,y,y+.89,-.002,col(0x95867b));
   quad(bat.trim,F,0,F.l,y+.89,y+h,0,col(0x895543).multiplyScalar(.83+.16*hash(Math.floor(F.l*53),58)));
  }else{
   quad(bat.trim,F,0,F.l,y,y+h*.45,0,col(0x926e59));
   quad(bat.trim,F,0,F.l,y+h*.45,y+h,0,col(0xa9b6b0));
   for(let a=.26;a<F.l;a+=.37)quad(bat.trim,F,a,Math.min(F.l,a+.039),y+h*.45,y+h-.04,.023,col(0x838f89).multiplyScalar(.82+hash(Math.floor(a*96),3)*.18));
   quad(bat.trim,F,0,F.l,y+h*.44,y+h*.47,.056,col(0x476559));
   quad(bat.trim,F,0,F.l,y+h-.14,y+h+.05,.056,col(0x4b6762));
  }
  if(F.l<2.36)return;
  const count=Math.ceil(F.l/(red?3.14:5.82)),w=F.l/count;
  for(let i=0;i<count;i++){
   const a=(i+.5)*w,L=Math.min(w*.31,red?.89:.97);
   for(let j=0;j<n;j++){
    const z=y+j*step+.97;
    if(!red&&j!==1){if(j===0&&i%7===2)quad(bat.trim,F,a-L*1.5,a+L*1.5,y+.09,z+2.08,.014,col(0x454a45));continue}
    const t=col(i%5===0?0x546164:0x454c4d);
    quad(bat.trim,F,a-L,a+L,z,z+step*.54,.03,t);
    quad(bat.trim,F,a-L-.09,a+L+.09,z-.08,z-.015,.071,col(red?0xb0a096:0x96a6a3));
    if(red){
     quad(bat.trim,F,a-L-.10,a+L+.10,z+step*.54,z+step*.66,.043,col(0x996656));
     quad(bat.trim,F,a-.034,a+.034,z,z+step*.54,.049,col(0x787e76));
    }
   }
   if(red&&i%2===0)pilaster(bat,F,a+w*.475,y+.54,h-.53,.195,.105,0x875041);
  }
  if(red)for(const [dy,c] of [[.79,0xa29684],[h-.51,0x9d705c],[h-.18,0x83503e]])quad(bat.trim,F,0,F.l,y+dy,y+dy+.107,.064,col(c));
 });
}
export function addTourArchitecture(bat,data,terrain){
 let count=0;
 const arch=roofPrint(data,'-11,1',6094);
 if(arch){
  for(const [limit,sign,h] of [[-3849,1,22.6],[-3788,-1,20.1]]){
   const q=clip(arch.shape[0],limit,sign);
   if(q.length>2){const b=boundsOf(q),y=terrain((b[0]+b[2])*.5,(b[1]+b[3])*.5)-.21;
    campusLimestone(bat,[q],y,h,6094+sign)}
  }
  marsh(bat,terrain);count++;
 }
 const g=roofPrint(data,'-11,1',4600193);
 if(g){buGarage(bat,terrain,g);count++;}
 for(const id of [18902973,18901507,97284,97285,99811]){
  const R=roofPrint(data,'-2,24',id);
  if(!R)continue;
  const b=boundsOf(R.shape[0]),y=terrain((b[0]+b[2])*.5,(b[1]+b[3])*.5)-.33;
  miltonMill(bat,R,y,id);count++;
 }
 return count;
}

// Small material patches and furniture stay clear of platform / coach geometry;
 // they do not change platform collision or the actual rail track position.
function groundStrip(batch,points,width,ground,c,rise=.075){
 for(let k=1;k<points.length;k++){
  const a=points[k-1],b=points[k],F=prep(a,b);if(F.l<.1)continue;
  const V=(t,w)=>{
   const [x,,z]=F.point(t,0,w);
   return [x,ground(x,z)+rise,z];
  };
  const pp=[V(0,-width*.5),V(0,width*.5),V(F.l,width*.5),V(F.l,-width*.5)];
  batch.quad(...pp,up,pp.map(([x,,z])=>[x*.22,z*.22]),c);
 }
}
function signpost(bat,x,y,z,h=.93,cl=0x454944){
 addBox(bat.trim,x,y+h*.49,z,.053,h,.063,col(cl));
 addBox(bat.trim,x,y+h,z,.10,.04,.10,col(cl));
}
function shelterFurniture(bat,x,y,z,q){
 for(const v of [-.77,.77]){
  const a=x+Math.cos(q)*v,b=z-Math.sin(q)*v;
  addBox(bat.trim,a,y+.24,b,.065,.49,.44,col(0x454740),q);
 }
 addBox(bat.trim,x,y+.51,z,1.92,.094,.48,col(0x776753),q);
 for(const [h,l] of [[.62,.074],[.78,.081]])
  addBox(bat.trim,x+Math.sin(q)*.18,y+h,z+Math.cos(q)*.18,1.95,l,.066,col(0x84735c),q);
}
function bushRows(bat,trees,cx,cz,count,radius,terrain,seed=7,clip=()=>true){
 for(let i=0;i<count;i++){
  const a=i*2.399963+seed,d=radius*Math.sqrt(hash(i,seed)),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d*.69;
  if(!clip(x,z))continue;
  const h=.48+hash(i,seed+3)*1.7;
  trees.push([x,z,h,seed*2088+i*387,terrain(x,z)+.053,.51+h*.13]);
 }
}
export function addTourContext(bat,path,frame,terrain){
 const slot=[],trees=[];
 const name=path.route==='Mattapan'?'Milton':path.route==='Green-B'?'Boston University Central':path.route==='Green-C'?'Coolidge Corner':null;
 const stop=name&&path.stops.find(s=>s.name===name);
 if(!stop)return {slot,trees,name};
 const center=d=>frame.point(d,-frame.spacing(d)*.5);
 const rail=(d,x)=>frame.point(d,x-frame.spacing(d)*.5);
 const {d}=stop;
 if(path.route==='Green-C'){
  addCoolidgeStreetscape(bat,trees,terrain);
  return {slot,trees,name,point:center(d)};
 }
 if(path.route==='Green-B'){
  const plaza=[[-3866,626.7],[-3798,637.7],[-3799.1,651.3],[-3868.2,640],[-3866,626.7]];
  plane(bat,plaza,terrain,0x998175);
  for(let i=0;i<=12;i++){
   const t=i/12,a=plaza[0],b=plaza[1],c=plaza[3],e=plaza[2];
   groundStrip(bat.trim,[[m(a[0],b[0],t),m(a[1],b[1],t)],[m(c[0],e[0],t),m(c[1],e[1],t)]],.031,terrain,col(0x71665f),.078);
  }
  for(const [x,z,h] of [[-3846,629,6.9],[-3800.4,635,6.6],[-3858,630,7.35],[-3821.6,622.3,7.1],[-3884,630.8,6.6],[-3922,627,7.9],[-3964,617.8,7.4],[-3960,665.2,6.52],[-3940,672.4,6.59]]){
   trees.push([x,z,h,x*z,terrain(x,z)+.12,2.80+hash(x,z)*.72]);
  }
  for(const [x,z] of [[-3847,631],[-3821.6,624],[-3800,634.3]]){
   const h=terrain(x,z);
   plane(bat,[[x-1.58,z-1.15],[x+1.58,z-.85],[x+1.52,z+1.17],[x-1.74,z+.92]],terrain,0x625a45,'grass',.097);
   addBox(bat.trim,x,h+.093,z,3.20,.16,.19,col(0x8f8170),-.162);
   bushRows(bat,trees,x,z,9,1.46,terrain,Math.floor(-x)%29);
  }
  for(const [x,z] of [[-3854,641],[-3832,646.5],[-3873,631.9],[-3968,622.7],[-3926,673.1]])shelterFurniture(bat,x,terrain(x,z)+.115,z,-.164);
  // Low bollards mark the authentic plaza approach, not the station walkway.
  for(let i=0;i<9;i++){
   const x=-3862+i*7.35,z=642.2+i*1.2;
   const h=terrain(x,z)+.08;
   addBox(bat.trim,x,h+.33,z,.19,.66,.19,col(0xa69582),-.162);
  }
  for(const side of [-1,1]){
   for(const t of [-111,-92,-68,-37,-16,3,21,49,75,105,126]){
    if((side===1&&t>-76&&t<-22)||(side===-1&&t>39&&t<79))continue;
    const at=d+t,car=rail(at,side*(15.94+.24*hash(t,55)));
    slot.push([car.x,car.z,frame(at).yaw+(side===1?0:Math.PI),Math.floor(hash(t,side*19)*15),0]);
   }
   for(const t of [-84,-29,38,94]){
    const p=rail(d+t,side*17.12),y=terrain(p.x,p.z);
    lamp(bat,p.x,y+.08,p.z,frame(d+t).yaw+(side>0?.25:Math.PI+.25),1);
   }
   for(const start of [-91,104]){
    const a0=rail(d+start,side*6.34),b0=rail(d+start+21,side*6.34);
    groundStrip(bat.grass,[[a0.x,a0.z],[b0.x,b0.z]],1.19,terrain,col(0x6d7050),.093);
    for(let j=0;j<8;j++){
     const p=rail(d+start+1.8+j*2.47,side*6.30);
     trees.push([p.x,p.z,.35+hash(j,-start)*.80,j+start*17,terrain(p.x,p.z)+.11,.23+hash(j,start)*.32]);
    }
   }
   // Worn inner-edge and parking marker paint: two carriageways remain outside the platform.
   const runs=[[-120,-81],[-73,40],[45,122]];
   for(const [a,b] of runs){
    const r=[...Array(Math.ceil((b-a)/5)+1)].map((_,i)=>rail(d+Math.min(b,a+i*5),side*7.15)).map(p=>[p.x,p.z]);
    groundStrip(bat.paint,r,.10,terrain,col(0xc6ae64),.078);
   }
   const t=-81;
   for(let i=0;i<10;i++){
    const a=rail(d+t,side*(7.2+.99*i)),b=rail(d+t+.97,side*(7.2+.99*i));
    groundStrip(bat.paint,[[a.x,a.z],[b.x,b.z]],.46,terrain,col(0xc9c5ae),.081);
   }
  }
 }else{
  // Existing Lower Mills plaza / parking and river trail. Follow actual ground
  // grade, not rail heading or a flat disk, and keep the platform ends clear.
  const lot=[[-596.5,9530.8],[-569.4,9527.4],[-559.1,9542.8],[-562.8,9567.8],[-593.8,9569.4]];
  plane(bat,lot,terrain,0x666763,'road');
  const trail=[[-625,9529.4],[-608,9528.0],[-593,9525.8],[-574.1,9521.8],[-550,9517.8],[-518.3,9508.1],[-498.7,9500.6]];
  groundStrip(bat.paving,trail,2.03,terrain,col(0xa9a69c),.10);
  const northLot=[[-630,9469],[-620,9464],[-598,9484],[-590,9498],[-617,9501],[-628,9485]];
  plane(bat,northLot,terrain,0x686862,'road');
  for(const [x0,z0,n,q] of [[-591.4,9538.9,9,.083],[-589,9563.6,8,-.135],[-623.2,9477.5,4,-.622]]){
   const u=Math.cos(q),v=Math.sin(q);
   for(let i=0;i<n;i++){
    const x=x0+i*2.83*u,z=z0+i*2.83*v;
    const p1=[x+2.20*v,z-2.20*u],p2=[x-2.20*v,z+2.20*u];
    groundStrip(bat.paint,[p1,p2],.092,terrain,col(i===0?0xc7bb8d:0xc9c2ad),.098);
    if(i<n-1&&hash(i,x0)>.43)slot.push([x+u*1.39,z+v*1.39,q+(z0>9550?0:Math.PI),Math.floor(hash(z0,i)*13),0]);
   }
  }
  for(const line of [trail.slice(1,4),[[-628,9495],[-623,9497],[-612,9499],[-601,9496]]]){
   groundStrip(bat.trim,line,.20,terrain,col(0x8c8471),.143);
  }
  for(const [x,z] of [[-591.7,9530],[-564.5,9530],[-564.9,9569],[-644,9499],[-609,9503],[-627,9512.6]])
   lamp(bat,x,terrain(x,z)+.11,z,Math.atan2(x+596,z-9518),2);
  for(const [x,z,H] of [[-548,9527,8.5],[-529,9527,8.1],[-516.1,9514,7.55],[-562,9576,7.8],[-593.8,9573,9.4],[-623,9512,7.2],[-629,9505,8.3],[-601,9498,6.4],[-636,9474,9.5],[-659,9504,8.22],[-682,9501,8.6],[-704,9499,10.1],[-662,9546,8.4]]){
   trees.push([x,z,H,x*z,terrain(x,z),H*.38]);
   bushRows(bat,trees,x,z,5,2.83,terrain,Math.trunc(-x)%37);
  }
  for(const [x,z] of [[-592,9532],[-576.3,9528],[-617.2,9509.6],[-609,9504.2],[-564.8,9566.2]]){
   signpost(bat,x,terrain(x,z)+.05,z,.90,0x626359);
  }
  // Small grass while retaining the real rounded track shoulders and painted
  // platform threshold. No protrusions on either rail or the platform.
  for(let i=0;i<138;i++){
   const sd=d-98+i*1.52,offset=(hash(i,64)-.5)*.97;
   if(Math.abs(sd-d)<17.5&&hash(i,123)<.71)continue;
   const p=rail(sd,offset),y=p.y-.24+(hash(i,7)-.5)*.074;
   for(let j=0;j<7;j++){
    const x=p.x+(hash(i,j*7)-.5)*.212,z=p.z+(hash(j*11,i)-.5)*.238;
    const h=.042+.129*hash(i+4,j);
    bat.trim.face([x-.016,y,z],[x+.017,y,z],[x+(hash(i,j)-.38)*.086,y+h,z+.042],[0,1,0],[[0,0],[1,0],[.5,1]],col(hash(i,j)>.49?0x747655:0x554f36));
   }
  }
 }
 return {slot,trees,name,point:center(d)};
}
const vehicles=[0x7f8c90,0x524444,0x687767,0xb3b2a9,0x383c42,0x676662,0x6b5860,0x584c42,0x595e66,0xc7c5bc,0x7d8179,0x93847a,0x505763,0x687782,0x43474a];
export function addTourCars(group,slots,shared,terrain){
 if(!slots.length)return;
 const colors=new T.Color(),pos=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3(),matrix=new T.Matrix4(),axis=new T.Vector3(0,1,0);
 const parts=[
  [shared.roundCar,shared.carBody,1,0,.57,0,1.77,.63,4.52,false],
  [shared.roundCar,shared.carGlass,1,0,1.015,.21,1.42,.56,2.31,false],
  [shared.roundCar,shared.carBody,1,0,1.27,.24,1.42,.136,1.97,false],
  [shared.carWheel,shared.rubber,4,0,.34,0,.63,.18,.63,true]
 ];
 for(const [geo,mat,n,x,y,z,w,h,l,tyre] of parts){
  const mesh=new T.InstancedMesh(geo,mat,slots.length*n);
  mesh.userData.sharedGeometry=true;
  mesh.name='surveyed curb parking, scenic cars';
  for(let i=0;i<slots.length;i++){
   const [C,Z,A,P]=slots[i],r=.91+hash(i,3)*.122,base=terrain(C,Z)+.066;
   for(let j=0;j<n;j++){
    const xx=x+(tyre?((j&1)?-.77:.77):0),zz=z+(tyre?((j&2)?-1.29:1.27):0);
    q.setFromAxisAngle(axis,A);
    pos.set(xx,y,zz).applyQuaternion(q).add(new T.Vector3(C,base,Z));
    if(tyre)q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI*.5));
    scale.set(w*r,h,l*r);matrix.compose(pos,q,scale);
    mesh.setMatrixAt(i*n+j,matrix);mesh.setColorAt(i*n+j,colors.setHex(tyre?0x625e58:mat===shared.carGlass?0x647274:vehicles[P]));
   }
  }
  mesh.computeBoundingSphere();mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh);
 }
}
