import * as T from 'three';
import {addBox,groundPolygon,MeshBatch,pointIn,polygon,unpack,Y} from './city-geometry.js';
import {hash} from './city-materials.js';

// Local East/South metres sampled from spring 2025 MassGIS imagery.
// CBI and Hatch Shell authorship replaces the same survey pieces, not the park.
export const RIVERFRONT_IDS=new Set([5048,31572,31574,34008,91015722]);
const C=n=>new T.Color(n),UP=[0,1,0];
const yi=Y.water;
const local=(x,z,angle=0)=>{
 const c=Math.cos(angle),s=Math.sin(angle);
 return ([p,q])=>[x+c*p-s*q,z+s*p+c*q];
};
const lerp=(a,b,r)=>a+(b-a)*r;
function shorelineMask(data){
 const size=data.tileSize,cache=new Map();
 return (x,z)=>{
  const a=Math.floor(x/size),b=Math.floor(z/size),key=a+','+b;
  if(!cache.has(key))cache.set(key,(data.tiles[key]?.w??[]).map(r=>unpack(r,data.scale)));
  const e=x-a*size,f=z-b*size;
  return cache.get(key).some(([ring,...holes])=>pointIn(e,f,ring)&&!holes.some(h=>pointIn(e,f,h)));
 };
}
function drySite(x,z,shore,ground,radius=22){
 if(!shore(x,z)&&ground(x,z)>yi+.14)return [x,z];
 for(let r=2;r<=radius;r+=1.5)for(let j=0;j<12;j++){
  const a=j*Math.PI/6+r*.17,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r;
  if(!shore(u,v)&&ground(u,v)>yi+.22)return [u,v];
 }
 return null;
}
function deckQuad(bat,x,z,w,d,y,degree,c,uv=.34){
 const re=local(x,z,degree),p=[[-w*.5,-d*.5],[w*.5,-d*.5],[w*.5,d*.5],[-w*.5,d*.5]].map(re);
 bat.quad(...p.map(([u,v])=>[u,y,v]),UP,p.map(([u,v])=>[u*uv,v*uv]),c);
}
const box=(b,at,u,v,y,w,h,d,c,ang=0)=>{
 const [x,z]=at([u,v]);addBox(b,x,y,z,w,h,d,C(c),ang);
};
function bench(bat,x,z,angle,ground){
 const t=local(x,z,angle),y=ground(x,z)-.033;
 for(const k of [-.71,.71])box(bat.trim,t,k,0,y,.07,.50,.45,0x3d4840,angle);
 for(let i=0;i<6;i++)box(bat.wood,t,0,-.22+i*.082,y+.44,1.89,.043,.068,0x8a7157,angle);
 for(let i=0;i<4;i++)box(bat.wood,t,0,.232,y+.52+i*.074,1.82,.052,.062,0x827261,angle);
}
function pathEdges(batch,pts,width,ground,rise,color,isWater){
 for(let i=1;i<pts.length;i++){
  const [x,z]=pts[i-1],[u,v]=pts[i],l=Math.hypot(u-x,v-z);
  const nx=(v-z)*width*.5/l,nz=(x-u)*width*.5/l,p=[
   [x+nx,z+nz],[x-nx,z-nz],[u-nx,v-nz],[u+nx,v+nz]
  ];
  // Incomplete public walk polygons must not draw flat bridges across a lagoon.
  const k=Math.ceil(l/2.66);
  for(let j=0;j<k;j++){
   const at=(side,t)=>[lerp(p[side][0],p[3-side][0],t),lerp(p[side][1],p[3-side][1],t)];
   const a=j/k,b=(j+1)/k;
   const ring=[at(0,a),at(1,a),at(1,b),at(0,b)];
   if(ring.every(([x,z])=>!isWater(x,z)))groundPolygon(batch,[ring],(a,b)=>ground(a,b)+rise,C(color),10,.219);
  }
 }
}
function riprap(batch,points,w,seed){
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[c,d]=points[i],L=Math.hypot(c-a,d-b),ang=Math.atan2(d-b,c-a);
  for(let u=0;u<L;u+=2.09){
   const t=u/L,x=lerp(a,c,t),z=lerp(b,d,t);
   for(let k=-1;k<=1;k++){
    const r=hash(i*110+Math.trunc(u*31),seed+k*49),p=hash(i*194,seed+Math.floor(u*113)+k*92);
    const x1=x+Math.sin(ang)*k*w*.337+(r-.5)*1.05,z1=z-Math.cos(ang)*k*w*.337+(p-.5)*1.08;
    const c0=C([0x716d61,0x7a7066,0x5d6157,0x867d6b,0x8f8a79][(Math.floor(r*33)+i+k+5)%5]);
    const h=.43+r*.47-(k? .24:0);
    addBox(batch,x1,yi-.003+r*.14,z1,1.14+r*1.28,h,1.08+p*1.32,c0,ang+(r-p)*.71);
   }
  }
 }
}
function dock(bat,x,z,width,length,angle,seed,walk=true){
 const at=local(x,z,angle),y=yi+.39;
 deckQuad(bat.wood,x,z,width,length,y,angle,C(0x9f8f79));
 box(bat.trim,at,0,0,y-.16,width+.10,.11,length+.093,0x595950,angle);
 for(const side of [-1,1]){
  box(bat.wood,at,side*width*.50,0,y-.11,.10,.24,length,0x65594a,angle);
  for(let j=1.65;j<length-.5;j+=6.19){
   const t=j-length*.5,v=.95+hash(j,seed)*.55;
   box(bat.trim,at,side*width*.49,t,y+.18,.142,v,.14,0x585c51,angle);
   box(bat.trim,at,side*width*.47,t+.39,y+.074,.2,.086,.12,0x676c65,angle);
  }
 }
 if(walk){
  for(let u=-length*.5+.17;u<length*.5-.14;u+=.583){
   const v=hash(seed,Math.floor(u*672)),c=C(0x6d6557).multiplyScalar(.90+v*.26);
   const [a,b]=at([0,u]);deckQuad(bat.wood,a,b,width-.024,.018+v*.013,y+.003,angle,c);
  }
 }
}
function railPanels(bat,at,u0,u1,v,y,a,kind,steps=1){
 const step=kind==='boathouse'?2.45:2.02;
 for(let u=u0;u<u1+.005;u+=step){
  box(bat.trim,at,u,v,y+.03,.07,.88,.07,0x3e4543,a);
  if(steps>1)for(let j=1;j<steps;j++)box(bat.trim,at,Math.min(u1,u+j*step/steps),v,y+.06,.024,.86,.04,0x414843,a);
 }
 const u=(u0+u1)*.5,w=u1-u0;
 for(const offset of [.15,.64])box(bat.trim,at,u,v,y+offset,w,.056,.05,0x45554a,a);
}
function hull(bat,x,z,w,len,angle,skin,seed){
 const at=local(x,z,angle),a=at([0,-len*.5]),b=at([w*.49,-len*.11]),c=at([w*.44,len*.39]),d=at([w*.27,len*.5]);
 const e=at([-w*.27,len*.5]),f=at([-w*.44,len*.39]),g=at([-w*.49,-len*.11]);
 const ring=[a,b,c,d,e,f,g],top=yi+.29+hScale(seed),base=yi-.04;
 polygon(bat.wood,[ring],top,C(0xb9b5a4),.26);
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const norm=[(b[1]-a[1])/L,.107,(a[0]-b[0])/L];
  bat.hull.quad([lerp(a[0],x,.145),base,lerp(a[1],z,.142)],[lerp(b[0],x,.145),base,lerp(b[1],z,.142)],[b[0],top,b[1]],[a[0],top,a[1]],norm,null,C(skin));
 }
 const Cx=[at([-.30,.07]),at([.30,.07]),at([.45,len*.32]),at([-.45,len*.32])];
 if(w>1.59)polygon(bat.wood,[Cx],top+.018,C(0x535952),.46);
 for(const p of [-len*.12,len*.29])box(bat.wood,at,0,p,top+.006,w*.65,.046,.27,0xc2bba2,angle);
 const mast=3.8+hash(seed,51)*1.6;
 if(len>4.45){
  box(bat.trim,at,0,-len*.13,top+.016,.062,mast,.062,0xb3b7b1,angle);
  box(bat.hull,at,0,+len*.11,top+.033,w*.36,.093,len*.33,seed%3===2?0x536d7d:0x5b6154,angle);
 }
}
const hScale=seed=>hash(seed,81)*.132;
function bankDocks(bat,isWater){
 // Cambridge's parallel docks, finger slips, and low gangways.
 for(const [x,z,w,l,q,seed] of [
  [-2286,-261,4.75,58,1.135,15],[-2221,-290,3.22,44,1.18,24],
  [-2045,-356,3.22,79,1.136,31],[-1969,-389,3.16,49,1.191,43],
  [-1850,-464,3.14,37,1.14,65],
  // The Boston public sailing quay, long side pier, and floats tucked behind the breakwater.
  [-1101,-398,3.50,38,-.386,84],[-1121,-372,4.12,25,1.10,37],
  [-1184,-387,5.68,25,.496,49],[-1168,-410,3.95,22,.514,55],
  [-1138,-184,3.26,30,-.379,95],[-1298,-91,5.12,38,.655,98]
 ])dock(bat,x,z,w,l,q,seed);
 const slips=local(-2035,-356,-.435);
 for(let i=0;i<11;i++){
  const [x,z]=slips([i*6.68-28,4.9+(i%3)*1.47]);
  dock(bat,x,z,.93,7.6+(i%3)*.39,-.435,i+65,false);
  if(i===3||i===9)continue;
  if(isWater(x+1.63,z+1.39))hull(bat,x+1.63,z+1.39,1.67+hash(i,228)*.76,5.6+hash(i,99)*.93,-.435,i===4?0x265468:0xd0cdc3,i+12);
 }
 const east=local(-1190,-393,.515);
 for(let i=0;i<10;i++){
  const s=i*3.47;
  const [a,b]=east([s-8,4.89+hash(i,62)*1.13]);
  if(isWater(a,b))hull(bat,a,b,1.44+hash(i,69)*.29,3.7+hash(i,923)*.91,2.06,([0xe1dac9,0xd8d9cf,0xdbd0b6,0x9e584e])[i%4],i+5);
 }
 riprap(bat.bank,[[-1212,-321],[-1201,-343],[-1189,-369],[-1168,-402],[-1151,-428]],6.2,19);
 riprap(bat.bank,[[-1221,-184],[-1227,-218],[-1227,-244],[-1224,-280],[-1219,-291]],6.7,85);
}
function hatch(bat,ground){
 const x=-1124.6,z=-144.8,angle=-.208,A=local(x,z,angle);
 const y=ground(x,z)-.26,R=11.53,H=12.2,D=9.2;
 const shell=(r,q,side,dy=0)=>{
  const [u,v]=A([Math.cos(q)*Math.cos(r)*R*side,-Math.sin(q)*Math.cos(r)*D*side]);
  return [u,y+Math.sin(r)*H*side+dy+.80,v];
 };
 for(let h=0;h<11;h++)for(let i=0;i<24;i++){
  const f=h/11*Math.PI*.5,g=(h+1)/11*Math.PI*.5,a=i/24*Math.PI,b=(i+1)/24*Math.PI;
  for(const [side,mat,base] of [[1,bat.trim,0xa68976],[.961,bat.wood,0x79563b]]){
   const UV=[[i*.38,h*.31],[(i+1)*.38,h*.31],[(i+1)*.38,(h+1)*.31],[i*.38,(h+1)*.31]];
   const N=[Math.cos((a+b)*.5),.41+h*.075,-Math.sin((a+b)*.5)].map(n=>n*(side===1?1:-1));
   mat.quad(shell(f,a,side),shell(f,b,side),shell(g,b,side),shell(g,a,side),N,UV,C(base).multiplyScalar(.92+.13*hash(i,h)));
  }
 }
 for(let i=0;i<22;i++){
  const r=i/22*Math.PI,a=(i+1)/22*Math.PI,
   P=(q,p)=>{const [x,z]=A([Math.cos(q)*R*p,.049]);return [x,y+.80+Math.sin(q)*H*p,z]};
  bat.trim.quad(P(r,.949),P(a,.949),P(a,1.02),P(r,1.02),[-Math.sin(angle),0,Math.cos(angle)],null,C(0xb09885));
 }
 for(const side of [-1,1]){
  box(bat.trim,A,side*12.68,-4.17,y+.09,3.16,3.91,11.9,0xa79582,angle);
  box(bat.roof,A,side*12.6,-3.85,y+3.87,3.36,.18,12.81,0x828278,angle);
  box(bat.trim,A,side*12.9,1.43,y+.13,1.39,2.48,.03,0x6c6250,angle);
  box(bat.bulbs,A,side*11.5,1.9,y+2.07,.285,.51,.273,0xab9271,angle);
 }
 for(let j=0;j<4;j++)box(bat.trim,A,0,1.45+j*.67,y+.07+(3-j)*.19,23.8+j*.46,.21,1.81,0xb29a86,angle);
 box(bat.wood,A,0,-2.24,y+.77,22.8,.17,7.98,0x7d694f,angle);
}
function boathouse(bat,ground,x,z,angle,l,w,variant){
 const y=ground(x,z)-.215,A=local(x,z,angle);
 const frame=variant?0x657969:0x788078,brick=variant?0x7c6b59:0x8b857a,col=variant?0x453e2f:0x464c47;
 box(bat.trim,A,0,0,y,w,6.25,l,brick,angle);
 box(bat.trim,A,0,0,y+3.36,w+.29,.22,l+.13,frame,angle);
 box(bat.trim,A,0,0,y+6.02,w+.42,.31,l+.44,frame,angle);
 const a=A([0,-l*.49]),b=A([0,l*.49]),roof=C(variant?0x5c6b67:0x606963);
 for(const side of [-1,1]){
  const u=A([side*(w*.50+.34),-l*.5-.42]),v=A([side*(w*.5+.34),l*.5+.42]);
  bat.roof.quad([u[0],y+6.13,u[1]],[v[0],y+6.13,v[1]],[b[0],y+7.29,b[1]],[a[0],y+7.29,a[1]],[-side*.32,1,0],null,roof);
  for(let d=-l*.5+2;d<l*.5-1.15;d+=3.1){
   box(bat.trim,A,side*(w*.5+.021),d,y+3.83,.061,1.40,2.11,0x444a45,angle);
   for(const u of [-.74,0,.74])box(bat.trim,A,side*(w*.5+.064),d+u,y+3.81,.07,1.46,.086,0xadae9b,angle);
   box(bat.trim,A,side*(w*.5+.074),d,y+4.57,.225,.088,2.23,0x98978b,angle);
   if(variant&&d%3.1<.2)continue;
   if(d<-l*.5+11||d>l*.5-7)box(bat.trim,A,side*(w*.5+.044),d,y+.31,.092,2.26,2.27,col,angle);
  }
 }
 if(!variant){
  const t=A([-w*.58,0]);
  dock(bat,t[0],t[1],1.91,l*.92,angle,27,true);
  const q=local(t[0],t[1],angle+Math.PI*.5);
  railPanels(bat,q,-l*.43,l*.43,1.07,y+.36,angle+Math.PI*.5,'boathouse',5);
 }
}
// Ramps and central arch traced from the survey/imagery. The main crossing
// is 68m, as documented in the Rosales/STV design, not a railroad structure.
function appleton(bat){
 const pts=[
  [-1020,-417,-.045],[-1019.0,-429,.46],[-1020.4,-438,.95],[-1025.4,-448,1.50],
  [-1037.5,-457.5,2.09],[-1047.7,-465.7,2.73],[-1052.1,-477.3,3.49],
  [-1051.3,-487.1,4.13],[-1048.0,-491.8,4.56],[-1045.8,-494.2,4.94],
  [-985.5,-524.3,5.74],[-980.3,-528.5,5.60],[-976.3,-535.4,5.07],
  [-973.8,-542.6,4.55],[-969.2,-548.5,4.01],[-961,-552.5,3.48],[-949.3,-552.3,2.94],[-934.9,-549.1,2.29]
 ];
 const curve=new T.CatmullRomCurve3(pts.map(([x,z,y])=>new T.Vector3(x,y,z)),false,'centripetal');
 const n=Math.ceil(curve.getLength()/2.62),r=[];
 for(let i=0;i<=n;i++){
  const t=i/n,p=curve.getPointAt(t),v=curve.getTangentAt(t);
  const l=Math.hypot(v.x,v.z),ce=[-v.z/l,v.x/l];
  r.push({p,ce,pt:(off,dy)=>[p.x+ce[0]*off,p.y+dy,p.z+ce[1]*off]});
 }
 const beam=(a,b,w,d,material,color)=>{
  const x=b[0]-a[0],z=b[2]-a[2],l=Math.hypot(x,z);
  if(l<.021)return;
  const nx=-z/l,nz=x/l;
  for(const sign of [-1,1]){
   material.quad([a[0]+nx*w*sign,a[1],a[2]+nz*w*sign],[b[0]+nx*w*sign,b[1],b[2]+nz*w*sign],
    [b[0]+nx*w*sign,b[1]+d,b[2]+nz*w*sign],[a[0]+nx*w*sign,a[1]+d,a[2]+nz*w*sign],
    [nx*sign,0,nz*sign],null,color);
  }
  material.quad([a[0]-nx*w,a[1]+d,a[2]-nz*w],[b[0]-nx*w,b[1]+d,b[2]-nz*w],
   [b[0]+nx*w,b[1]+d,b[2]+nz*w],[a[0]+nx*w,a[1]+d,a[2]+nz*w],UP,null,color);
 };
 const steel=C(0x474c46),letDiff=C(0x666a61),walk=C(0xa6a293);
 for(let i=1;i<r.length;i++){
  const a=r[i-1],b=r[i];
  bat.paving.quad(a.pt(-2.175,.028),a.pt(2.175,.028),b.pt(2.175,.028),b.pt(-2.175,.028),UP,
   [[0,(i-1)*.58],[1,(i-1)*.58],[1,i*.58],[0,i*.58]],walk);
  for(const side of [-1,1]){
   beam(a.pt(2.15*side,-.258),b.pt(2.15*side,-.258),.084,.36,bat.trim,steel);
   beam(a.pt(2.17*side,1.08),b.pt(2.17*side,1.08),.034,.055,bat.trim,steel);
   for(const h of [.21,.367,.526,.684,.843,.995])
    beam(a.pt(2.158*side,h),b.pt(2.158*side,h),.010,.019,bat.trim,letDiff);
   if(i%2===0){
    const p=b.pt(2.146*side,.036);addBox(bat.trim,p[0],p[1],p[2],.058,1.12,.070,steel);
   }
  }
 }
 const fa=[-1046.8,-493.1],fb=[-985.5,-524.3],dx=fb[0]-fa[0],dz=fb[1]-fa[1],L=Math.hypot(dx,dz),ux=-dz/L,uz=dx/L;
 const arc=(t,lift=0,off=0)=>{
  const bow=Math.max(0,1-(2*t-1)**2);
  return [lerp(fa[0],fb[0],t)+ux*off,.38+4.38*bow+.45*t+lift,lerp(fa[1],fb[1],t)+uz*off];
 };
 for(let i=1;i<=34;i++)for(const side of [-1,1]){
  const off=side*.83,t=i/34,r=(i-1)/34;
  beam(arc(r,0,off),arc(t,0,off),.151,.268,bat.trim,steel);
  if(i%2===0){
   const [x,y,z]=arc(t,.247,off);addBox(bat.trim,x,y,z,.148,Math.max(.10,lerp(4.75,5.53,t)-y),.164,steel,-.465);
  }
  beam(arc(r,.289,off),arc(t,.289,off),.096,.021,bat.trim,letDiff);
 }
 for(const [x,z,y] of [[-1046,-493,.02],[-986,-524,.42],[-1049,-463,-.54],[-1024,-446,-.29]]){
  addBox(bat.bank,x,y-.40,z,1.55,.76,1.34,C(0x858274),-.47);
  if(x<-1022&&z>-470)addBox(bat.trim,x,y+.24,z,.23,Math.max(.76,(z<-450?2.4:1.2)-y-.24),.25,C(0x596257),-.47);
 }
}
export function createRiverfront(data,ground,forest,shared){
 const group=new T.Group();group.name='Charles River shore · shell, boathouses, docks, trees';
 const isWater=shorelineMask(data);
 const bat=Object.fromEntries(['bank','roof','wood','hull','trim','bulbs','paving'].map(k=>[k,new MeshBatch()]));
 hatch(bat,ground);
 boathouse(bat,ground,-1070.7,-428.9,.292,34.8,17.3,false);
 boathouse(bat,ground,-2278.5,-281.4,1.156,38.2,13.6,true);
 bankDocks(bat,isWater);
 appleton(bat);
 // Paving bends with the real Esplanade/park, no new shoreline crossings.
 const bp=[[-1108,-327],[-1106,-291],[-1114,-258],[-1125,-233],[-1131,-200],[-1137,-182]];
 pathEdges(bat.paving,bp,3.6,ground,.162,0x9d9586,isWater);
 const lp=[[-1314,-96],[-1289,-110],[-1259,-126],[-1228,-137],[-1207,-139],[-1185,-131]];
 pathEdges(bat.paving,lp,2.27,ground,.148,0x807f72,isWater);
 for(const [x,z,q] of [[-1315,-95,-.52],[-1287,-112,-.49],[-1257,-129,-.35],[-1230,-139,-.24],[-1104,-309,-1.64],[-1119,-248,-1.29],[-1134,-198,-1.65],[-2268,-297,1.15],[-2187,-324,1.14]]){
  const p=drySite(x,z,isWater,ground,6.5);
  if(p)bench(bat,p[0],p[1],q,ground);
 }
 const conifer=[
  [-1278,-132,8.2,3.15],[-1257,-139,7.2,2.91],[-1241,-142,7.6,2.90],[-1192,-147,6.2,2.58],
  [-1100,-339,7.9,3.19],[-1098,-317,8.33,3.24],[-1118,-241,8.44,3.32],[-1126,-215,8.11,3.13],
  [-1095,-220,8.56,3.52],[-1126,-186,7.15,3.16],[-1148,-154,6.48,2.96],
  [-2311,-285,9.22,3.89],[-2363,-267,10.51,4.29],[-2260,-301,8.22,3.72],[-2141,-349,10.29,4.13],[-2109,-367,8.3,3.3],[-2001,-405,8.89,3.7]
 ].flatMap(([x,z,h,r],i)=>{
  const p=drySite(x,z,isWater,ground);
  return p?[[p[0],p[1],h,724+i*841,ground(...p),r]]:[];
 });
 forest.add(group,conifer,'mid',false);
 const hullMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.18,side:T.DoubleSide});
 const brown=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,metalness:.032});
 const mats={...shared,hull:hullMat,wood:brown};
 let triangles=0;
 for(const [key,batch] of Object.entries(bat)){
  if(!batch.size)continue;
  const mesh=new T.Mesh(batch.geometry(),mats[key]);
  triangles+=batch.size/3;mesh.receiveShadow=key!=='bulbs';group.add(mesh);
 }
 return {group,triangles,update(eye){
  group.visible=Boolean(eye&&eye.x>-4230&&eye.x<1100&&eye.z>-2520&&eye.z<1850);
 },dispose(){for(const m of group.children){if(!m.userData.sharedGeometry)m.geometry?.dispose();if(m.isInstancedMesh)m.dispose()}group.removeFromParent();hullMat.dispose();brown.dispose();}};
}
