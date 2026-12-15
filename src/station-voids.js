// Shapes in the fitted station frame: x to train-right, y above the rail,
// d in measured route metres. Leave the stations' original shading and UV
// chart intact; the aperture is missing triangles, not a black mask.
import {BufferGeometry,Float32BufferAttribute} from 'three';

export function stationVoids(portals,roof,inside){
 const out=[];
 const box=(xa,xb,ya,yb,da,db,kind,q)=>{
   if(Math.abs(xb-xa)<.007||yb-ya<.007||Math.abs(db-da)<.007)return;
   out.push({low:[Math.min(xa,xb),ya,Math.min(da,db)],high:[Math.max(xa,xb),yb,Math.max(da,db)],kind,key:q.key});
 };
 for(const q of portals){
   const r=q.run;
   if(!r||q.spanStyle||q.leadKey!==q.key||![q.d,q.x,q.y,q.width,r.lead,r.length,r.rise].every(Number.isFinite))continue;
   if(r.length<=r.lead||r.lead<0||q.width<.35)continue;
   const w=q.width*.5,head=Math.max(2.42,q.height||0),foot=q.y;
   const qa=q.d+q.face*r.lead,qb=q.d+q.face*r.length;
   if(!q.face){
     const end=q.x+q.side*Math.max(r.length+1.142,3.2),lead=q.x+q.side*r.lead;
     // The lintel stays in place. Extend the cut through rear facade,
     // cladding, and outdoor guard rails, not just its nominal centre.
     box(q.x+q.side*.005,end,foot+.012,foot+Math.max(2.7,head),q.d-w,q.d+w,'rear wall',q);
     // The wall's base strip remains solid below the approach. Cut the
     // few millimetres above deck height separately after the first tread,
     // so the rear skirting cannot turn into a low shelf.
     if(r.rise<-.035)box(lead,end,foot-.023,foot+.14,q.d-w,q.d+w,'lateral skirting',q);
     if(r.rise<-.035)box(lead,end,foot+r.rise-.32,foot+.034,q.d-w,q.d+w,'lateral floor',q);
     if(r.rise>.035&&inside){
       const u=Math.max(0,Math.min(1,(roof-.74-foot-head)/r.rise));
       const xa=lead+(r.length-r.lead)*q.side*u;
       box(xa,end,Math.max(foot+2.7,roof-1.62),roof+head+r.rise,q.d-w,q.d+w,'lateral soffit',q);
     }
   }else if(r.rise<-.035){
     box(q.x-w,q.x+w,foot+r.rise-.42,foot+1.84,qa,qb,'stair floor',q);
     // The first bay past the turn is below the platform deck. Keep its
     // ceiling slab, but remove the base/drainage surface across its headroom.
     if(r.n&&r.rise<-.57)
       box(q.x-w,q.x+w,foot+r.rise-.42,foot-.020,qb,qb+q.face*.921,'lower landing',q);
   }else if(r.rise>.035){
     // Trim interior props from an ascending channel even while its roof
     // is high enough. Outdoors the main cut also reaches the underside of
     // a canopy so a stair cannot disappear into it.
     const clearTop=inside?foot+head:Math.max(foot+head+r.rise,roof+.8);
     box(q.x-w,q.x+w,foot+.014,clearTop,qa,qb,'stair clearance',q);
     const u=Math.max(0,(roof-.66-foot-head)/r.rise);
     if(inside&&u<1){
       const da=qa+(qb-qa)*u;
       box(q.x-w,q.x+w,foot+head,Math.max(roof+2.18,foot+r.rise+head+.21),da,qb,'stair soffit',q);
     }
   }
 }
 return out;
}

// Low utility fixtures must stand completely outside the usable ramp,
// its approach, and the sheltered end join. A partial mesh cut is fine
// for architectural slabs, not for the legs of a bench or signal post.
export function rampFurnitureZones(portals=[]){
 const out=[];
 for(const q of portals){
   const r=q.run;
   if(!r||r.n||q.leadKey!==q.key||!Number.isFinite(r.length))continue;
   const h=q.width*.5+.075,a=-.22,b=r.length+.47;
   const points=q.face?
     [q.x-h,q.x+h,q.d+q.face*a,q.d+q.face*b]:
     [q.x+q.side*a,q.x+q.side*b,q.d-h,q.d+h];
   out.push({side:q.side,minX:Math.min(...points.slice(0,2)),maxX:Math.max(...points.slice(0,2)),
     minD:Math.min(...points.slice(2)),maxD:Math.max(...points.slice(2))});
 }
 return out;
}

