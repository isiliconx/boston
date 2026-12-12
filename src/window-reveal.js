// Original modeled passenger-side trims. They deliberately leave the exterior
// openings and physical glazing intact. Photo references used for study only:
// CRRC 1900/1400, Siemens 0700, Bombardier 01800 and CAF Type 9 car interiors.
import * as T from 'three';
import {rrect,mix} from './trainGeo.js';
import {carSideX} from './trainSpec.js';

function lane(p){
  if(p.id==='red'||p.id==='orange')return {margin:.100,sill:.131,head:.113,rad:.109,coaming:.142,brow:.092,low:.125,gasket:.015};
  if(p.id==='blue')return {margin:.068,sill:.105,head:.083,rad:.100,coaming:.124,brow:.090,low:.106,gasket:.018};
  if(p.heavyOld||p.id==='red18')return {margin:.044,sill:.100,head:.072,rad:.083,coaming:.114,brow:.091,low:.098,gasket:.014};
  if(p.heritage)return {margin:.027,sill:.068,head:.061,rad:.065,coaming:.100,brow:.092,low:.089,gasket:.014};
  return {margin:.063,sill:.090,head:.084,rad:.101,coaming:.126,brow:.088,low:.103,gasket:.017};
}
const loop=(arr,n)=>rrect(...arr,n);
export function saloonWindow(p,a,b,lo,hi,low=false){
  const q=lane(p),{windowBottom:wb,windowTop:wt}=p;
  const w=b-a,h=wt-wb,z=Math.min(q.margin,w*.155);
  const scale=p.heritage?.80:1;
  const open=[Math.max(lo+.001,a-.009*scale),wb+.025,Math.min(hi-.001,b+.009*scale),wt-.021,q.rad];
  const throat=[a+z,wb+q.sill,b-z,wt-q.head,Math.min(q.rad,Math.max(.038,w*.14))];
  return {open,throat,q,w,h,segments:low?2:4};
}
function band(b,m,a,c,projectA,projectC,n){
  const A=loop(a,n),B=loop(c,n),N=A.length;
  const positions=[...A.flatMap(pt=>projectA(...pt)),...B.flatMap(pt=>projectC(...pt))];
  const idx=[];
  for(let j=0;j<N;j++){
    const k=(j+1)%N;
    idx.push(j,k,N+k,j,N+k,N+j);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute([...A.flat(),...B.flat()],2));
  g.setIndex(idx);
  // Indexed vertices smooth only around this swept profile. Between the
  // mounting flange, molded cheek and gasket the normal breaks intentionally.
  g.computeVertexNormals();
  b.add(g,m);
}
function leanFactory(p,s){return off=>(z,y)=>[s*(carSideX(p,y)-(typeof off==='function'?off(y):off)),y,z];}
const lerpRect=(a,c,u)=>a.map((v,i)=>mix(v,c[i],u));
const contract=([a,lo,b,hi,r],inset)=>
  [a+inset,lo+inset,b-inset,hi-inset,Math.max(.013,r-inset)];

export function addSaloonReveal({b,m,p,s,cut,low=false}){
  const {open,throat,q,segments:n}=cut,X=leanFactory(p,s);
  const [a,y0,c,y1]=open;
  const ymid=(y0+y1)*.5;
  const lift=y=>{
    const pos=(y-y0)/Math.max(.1,y1-y0);
    const lo=pos<.48?q.low:q.brow;
    return q.coaming-(q.coaming-lo)*Math.pow(Math.abs(pos-.46)*1.73,1.2);
  };
  // This shallow compound flange meets the existing liner at x=-0.09.
  // The angled coaming slopes down to the real recessed glass, narrowing
  // sight height without altering the vehicle's silhouette or glass shader.
  const shoulder=lerpRect(open,throat,.26);
  const gasket=contract(throat,q.gasket);
  if(!low)band(b,m.ivory,open,shoulder,X(.09),X(lift),n);
  band(b,m.ivory,low?open:shoulder,throat,low?X(.09):X(lift),X(.043),n);
  band(b,m.rubber,throat,gasket,X(.044),X(.024),n);
  if(!low){
    const width=c-a,center=(a+c)*.5;
    // A thin rolled sill, not a floating handrail. The leading edge is under
    // the mouth rather than in the viewer's seat/door space.
    const y=y0-.004, d=Math.max(.223,width-.042);
    const xf=carSideX(p,y);
    b.box(m.ivory,s*(xf-.106),y-.006,center,.051,.049,d);
    b.box(p.heritage?m.chrome:m.vent,s*(xf-.129),y+.008,center,.012,.018,d-.012);
    if(p.id==='red'||p.id==='orange'){
      // Small dark corner plugs from the molded insert after fitting.
      for(const h of [a+.051,c-.051])
        b.rod(m.polymer,X(.109)(h,y1-.025),X(.116)(h,y1-.025),.006,5);
    }else if(p.heritage){
      b.rod(m.chrome,X(.103)(a+.023,ymid),X(.103)(c-.023,ymid),.012,6);
    }
  }
}
export function doorWindowOpening(p,z0,y0,z1,y1,r,low=false){
  const w=z1-z0,h=y1-y0,crrc=p.id==='red'||p.id==='orange';
  const n=low?2:4;
  const open=[z0,y0,z1,y1,r];
  const dx=Math.min(w*.145,crrc?.037:.028),dy=Math.min(h*.095,crrc?.067:.047);
  const throat=[z0+dx,y0+dy*1.24,z1-dx,y1-dy,Math.max(.030,r-.002)];
  return {open,throat,n};
}
export function addDoorReveal({b,m,p,s,cut}) {
  const {open,throat,n}=cut, X=leanFactory(p,s);
  const coating=p.id==='red'||p.id==='orange'||p.id==='blue'?m.leaf:m.ivory;
  band(b,coating,open,throat,X(.078),X(.040),n);
  band(b,m.rubber,throat,contract(throat,.011),X(.041),X(.019),n);
}
