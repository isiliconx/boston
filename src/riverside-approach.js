import * as T from 'three';
import {addBox} from './city-geometry.js';
import {groveWorld,groveStreet,groveDrop,groveLocal,yardSpan} from './riverside-bridge.js';
const clamp=v=>Math.max(0,Math.min(1,v));
const C=n=>new T.Color(n);

export function roadCrossing(path,frame){
 const span=yardSpan(path,frame);
 if(!span)return null;
 const p=frame.point(span.middle,-frame.spacing(span.middle)/2);
 return {x:groveLocal(p.x,p.z)[0],s:frame.spacing(span.middle)};
}
// A contact shadow on the running surfaces under the deck. Deliberately
// independent of the cast sun shadow; the overpass masks the sky as well.
export function groveLight(batch,X,Z,crossing){
 if(!crossing)return;
 for(let k=0;k<batch.p.length;k+=3){
  const [x,s]=groveLocal(batch.p[k]+X,batch.p[k+2]+Z);
  const d=Math.abs(x-crossing.x+.074*(s-groveStreet(x)));
  if(d>10||Math.abs(s-groveStreet(x))>12)continue;
  const amount=1-.68*clamp((crossing.s*.5+6.39-d)*.211);
  for(let i=0;i<3;i++)batch.c[k+i]*=amount;
 }
}

// The road under Riverside and the ground above it are separate surfaces.
// Vertex normals must come from the cut, not the arbitrary triangulation of
// state land polygons. Cache the samples shared across triangle boundaries.
export function shapeGroveLand(batch,X,Z,ground){
 const recent=new Map();
 for(let k=0;k<batch.p.length;k+=3){
  const x=batch.p[k],z=batch.p[k+2];
  const [p,s]=groveLocal(x+X,z+Z);
  if(p< -74||p>45||s<5||s>133)continue;
  const id=x+','+z;
  let layer=recent.get(id);
  if(!layer){
   const u=ground(x-.78,z)-ground(x+.78,z),v=ground(x,z-.78)-ground(x,z+.78);
   const len=Math.hypot(u,1.56,v);
   const verge=Math.abs(s-groveStreet(p));
   const shoulder=clamp((verge-6.53)*1.31)*clamp((51-Math.abs(p+25.35))*.11)*clamp((39-verge)*.09);
   const rough=.92+.064*Math.sin(.37*x+.225*z)+.043*Math.sin(.99*z-.38*x);
   const low=1-.33*clamp((13.15-verge)/6)*clamp(1.26-Math.abs(p+25.35)*.021);
   const blend=clamp((Math.abs(p+24)-3.3)*.23)*shoulder;
   const tone=[.475,.438,.373].map(y=>(1-blend+blend*y*rough)*low);
   layer=[u/len,1.56/len,v/len,...tone];
   recent.set(id,layer);
  }
  for(let i=0;i<3;i++){
   batch.n[k+i]=layer[i];
   batch.c[k+i]*=layer[i+3];
  }
 }
}

// Retaining wings at the four ends of the bridge. The paved section is
// always clear: offsets are measured outside the modeled sidewalk, not
// from a train or camera pose. Dimensions above the earth are illustrative.
export function groveWings(bat,ground,crossing){
 if(!crossing)return;
 const iron=C(0x454947),coping=C(0xb0a99b),concrete=C(0x958f80),foot=C(0x5c5952);
 for(const [edge,tip] of [[crossing.x,-52.62],[crossing.x,5.24]])for(const side of [-1,1]){
  const stations=17;
  const base=(j,out,h=0,amount=1)=>{
   const t=j/stations,x=edge+(tip-edge)*t;
   const s=groveStreet(x)+side*(7.63+.81*t+out);
   const [u,v]=groveWorld(x,s);
   const floor=ground(u,v),top=floor+groveDrop(x,s);
   const cover=Math.min(3.69*clamp((t-.4)*1.49),Math.max(0,groveDrop(x,s)-1.01));
   const y=top-(cover+.29)*amount;
   return [u,y+h,v];
  };
  for(let i=0;i<stations;i++){
   const a=base(i,0),b=base(i+1,0);
   const edgeNormal=(a,b,out)=>{
    const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);
    const sign=(out[0]-a[0])*dz-(out[2]-a[2])*dx>0?-1:1;
    return [dz*sign/l,0,-dx*sign/l];
   };
   const normal=edgeNormal(a,b,base(i,2));
   const y0=([x,,z])=>[x,ground(x,z)-.32,z];
   const rows=[y0(a),y0(b)];
   const higher=([x,y,z],dy)=>[x,y+dy,z];
   const [p,q]=rows.map(r=>higher(r,1.03));
   const uv=[[0,0],[1.11,0],[1.11,1.6],[0,1.6]];
   bat.paving.quad(...rows,q,p,normal,uv,foot);
   bat.paving.quad(p,q,b,a,normal,uv,concrete.clone().multiplyScalar(i%4===2?.93:1));
   const c=base(i,.362),d=base(i+1,.362);
   // Close the back as well as the street-facing wall. At the edges of
   // the cutting this disappears below ground instead of floating over it.
   bat.paving.quad(y0(c),y0(d),d,c,normal.map(v=>-v),uv,foot);
   const collar=j=>{
    const [x,,z]=base(j,4.55);
    return [x,ground(x,z)-.062,z];
   };
   bat.paving.quad(c,d,collar(i+1),collar(i),[0,1,0],[[0,0],[.49,0],[.49,1.14],[0,1.14]],C(0x8b7e68));
   if(i===stations-1)bat.paving.quad(y0(b),y0(d),d,b,[Math.sign(edge-tip)*normal[2]*side,0,-Math.sign(edge-tip)*normal[0]*side],uv,foot);
   const za=base(i,-.061,.126),zb=base(i+1,-.061,.126);
   bat.trim.quad(a,b,zb,za,normal,null,coping);
   bat.trim.quad(za,zb,higher(d,.126),higher(c,.126),[0,1,0],null,coping);
   const gap=[a[0]+(b[0]-a[0])*.014,a[1],a[2]+(b[2]-a[2])*.014];
   const nudge=([x,y,z])=>[x+normal[0]*.012,y,z+normal[2]*.012];
   bat.trim.quad(...[y0(a),y0(gap),gap,a].map(nudge),normal,null,foot);
   if(i<5||i>=15)continue;
   for(const j of i===14?[i,i+1]:[i])addBox(bat.trim,...base(j,.143,.099),.066,.94,.066,iron);
   for(const h of [.57,1.031]){
    const A=base(i,.143,h),B=base(i+1,.143,h);
    const U=higher(A,.049),V=higher(B,.049);
    bat.trim.quad(A,B,V,U,normal,null,iron);
    bat.trim.quad(A,B,V,U,normal.map(v=>-v),null,iron);
    bat.trim.quad(U,V,base(i+1,.198,h+.049),base(i,.198,h+.049),[0,1,0],null,iron);
   }
  }
 }
}