export const movableLandingFurniture=new Set(['bench','bin','sign pole','board pole','wind screen']);
export function intersectsRampFurniture(zones,{side,minX,maxX,minD,maxD,opposite=false}){
 return !opposite&&zones.some(z=>z.side===side&&minX<z.maxX-.001&&maxX>z.minX+.001
    &&minD<z.maxD-.001&&maxD>z.minD+.001);
}
export function fitsLandingFurniture(b,deck,x,d,width,len){
 return !intersectsRampFurniture(b.rampFurnitureZones??[],{side:deck.side,opposite:deck.opposite,
   minX:x-width*.5,maxX:x+width*.5,minD:d-len*.5,maxD:d+len*.5});
}

const EPS=1.e-7;
const cross=(a,b,c)=>{
 const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
 return (uy*vz-uz*vy)**2+(uz*vx-ux*vz)**2+(ux*vy-uy*vx)**2;
};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function boundOf(coords){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<coords.length;i++) {
   const k=i%3,v=coords[i];
   if(v<min[k])min[k]=v;
   if(v>max[k])max[k]=v;
 }
 return {min,max};
}
const intersects=(a,b,r)=>a.every((x,i)=>x<r.high[i]-EPS&&b[i]>r.low[i]+EPS);

function subtract(poly,box,out){
 let inside=poly;
 for(let j=0;j<3&&inside.length>=3;j++)for(const high of [false,true]){
   const s=high?-1:1,k=high?box.high[j]:box.low[j];
   const remain=[],left=[];
   let a=inside.at(-1);
   if(!a)break;
   let t0=(a[0][j]-k)*s;
   for(const b of inside){
     const t1=(b[0][j]-k)*s;
     // Snap classification at the boundary, not a macroscopic margin.
     if((t0< -EPS)!==(t1< -EPS)){
       const t=Math.min(1,Math.max(0,t0/(t0-t1)));
       const m=a.map((v,i)=>mix(v,b[i],t));
       m[0][j]=k;
       remain.push(m);left.push(m);
     }
     (t1< -EPS?left:remain).push(b);
     a=b;t0=t1;
   }
   if(left.length>=3)out.push(left);
   inside=remain;
   if(inside.length<3)break;
 }
}

// coords[i*3...] is the same vertex as BufferGeometry i, expressed in the
// logical station frame rather than world space. Returns original geometry
// untouched if clear, null if wholly cut, or a new indexed buffer.
export function cutStationGeometry(geo,coords,volumes){
 if(!volumes.length)return geo;
 const {min,max}=boundOf(coords);
 const candidates=volumes.filter(v=>intersects(min,max,v));
 if(!candidates.length)return geo;
 const entries=Object.entries(geo.attributes),values=entries.map(()=>[]);
 const input=geo.index?.array,positions=geo.attributes.position,count=input?.length??positions.count;
 const indices=[];let touched=false;
 const cache=new Map(),written=new Map();
 const vertex=i=>{
   let v=cache.get(i);
   if(v)return v;
   const d=i*3;
   v=[[coords[d],coords[d+1],coords[d+2]],...entries.map(([,a])=>Array.from(a.array.slice(i*a.itemSize,(i+1)*a.itemSize)))];
   cache.set(i,v);
   return v;
 };
 const add=v=>{
   let id=written.get(v);
   if(id!==undefined)return id;
   id=written.size;
   written.set(v,id);
   for(let k=0;k<values.length;k++){
     const a=v[k+1];
     if(entries[k][0]==='normal'){
       const s=Math.hypot(...a)||1;
       values[k].push(...a.map(x=>x/s));
     }else values[k].push(...a);
   }
   return id;
 };
 for(let i=0;i<count;i+=3){
   const ids=[input?.[i]??i,input?.[i+1]??(i+1),input?.[i+2]??(i+2)];
   const p0=ids[0]*3,p1=ids[1]*3,p2=ids[2]*3;
   const lo=[0,1,2].map(k=>Math.min(coords[p0+k],coords[p1+k],coords[p2+k]));
   const hi=[0,1,2].map(k=>Math.max(coords[p0+k],coords[p1+k],coords[p2+k]));
   const relevant=candidates.filter(box=>intersects(lo,hi,box));
   if(!relevant.length){indices.push(...ids.map(k=>add(vertex(k))));continue}
   let polys=[ids.map(vertex)];
   for(const box of relevant)if(polys.length){
     touched=true;
     const left=[];
     for(const part of polys)subtract(part,box,left);
     polys=left;
   }
   for(const p of polys)for(let j=1;j<p.length-1;j++)
     if(cross(p[0][1],p[j][1],p[j+1][1])>1.e-17)indices.push(add(p[0]),add(p[j]),add(p[j+1]));
 }
 if(!touched)return geo;
 if(!indices.length)return null;
 const result=new BufferGeometry();
 entries.forEach(([name,attribute],i)=>result.setAttribute(name,new Float32BufferAttribute(values[i],attribute.itemSize,attribute.normalized)));
 result.setIndex(indices);
 result.userData={...geo.userData};
 if(input)return result;
 const flat=result.toNonIndexed();
 flat.userData={...geo.userData};
 result.dispose();
 return flat;
}
