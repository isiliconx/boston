import * as T from 'three';
import {clamp,hash,rng} from './city-materials.js';
const UP=[0,1,0],GROUND=-.7,PAINT=-.636;
export const Y={ground:GROUND,road:-.655,paving:-.55,water:-2};
const uv0=[[0,0],[1,0],[1,1],[0,1]];
const color=n=>new T.Color(n);
const PTS=n=>{let arr=[];for(let j=0;j+1<n.length;j+=2)arr.push([n[j],n[j+1]]);return arr};
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const unpack=(poly,scale)=>poly.map(r=>PTS(r.map(x=>x/scale)));
export class MeshBatch {
 constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.f=[];}
 get size(){return this.f.length}
 vertex(v,n,t,c){this.p.push(...v);this.n.push(...n);this.u.push(...t);this.c.push(c.r,c.g,c.b);}
 face(v,w,u,n,t,c){
  let k=this.p.length/3,ns=n??UP;
  this.vertex(v,ns,t[0],c);this.vertex(w,ns,t[1],c);this.vertex(u,ns,t[2],c);
  const a=[w[0]-v[0],w[1]-v[1],w[2]-v[2]],b=[u[0]-v[0],u[1]-v[1],u[2]-v[2]];
  const forward=(a[1]*b[2]-a[2]*b[1])*ns[0]+(a[2]*b[0]-a[0]*b[2])*ns[1]+(a[0]*b[1]-a[1]*b[0])*ns[2]>0;
  this.f.push(k,k+(forward?1:2),k+(forward?2:1));
 }
 quad(a,b,c,d,n,t,cx){
  const k=this.p.length/3,ns=n??UP,uv=t??uv0;
  this.vertex(a,ns,uv[0],cx);this.vertex(b,ns,uv[1],cx);this.vertex(c,ns,uv[2],cx);this.vertex(d,ns,uv[3],cx);
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  const forward=(u[1]*v[2]-u[2]*v[1])*ns[0]+(u[2]*v[0]-u[0]*v[2])*ns[1]+(u[0]*v[1]-u[1]*v[0])*ns[2]>0;
  if(forward)this.f.push(k,k+1,k+2,k,k+2,k+3);else this.f.push(k,k+2,k+1,k,k+3,k+2);
 }
 geometry(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
  g.setIndex(this.f);g.computeBoundingSphere();return g;
 }
}
export function polygon(batch,rings,h,c,uvScale=.125){
 rings=rings.filter(r=>r.length>=3);if(!rings.length)return;
 const points=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z)));
 const triangles=T.ShapeUtils.triangulateShape(points[0],points.slice(1));
 let all=points.flat();
 for(const ids of triangles){
  const tri=ids.map(i=>all[i]);
  batch.face(...tri.map(v=>[v.x,h,v.y]),UP,tri.map(v=>[v.x*uvScale,v.y*uvScale]),c);
 }
}
export function groundPolygon(batch,rings,height,c,grid,uvScale=.125,patch=null){
 rings=rings.filter(r=>r.length>=3);if(!rings.length)return;
 const contours=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z)));
 const triangles=T.ShapeUtils.triangulateShape(contours[0],contours.slice(1));
 const all=contours.flat(), cache=new Map();
 function lift(p){
  const k=p.x+','+p.y;if(cache.has(k))return cache.get(k);
  const out=[p.x,height(p.x,p.y),p.y];cache.set(k,out);return out;
 }
 function triangle(a,b,d){
  const ab=a.distanceToSquared(b),bd=b.distanceToSquared(d),da=d.distanceToSquared(a);
  const target=patch&&Math.max(a.x,b.x,d.x)>patch.x-patch.w&&Math.min(a.x,b.x,d.x)<patch.x+patch.w&&
    Math.max(a.y,b.y,d.y)>patch.z-patch.h&&Math.min(a.y,b.y,d.y)<patch.z+patch.h?patch.grid:grid;
  if(Math.max(ab,bd,da)>target*target){
   if(ab>=bd&&ab>=da){const m=a.clone().lerp(b,.5);triangle(a,m,d);triangle(m,b,d)}
   else if(bd>=da){const m=b.clone().lerp(d,.5);triangle(a,b,m);triangle(a,m,d)}
   else {const m=d.clone().lerp(a,.5);triangle(a,b,m);triangle(m,b,d)}
   return;
  }
  const A=lift(a),B=lift(b),C=lift(d);
  const n=new T.Vector3(B[0]-A[0],B[1]-A[1],B[2]-A[2]).cross(new T.Vector3(C[0]-A[0],C[1]-A[1],C[2]-A[2])).normalize();
  if(n.y<0)n.negate();
  batch.face(A,B,C,n.toArray(),[a,b,d].map(p=>[p.x*uvScale,p.y*uvScale]),c);
 }
 for(const indices of triangles)triangle(...indices.map(i=>all[i]));
}
export function terrainGrid(batch,size,height,c,segments,uvScale=.125){
 const step=size/segments;
 for(let j=0;j<segments;j++)for(let i=0;i<segments;i++){
  const x=i*step,z=j*step,u=x+step,v=z+step;
  const a=[x,height(x,z),z],b=[u,height(u,z),z],d=[x,height(x,v),v],e=[u,height(u,v),v];
  const tex=tri=>tri.map(p=>[p[0]*uvScale,p[2]*uvScale]);
  const normal=(p,q,r)=>{
   const n=new T.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).cross(new T.Vector3(r[0]-p[0],r[1]-p[1],r[2]-p[2])).normalize();
   return (n.y<0?n.negate():n).toArray();
  };
  batch.face(a,b,d,normal(a,b,d),tex([a,b,d]),c);
  batch.face(b,e,d,normal(b,e,d),tex([b,e,d]),c);
 }
}
export function polygonArea(ring){
 let a=0;
 for(let i=0;i<ring.length;i++){let [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];a+=x*v-u*z}
 return .5*a;
}
export function pointIn(x,z,ring){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];if(((a[1]>z)!==(b[1]>z)) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
export function boundsOf(ring) {
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
 for(const [x,z] of ring){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
 return [x0,z0,x1,z1];
}
export function roadDist2(x,z,a,b){
 const ax=x-a[0],az=z-a[1],dx=b[0]-a[0],dz=b[1]-a[1];
 const t=clamp((ax*dx+az*dz)/Math.max(.00001,dx*dx+dz*dz),0,1);
 return (ax-dx*t)**2+(az-dz*t)**2;
}
function wall(batch,outline,y0,y1,c,id,style,hole=false){
 const cpo=polygonArea(outline)>0,flip=(hole===cpo)?-1:1;
 const vf=y1-y0,typical=[3.28,3.21,3.81,3.84,3.17,4.27,3.34,4.05,3.87,4.22,3.87,4.29,3.88,3.68,3.36,3.03,4.21,3.13][style]??3.5;
 const facadeY=style===14?1:Math.max(.5,Math.round(vf/typical)*.5);
 const bu=[2.71,2.96,3.24,3.18,3.22,4.0,3.15,1.68,3.75,2.76,3.61,2.54,3.2,3.13,2.64,2.44,2.29,3.45][style]??3;
 for(let k=0;k<outline.length;k++){
  const [x,z]=outline[k],[u,v]=outline[(k+1)%outline.length],dx=u-x,dz=v-z,l=Math.hypot(dx,dz);
  if(l<.06)continue;
  const n=[dz*flip/l,0,-dx*flip/l],warp=Math.max(.16,Math.round(l/bu)*.25);
  const origin=Math.floor(hash(id,k)*1409)+Math.floor(hash(id,-k-1)*4)*.25;
  batch.quad([x,y0,z],[u,y0,v],[u,y1,v],[x,y1,z],n,[[origin,0],[origin+warp,0],[origin+warp,facadeY],[origin,facadeY]],c.clone().multiplyScalar(.89+hash(id,k*287+109)*.17));
 }
}
function fascia(batch,outline,lo,hi,depth,c,minEdge=0){
 const sign=polygonArea(outline)<0?-1:1;
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  if(l<=Math.max(.25,minEdge))continue;
  const n=[sign*dz/l,0,sign*-dx/l],x=n[0]*depth,z=n[2]*depth;
  const u=[a[0]+x,hi,a[1]+z],v=[b[0]+x,hi,b[1]+z];
  batch.quad([u[0],lo,u[2]],[v[0],lo,v[2]],v,u,n,null,c);
  batch.quad([a[0],hi,a[1]],u,v,[b[0],hi,b[1]],UP,null,c.clone().multiplyScalar(1.08));
 }
}
export function addBox(batch,x,y,z,width,height,depth,c,angle=0,roofMat=batch){
 const co=Math.cos(angle),si=Math.sin(angle),hw=width*.5,hd=depth*.5;
 const r=[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([u,v])=>[x+u*co-v*si,z+u*si+v*co]);
 wall(batch,r,y,y+height,c,743,5);polygon(roofMat,[r],y+height,c);
}
function gable(batch,r,by,h,c,split) {
 let [a,b,d,e]=r;
 if(length(a,b)>length(b,d)) [a,b,d,e]=[b,d,e,a];
 const mid=(u,v)=>[(u[0]+v[0])/2,(u[1]+v[1])/2];
 const v0=mid(a,b),v1=mid(d,e);
 const at=(p,y)=>[p[0],y,p[1]], c2=c.clone().multiplyScalar(split);
 const slope=(u,v,t,j,col)=>{
  const A=at(u,by),B=at(v,by),C=at(t,by+h),D=at(j,by+h);
  const a3=new T.Vector3(...A),b3=new T.Vector3(...B),c3=new T.Vector3(...C);
  const ns=b3.sub(a3).cross(c3.sub(a3)).normalize();if(ns.y<0)ns.negate();
  batch.quad(A,B,C,D,ns.toArray(),[[0,0],[length(u,v)*.22,0],[length(u,v)*.22,1],[0,1]],col);
 };
 slope(b,d,v1,v0,c);slope(e,a,v0,v1,c2);
 for(const [u,v,t] of [[a,b,v0],[d,e,v1]]){
  const dx=v[0]-u[0],dz=v[1]-u[1],l=Math.hypot(dx,dz);
  batch.face(at(u,by),at(v,by),at(t,by+h),[dz/l,0,-dx/l],[[0,0],[1,0],[.5,1]],c2);
 }
}
function hipped(batch,ring,y,rise,c){
 const [x,z]=ring.reduce(([x,z],v)=>[x+v[0]/ring.length,z+v[1]/ring.length],[0,0]);
 if(!pointIn(x,z,ring))return false;
 let sign=0;
 for(let j=0;j<ring.length;j++){
  const a=ring[j],b=ring[(j+1)%ring.length],d=ring[(j+2)%ring.length],k=Math.sign((b[0]-a[0])*(d[1]-b[1])-(b[1]-a[1])*(d[0]-b[0]));
  if(k&&sign&&k!==sign)return false;
  if(k)sign=k;
 }
 const apex=[x,y+rise,z];
 for(let j=0;j<ring.length;j++){
  const a=ring[j],b=ring[(j+1)%ring.length];
  const A=[a[0],y,a[1]],B=[b[0],y,b[1]];
  const n=new T.Vector3(B[0]-A[0],0,B[2]-A[2]).cross(new T.Vector3(apex[0]-A[0],rise,apex[2]-A[2])).normalize();
  if(n.y<0)n.negate();
  batch.face(A,B,apex,n.toArray(),[[a[0]*.14,a[1]*.14],[b[0]*.14,b[1]*.14],[x*.14,z*.14]],c);
 }
 return true;
}
const FACADE_COL=[0xe0c7b4,0xf2d4c2,0xe9e2d1,0xd3dfe4,0xe8e4d7,0xdad4cb,0xd7d1c2,0xd4d7c4,0xe1e5df,0xd2dce5,0xc3d0d6,0xdcd9cd,0xe1dcd1,0xdde1d7,0xf3e0d3,0xe8d9b8,0xf1dfd3,0xf7f1e3];
const ROOFS=[0xa89b93,0xa69990,0xb3a99f,0x9ea8a5,0x99928a,0xabb1ad,0x9da09d,0xa9a8a0,0xa8afac,0x95a5b0,0x626b73,0x8d9096,0x99968e,0x94a29c,0x9d9288,0x87837b,0x9e9890,0xb0aeaa];
// Roofprint IDs checked against the NPS district's parcel map, captions and
// images (NRHP 16000409); classification is not inferred by height here.
const HARMON=new Set([49349,49350,49351,49352]);
const AVONDALE=new Set([49179,49180]);
const SMALL_RETAIL=new Set([49783,49784,49367,49368,49369,49370,43957,44015,44017,44027,119060]);
const ROW_MASONRY=new Set([49785,49786,49787,49788,49789,49790,49791,49792,49109,49110,49111,49112,49113,49114,48992,48993,48994,48995,48996,48997,48998,48999,49011]);
function windowFamily(style,id,h){
 const spotlight={27087:10,31499:11,32616:12,127440:10,91014215:13,91014128:11,91014269:13};
 if(spotlight[id]!==undefined)return spotlight[id];
 if(id===44210)return 14;
 if(HARMON.has(id))return 1;
 if(AVONDALE.has(id))return 2;
 if(SMALL_RETAIL.has(id))return hash(id,55)>.63?2:1;
 if(ROW_MASONRY.has(id))return hash(id,36)>.35?1:0;
 const t=hash(id,125);
 if(style===3){
  if(t<.23)return 3;
  if(t<.46)return 7;
  if(t<.71)return 8;
  return 9;
 }
 if(style===2&&h>31&&t>.72)return t>.90?8:3;
 return style;
}
function slotInRoof(poly,x,z,w,d,theta){
 const co=Math.cos(theta),si=Math.sin(theta);
 const offsets=[[-w*.55,-d*.55],[w*.55,-d*.55],[-w*.55,d*.55],[w*.55,d*.55]];
 return offsets.every(([i,j])=>{
  const u=x+i*co-j*si,v=z+i*si+j*co;
  return pointIn(u,v,poly[0])&&!poly.slice(1).some(r=>pointIn(u,v,r));
 });
}
function roofFurniture(bat,poly,h,title,area,id,r,visible){
 const rr=poly[0], [minX,minZ,maxX,maxZ]=boundsOf(rr);
 let longest=0,axis=0;
 for(let i=0;i<rr.length;i++){
  const a=rr[i],b=rr[(i+1)%rr.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  if(l>longest){longest=l;axis=Math.atan2(dz,dx)}
 }
 const w=Math.min(title==='offices'?11.4:7.6,Math.max(1.25,(maxX-minX)*(.12+r()*.08)));
 const d=Math.min(title==='offices'?8.9:5.2,Math.max(1.3,(maxZ-minZ)*(.13+r()*.11)));
 const per=visible?area>950?3:area>260?2:1:1;
 const palette=[0x8c9493,0x717978,0xaea89c,0x737c81,0xa5a89e];
 for(let i=0;i<per;i++){
  let x=(minX+maxX)*.5,z=(minZ+maxZ)*.5,ok=false;
  for(let t=0;t<7;t++){
   if(i===0&&t===0){x=(minX+maxX)*.5;z=(minZ+maxZ)*.5;}
   else{x=minX+(maxX-minX)*(.23+r()*.54);z=minZ+(maxZ-minZ)*(.23+r()*.54)}
   if(slotInRoof(poly,x,z,w,d,axis)){ok=true;break;}
  }
  if(!ok)continue;
  const px=Math.cos(axis),pz=Math.sin(axis);
  const tall=title==='offices'&&i===0;
  const yTall=tall?(visible?1.15+r()*1.50:.85+r()*1.00):.48+r()*.71;
  const c=color(palette[Math.floor(r()*palette.length)]);
  addBox(bat.trim,x,h-.025,z,w,yTall,d,c,axis,bat.roof);
  if(visible||tall){
   addBox(bat.trim,x,h+yTall,z,w+.22,.12,d+.20,c.clone().multiplyScalar(.77),axis);
   if(tall&&visible){
    const vent=w*.24;
    addBox(bat.trim,x+px*vent,h+yTall+.12,z+pz*vent,w*.40,.28+r()*.58,d*.39,color(0x5d6361),axis);
    if(r()<.62){
     addBox(bat.trim,x-px*vent,h+yTall,z-pz*vent,.49,1.31+r()*1.45,.47,color(0x9da6a3),axis);
    }
   }
  }
 }
}
function masonryDetail(bat,outline,base,top,id,shade){
 const sign=polygonArea(outline)<0?-1:1;
 const c=color(0xb2a390).multiplyScalar(shade),feet=color(0x888178).multiplyScalar(shade*.82);
 fascia(bat.trim,outline,base,base+.42,.095,feet);
 fascia(bat.trim,outline,top-.37,top-.12,.25,c,.62);
 if(top-base>12)fascia(bat.trim,outline,top-.97,top-.82,.16,c.clone().multiplyScalar(.84),1.1);
 for(let k=0;k<outline.length;k++){
  const a=outline[k],b=outline[(k+1)%outline.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  if(l<10||l>90||hash(id,k+400)<.29)continue;
  const nx=sign*dz/l,nz=-sign*dx/l,theta=Math.atan2(dz,dx);
  const count=Math.min(4,Math.floor(l/7.8)),width=hash(id,k+901)>.6?.43:.29;
  for(let j=0;j<=count;j++){
   const t=j===0?.42/l:j===count?1-.42/l:j/count;
   const x=a[0]+dx*t+nx*.065,z=a[1]+dz*t+nz*.065;
   addBox(bat.trim,x,base+.43,z,width,top-base-1.42,.24,c.clone().multiplyScalar(.88+hash(id+k,j)*.16),theta);
  }
 }
}
function cornerOfficeLights(bat,ring,y,h,id){
 if(!bat.towerlight)return;
 const sign=polygonArea(ring)<0?-1:1;
 const offsets=id===27087?[.20,.34,.42,.56,.69,.78,.87,.915,.965]:[.188,.325,.46,.68,.81,.928];
 for(let i=0;i<ring.length;i++){
  const [a,b]=[ring[i],ring[(i+1)%ring.length]],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  if(l<11.5)continue;
  const n=[dz*sign/l,0,-dx*sign/l];
  for(let j=0;j<offsets.length;j++){
   const floor=offsets[j],light=.6+.30*hash(id,i+j*837);
   const s=.04+hash(id+i,j*83)*.61,e=Math.min(.97,s+.12+hash(i+j*82,id)*.56);
   const x=a[0]+dx*s+n[0]*.068,z=a[1]+dz*s+n[2]*.068,u=a[0]+dx*e+n[0]*.068,v=a[1]+dz*e+n[2]*.068;
   const low=y+floor*(h-y),top=low+.34+hash(id+j,i)*.47;
   for(let k=0;k<Math.max(1,(e-s)*l/1.34);k++){
    if(hash(k+j*37,id+i)>.72&&j%4!==1)continue;
    const count=Math.max(1,Math.ceil((e-s)*l/1.34)),t0=(k+.11)/count,t1=Math.min(1,(k+.76)/count);
    const o=x+(u-x)*t0,q=z+(v-z)*t0,r=x+(u-x)*t1,w=z+(v-z)*t1;
    bat.towerlight.quad([o,low,q],[r,low,w],[r,top,w],[o,top,q],n,null,color(j%5===1?0xbfc7ce:0xe9ddbf).multiplyScalar(light));
   }
  }
 }
}
function storefront(bat,ring,y,top,id,front,historic=false){
 const sign=polygonArea(ring)<0?-1:1;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  const ux=dx/l,uz=dz/l,n=[uz*sign,0,-ux*sign];
  if(l<(historic?2.7:5.15)||l>108||!front((a[0]+b[0])*.5,(a[1]+b[1])*.5,ux,uz,n[0],n[2]))continue;
  const c=color(0xede7d6).multiplyScalar(.83+hash(id,i)*.17),angle=Math.atan2(dz,dx),h=Math.min(3.8,top-y-.31);
  if(h<2.3)continue;
  const bands=historic?color(0x566356):color([0x585751,0x736b58,0x525850,0x514740][(id+i)%4]);
  const x=(f,depth=.045)=>a[0]+dx*f+n[0]*depth,z=(f,depth=.045)=>a[1]+dz*f+n[2]*depth;
  const margin=Math.min(.10,.25/l),count=Math.max(1,Math.min(14,Math.round(l/(historic?4.25:4.03)))),bay=(1-margin*2)/count;
  const block=(f,lo,w,h,dep,at,b=bands)=>addBox(bat.trim,x(f,at),y+lo,z(f,at),w,h,dep,b,angle);
  for(let j=0;j<count;j++){
   const s=margin+j*bay,t=s+bay,m=(s+t)*.5;
   const u=(Math.floor(hash(id+i,j+7191)*8)+.014)/8,v=u+.1215;
   bat.retail.quad([x(s),y+.05,z(s)],[x(t),y+.05,z(t)],[x(t),y+h,z(t)],[x(s),y+h,z(s)],n,[[u,0],[v,0],[v,1],[u,1]],c);
   block(s,.015,.106,h+.08,.28,.13);block(t,.015,.106,h+.08,.28,.13);
   if(j===0||j===count-1||hash(id+i,j*19)<.46)block(m,.02,l*bay,.27,.24,.13,bands.clone().multiplyScalar(.8));
   if(hash(id+i,j*19)>.73&&l*bay>2.4&&h>3.0){
    const width=bay*.94,depth=.78+.30*hash(i,id+j),lip=y+h-.68,canopy=y+h-.19;
    const aa=[x(m-width*.5,.07),canopy,z(m-width*.5,.07)],bb=[x(m+width*.5,.07),canopy,z(m+width*.5,.07)];
    const cc=[x(m+width*.5,depth),lip,z(m+width*.5,depth)],dd=[x(m-width*.5,depth),lip,z(m-width*.5,depth)];
    const canvas=color([0x713f35,0x595d40,0x394c4a,0x64554b,0x4e4a39][(id+i+j)%5]);
    bat.trim.quad(aa,bb,cc,dd,[n[0]*.55,.83,n[2]*.55],null,canvas);
    bat.trim.quad(dd,cc,[cc[0],lip-.18,cc[2]],[dd[0],lip-.18,dd[2]],n,null,canvas.clone().multiplyScalar(.75));
    bat.trim.quad(aa,bb,cc,dd,[-n[0]*.55,-.83,-n[2]*.55],null,canvas.clone().multiplyScalar(.66));
   }
  }
  block(.5,h-.058,l*(1-margin*2)+.19,.14,.31,.12);
  block(.5,h+.101,l*(1-margin*2)+.25,.085,.40,.14,bands.clone().multiplyScalar(1.15));
 }
}
function historicDetail(bat,ring,y,top,id,front){
 const limestone=color(0xb6a696),copper=color(0x788472);
 if(id===44210){
  fascia(bat.trim,ring,y,y+1.2,.10,color(0x8f8171),1.4);
  for(const dy of [1.21,1.52,5.35,5.54,10.77,11.03])if(y+dy<top-.6)
   fascia(bat.trim,ring,y+dy,y+dy+(.12+(dy<1.6?.07:0)),dy>10?.16:.091,limestone,1.45);
  fascia(bat.trim,ring,top-.56,top-.29,.30,limestone.clone().multiplyScalar(.76),1.8);
  fascia(bat.trim,ring,top-.24,top+.02,.41,limestone,1.8);
  return;
 }
 const harmon=HARMON.has(id);
 if(!harmon&&!AVONDALE.has(id))return;
 fascia(bat.trim,ring,top-.405,top-.185,.28,harmon?copper:limestone,1.1);
 fascia(bat.trim,ring,top-.172,top-.05,.37,(harmon?copper:limestone).clone().multiplyScalar(1.10),1.1);
 if(harmon){
  const sign=polygonArea(ring)<0?-1:1;
  for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   if(len<1.5||len>8||!front?.((a[0]+b[0])*.5,(a[1]+b[1])*.5,dx/len,dz/len,sign*dz/len,-sign*dx/len))continue;
   const nx=sign*dz/len,nz=-sign*dx/len,n=[nx,0,nz],frameC=color(0x819a82);
   bat['f2'].quad([a[0]+nx*.062,y+4.05,a[1]+nz*.062],[b[0]+nx*.062,y+4.05,b[1]+nz*.062],
    [b[0]+nx*.062,top-.31,b[1]+nz*.062],[a[0]+nx*.062,top-.31,a[1]+nz*.062],
    n,[[18,0],[18+Math.max(.25,Math.round(len/1.77)*.25),0],[18+Math.max(.25,Math.round(len/1.77)*.25),1],[18,1]],frameC);
  }
 }else{
  fascia(bat.trim,ring,y+.92,y+1.1,.11,limestone,2.0);
 }
}
export function building(bat,poly,height,style,id,level='near',base=GROUND,roofRise=0,ornament=false,stoneArchive=false,front=null){
 if(!poly.length||poly[0].length<3)return;
 const ring=poly[0],r=rng(id+332),area=Math.abs(polygonArea(ring));
 if(area<8)return;
 if(stoneArchive){
  const c=color(0xbfb6a7).multiplyScalar(.90+r()*.12);
  for(let k=0;k<poly.length;k++)wall(bat.trim,poly[k],base,base+height,c,id,2,k>0);
  polygon(bat.roof,poly,base+height,color(0x627271),.15);
  if(level!=='terrain')fascia(bat.trim,ring,base+height-.37,base+height-.11,.20,c,1.05);
  return;
 }
 style=windowFamily(style,id,height);
 const modern=style!==14&&(style===3||style>=7),masonry=style<3||style===14;
 const y=base,h=y+(id===32616?Math.min(height,158.45):id===31499?Math.min(height,223.15):height),shade=.74+r()*.27;
 const facet=color(FACADE_COL[style]).multiplyScalar(shade);
 const age=hash(id,47);
 if(masonry&&style!==14&&age>.55)facet.lerp(color(0xcbaf9e),.15+age*.26);
 if(style===4)facet.lerp(color([0xa5a698,0xdfd6c1,0xa9b3bb,0xd6ccbb,0xb9b0a2,0x9fa693][Math.floor(age*6)]),.31+age*.14);
 const roofC=color(ROOFS[style]).multiplyScalar(.64+r()*.36);
 let gabled=false;
 if(level==='near'&&(style===4||roofRise>1.2)&&ring.length===4&&height<34&&area>36&&area<450&&Math.abs(length(ring[0],ring[1])-length(ring[2],ring[3]))<4){
  gabled=true;const rise=roofRise>1.1?Math.min(roofRise,height*.52):Math.min(2.3,Math.sqrt(area)*.13);
  for(let k=0;k<poly.length;k++)wall(bat['f'+style],poly[k],y,h-rise,facet,id,style,k>0);
  gable(bat.roof,ring,h-rise,rise,roofC,.86);
 }else if(level==='near'&&roofRise>.9&&roofRise<height*.62&&roofRise>height*.09&&poly.length===1&&ring.length<12&&hipped(bat.roof,ring,h-roofRise,roofRise,roofC)){
  gabled=true;wall(bat['f'+style],ring,y,h-roofRise,facet,id,style);
 }else{
  for(let k=0;k<poly.length;k++)wall(bat['f'+style],poly[k],y,h,facet,id,style,k>0);
  polygon(bat.roof,poly,h,roofC,.13);
 }
 const near=level==='near',mid=level==='mid',far=level==='far';
 if(!gabled&&(near&&height>5.3||mid&&area>420&&height>18||far&&area>630&&height>62)&&height>4.1){
  const trim=masonry?color(0xa69a88).multiplyScalar(shade):roofC.clone().multiplyScalar(.79);
  fascia(bat.trim,ring,h-.17,h+(far?.24:.42),modern?.12:.20,trim,ornament?.6:far?5:1.85);
 }
 if(ornament&&near&&masonry&&height>5.6&&area>55&&area<2700&&r()<.68){
  masonryDetail(bat,ring,y,gabled?h-1.7:h,id,shade);
 }else if(ornament&&near&&height<18)fascia(bat.trim,ring,y,y+.29,.09,roofC,1.7);
 const historic=HARMON.has(id)||id===44210||AVONDALE.has(id);
 if(near&&(historic||ornament)&&front&&style!==14&&!AVONDALE.has(id)&&(HARMON.has(id)||SMALL_RETAIL.has(id)||height>5.9&&area>81&&hash(id,981)>(modern?.56:.37)))storefront(bat,ring,y,h,id,front,HARMON.has(id));
 if(near&&historic)historicDetail(bat,ring,y,h,id,front);
 if(level==='far'&&id===31499)cornerOfficeLights(bat,ring,y,h,id);
 if(!gabled&&height>7.8&&(ornament&&near&&area>138||near&&area>460&&height>10.4&&r()<.71||mid&&area>880&&height>20&&r()<.5||far&&height>54&&area>300&&r()<.71)){
  roofFurniture(bat,poly,h,modern||area>850?'offices':'housing',area,id,r,ornament);
 }
}

function rstrip(batch,points,lft,rgt,heights,c,tex=1/7,drape=null,continuous=null,curbRise=0) {
 const L=[],R=[],n=points.length;
 for(let i=0;i<n;i++){
  const a=points[i];
  const before=i>0?points[i-1]:null,after=i<n-1?points[i+1]:null;
  const nrm=(a,b)=>{let dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);return l>.01?[-dz/l,dx/l]:[0,0]};
  const A=before?nrm(before,a):nrm(a,after),B=after?nrm(a,after):A;
  const [vx,vz]=[A[0]+B[0],A[1]+B[1]],len=Math.hypot(vx,vz)||1;
  const fix=clamp(1/(.00001+Math.abs((vx*A[0]+vz*A[1])/len)),1,2.03);
  L.push([a[0]+vx/len*lft*fix,a[1]+vz/len*lft*fix]);R.push([a[0]+vx/len*rgt*fix,a[1]+vz/len*rgt*fix]);
 }
 for(let i=1;i<n;i++){
  if(continuous&&!continuous((points[i-1][0]+points[i][0])*.5,(points[i-1][1]+points[i][1])*.5))continue;
  const a=L[i-1],b=R[i-1],d=L[i],e=R[i];
  const h0=heights[i-1],h1=heights[i];
  const A=[a[0],drape?drape(a,h0,points[i-1]):h0,a[1]],B=[b[0],drape?drape(b,h0,points[i-1]):h0,b[1]],
   D=[d[0],drape?drape(d,h1,points[i]):h1,d[1]],E=[e[0],drape?drape(e,h1,points[i]):h1,e[1]];
  batch.quad(A,B,E,D,UP,[[a[0]*tex,a[1]*tex],[b[0]*tex,b[1]*tex],[e[0]*tex,e[1]*tex],[d[0]*tex,d[1]*tex]],c);
  if(curbRise){
   const vx=D[0]-A[0],vz=D[2]-A[2],l=Math.hypot(vx,vz),dir=Math.sign(rgt-lft);
   if(l>.04)batch.quad([A[0],A[1]-curbRise,A[2]],[D[0],D[1]-curbRise,D[2]],D,A,[vz*dir/l,0,-vx*dir/l],null,c.clone().multiplyScalar(.58));
  }
 }
}
export function road(bat,points,cls,width,heights,detail=true,drape=null,continuous=null,centerLine=false) {
 if(points.length<2)return;
 const w=width*.5,cash=color(cls===0?0xc7cdd2:cls===1?0xe1dbd5:0xd9d5cf);
 if(detail&&cls!==0){
  for(const side of [-1,1]){
   rstrip(bat.paving,points,side*(w+.05),side*(w+(cls===1?2.38:1.64)),heights.map(h=>h+.108),color(0xd3cfc1),.18,drape,continuous);
   rstrip(bat.trim,points,side*(w-.038),side*(w+.191),heights.map(h=>h+.115),color(0x9f988c),.17,drape,continuous,.118);
   rstrip(bat.road,points,side*(w-.31),side*(w-.035),heights.map(h=>h+.009),color(0x80a1a2).multiplyScalar(.55),.16,drape,continuous);
  }
 }
 rstrip(bat.road,points,-w,w,heights,cash,.16,drape);
 if(!detail||width<6.1)return;
 const yc=heights.map(h=>h+.015);
 const edges=w-.41,strip=(c,lo,hi)=>rstrip(bat.paint,points,lo,hi,yc,c,.16,drape,continuous);
 if(centerLine){
  const line=color(0xe0ae54);
  strip(line,-.161,-.047);strip(line,.047,.161);
  return;
 }
 if(cls<=1&&width>=7.9){
  const C=color(cls===0?0xd6d2b4:0x827047);
  strip(C,-edges-.062,-edges+.062);strip(color(0xd3d2c2),edges-.06,edges+.06);
 }
 for(let i=1;i<points.length;i++){
  let a=points[i-1],b=points[i],len=length(a,b);
  if(len<1.7)continue;
  const dx=b[0]-a[0],dz=b[1]-a[1],t=cls===0?10.4:7.5,mark=cls===0?3.4:2.35;
  for(let d=(i===1?1.8:.45);d+mark<len-1.1;d+=t){
   let f=d/len,g=(d+mark)/len;
   const ps=[[a[0]+dx*f,a[1]+dz*f],[a[0]+dx*g,a[1]+dz*g]],ys=[yc[i-1]+(yc[i]-yc[i-1])*f,yc[i-1]+(yc[i]-yc[i-1])*g];
   const ori=cls===0?0xdfdbc9:0xc49e51;
   rstrip(bat.paint,ps,-.064,.064,ys,color(ori),.16,drape,continuous);
  }
 }
}
export function parkTrees(poly,seed){
 if(!poly.length)return [];
 const rect=boundsOf(poly[0]),out=[];
 for(let z=Math.ceil(rect[1]/19)*19;z<=rect[3];z+=19)
  for(let x=Math.ceil(rect[0]/19)*19;x<=rect[2];x+=19){
   const u=hash(x+seed,z),v=hash(x,z-seed),a=x+(u-.5)*14,b=z+(v-.5)*14;
   if(u<.15 && x>rect[0]+22 && x<rect[2]-22 && z>rect[1]+22 && z<rect[3]-22)continue;
   if(pointIn(a,b,poly[0])&&!poly.slice(1).some(r=>pointIn(a,b,r)))
    out.push([a,b,4.2+v*8.4,Math.abs(x+z)*3+seed]);
  }
 return out;
}
export function lamp(bat,x,y,z,angle,style=0){
 const c=color(style===1?0x38464c:0x435153),hw=style===1?.094:.071,h=style===1?5.7:6.65;
 addBox(bat.trim,x,y,z,hw*2,h,hw*2,c,angle);
 addBox(bat.trim,x,y,z,.22,.38,.22,c,angle);
 const dx=Math.cos(angle)*.64,dz=Math.sin(angle)*.64;
 addBox(bat.trim,x+dx,y+h-.21,z+dz,1.45,.1,.1,c,angle);
 addBox(bat.trim,x+dx*1.73,y+h-.36,z+dz*1.73,.4,.15,.24,c,angle);
 addBox(bat.bulbs,x+dx*1.73,y+h-.39,z+dz*1.73,.27,.025,.125,color(0xe6d9a8),angle);
}
