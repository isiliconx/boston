import * as T from 'three';
import {addBox} from './city-geometry.js';
import {clamp,hash} from './city-materials.js';

const C=n=>new T.Color(n),lanePaint=C(0xc3c2b3),black=C(0x464747),steel=C(0x6d7068),sign=C(0xe0c37b),concrete=C(0x8e8e86);
const signFace=[[0,0],[1,0],[1,1],[0,1]];
const surfaceNormal=[0,1,0];
const tsize=23;
const cross=(ax,az,bx,bz)=>ax*bz-az*bx;
export function findIntersections(rows){
 const cells=new Map(),events=[];
 for(const row of rows){
  const p=row.original;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],ax=b[0]-a[0],az=b[1]-a[1],l=Math.hypot(ax,az);
   if(l<3.5||row.bridge)continue;
   const seg={a,b,ax,az,l,row};
   for(let x=Math.floor((Math.min(a[0],b[0])-1.8)/tsize);x<=Math.floor((Math.max(a[0],b[0])+1.8)/tsize);x++)
    for(let z=Math.floor((Math.min(a[1],b[1])-1.8)/tsize);z<=Math.floor((Math.max(a[1],b[1])+1.8)/tsize);z++){
     const k=x+','+z,near=cells.get(k)??[];cells.set(k,near);
     for(const o of near){
      if(o.row===row||row.cls===0||o.row.cls===0||row.width+o.row.width<12.5)continue;
      const denom=cross(ax,az,o.ax,o.az);
      if(Math.abs(denom)<.46*l*o.l)continue;
      const dx=o.a[0]-a[0],dz=o.a[1]-a[1],t=cross(dx,dz,o.ax,o.az)/denom,u=cross(dx,dz,ax,az)/denom;
      if(t< -1.25/l||t>1+1.25/l||u< -1.25/o.l||u>1+1.25/o.l)continue;
      const px=a[0]+ax*t,pz=a[1]+az*t;
      if(events.some(e=>Math.hypot(e.x-px,e.z-pz)<10.2))continue;
      events.push({x:px,z:pz,a:{s:seg,t},b:{s:o,t:u},angle:Math.abs(denom)/(l*o.l)});
     }
     near.push(seg);
    }
  }
 }
 return events;
}
function ribbonRect(batch,x,z,dx,dz,length,width,height,color){
 const nx=-dz,nz=dx;
 const points=[[-width/2,-length/2],[width/2,-length/2],[width/2,length/2],[-width/2,length/2]].map(([u,v])=>{
  const a=x+nx*u+dx*v,b=z+nz*u+dz*v;
  return [a,height(a,b),b];
 });
 batch.quad(...points,surfaceNormal,signFace,color);
}
export function crosswalks(batch,events,groundAt,railNear,roomAt,size,seed){
 for(const {x,z,a,b,angle} of events){
  if(x<9||z<9||x>size-9||z>size-9)continue;
  const signal=(a.s.row.cls<=1||b.s.row.cls<=1)&&hash(Math.floor(x)+seed,Math.floor(z))>.19;
  for(const [from,intersecting] of [[a,b],[b,a]]){
   const {s,t}=from,w=s.row.width;
   if(w<4.7)continue;
   const dx=s.ax/s.l,dz=s.az/s.l,nx=-dz,nz=dx,rotation=Math.atan2(dz,dx);
   for(const side of [-1,1]){
    if(side===-1&&t*s.l<intersecting.s.row.width*.48||side===1&&(1-t)*s.l<intersecting.s.row.width*.48)continue;
    const d=intersecting.s.row.width*.5/angle+2.26;
    const px=x+dx*d*side,pz=z+dz*d*side;
    if(railNear(px,pz,1.04))continue;
    const count=Math.floor((w-.24)/1.04);
    for(let i=0;i<count;i++){
     const offset=(i-(count-1)*.5)*1.04;
     const p0=px+nx*offset,p1=pz+nz*offset;
     if(railNear(p0,p1,.45))continue;
     const flicker=hash(i+Math.floor(px*7),Math.floor(pz)*5);
     ribbonRect(batch.paint,p0,p1,dx,dz,2.53,.40+flicker*.083,(u,v)=>groundAt(u,v)+.110,lanePaint.clone().multiplyScalar(.80+flicker*.20));
    }
    const line=d+2.75;
    const mx=x+dx*line*side-nx*side*w*.23,mz=z+dz*line*side-nz*side*w*.23;
    if(!railNear(mx,mz,1.3))ribbonRect(batch.paint,mx,mz,dx,dz,.321,w*.38,(u,v)=>groundAt(u,v)+.111,lanePaint);
    if(!signal)continue;
    const sx=x+dx*(d+2.46)*side+nx*(w*.5+1.05)*side,sz=z+dz*(d+2.46)*side+nz*(w*.5+1.05)*side;
    if(!roomAt(sx,sz,.49)||railNear(sx,sz,2.3))continue;
    const y=groundAt(sx,sz);
    addBox(batch.trim,sx,y,sz,.127,5.16,.127,steel,rotation);
    addBox(batch.trim,sx,y,sz,.257,.31,.258,concrete,rotation);
    const node=(u,v,h)=>[sx+dx*u+nx*v,y+h,sz+dz*u+nz*v];
    const k=node(-side*.24,-side*1.47,4.91);
    addBox(batch.trim,...[k[0],k[1],k[2]],.105,.106,2.91,steel,rotation);
    const head=node(-side*.42,-side*2.68,4.58);
    addBox(batch.trim,head[0],head[1],head[2],.36,.76,.32,black,rotation);
    const phase=hash(Math.floor(sx*3),Math.floor(sz));
    const tails=[C(0xd84632),C(0xe6a147),C(0x58b985)];
    for(let j=0;j<3;j++){
     const p=node(-side*.62,-side*2.68,5.20-j*.246);
     const dot=phase<.48?0:phase>.95?1:2;
     addBox(j===dot?batch.bulbs:batch.trim,p[0],p[1],p[2],.055,.156,.177,j===dot?tails[j]:black,rotation);
     const vis=node(-side*.60,-side*2.68,5.32-j*.246);
     addBox(batch.trim,vis[0],vis[1],vis[2],.142,.039,.212,black,rotation);
    }
    const lamp=node(side*.15,0,2.24);
    addBox(batch.trim,lamp[0],lamp[1],lamp[2],.17,.27,.275,sign,rotation);
   }
  }
 }
}
export function startStreetDatum(path,frame){
 const by=new Map(),size=95;
 for(const section of path?.sections??[]){
  if(section.type!=='street')continue;
  const p=[];
  for(let d=section.start;d<section.end+17;d+=10){
   const f=frame(Math.min(d,section.end));
   const c=new T.Vector3(-f.spacing*.5,0,0).applyQuaternion(f.quaternion).add(f.position);
   p.push({at:c,d:Math.min(d,section.end),spacing:f.spacing,shared:section.grade===3});
  }
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],px=a.at.x,pz=a.at.z,rad=29;
   for(let x=Math.floor((Math.min(px,b.at.x)-rad)/size);x<=Math.floor((Math.max(px,b.at.x)+rad)/size);x++)
    for(let z=Math.floor((Math.min(pz,b.at.z)-rad)/size);z<=Math.floor((Math.max(pz,b.at.z)+rad)/size);z++){
     const k=x+','+z;if(!by.has(k))by.set(k,[]);
     by.get(k).push({a,b});
    }
  }
 }
 return function(x,z){
  const row=by.get(Math.floor(x/size)+','+Math.floor(z/size));
  if(!row)return null;
  let best=30,hit=null;
  for(const {a,b} of row){
   const dx=b.at.x-a.at.x,dz=b.at.z-a.at.z,len=Math.hypot(dx,dz);
   if(len<.01)continue;
   const u=clamp(((x-a.at.x)*dx+(z-a.at.z)*dz)/(len*len),0,1);
   const px=a.at.x+dx*u,pz=a.at.z+dz*u,dist=Math.hypot(x-px,z-pz);
   if(dist>=best)continue;
   best=dist;
   hit={d:a.d+(b.d-a.d)*u,dist,dx:dx/len,dz:dz/len,offset:((x-px)*-dz+(z-pz)*dx)/len,
    spacing:a.spacing+(b.spacing-a.spacing)*u,y:a.at.y+(b.at.y-a.at.y)*u,shared:a.shared};
  }
  return hit;
 };
}
