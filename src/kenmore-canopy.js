import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';

// Inferred surface coordinates from the spring 2025 MassGIS ortho. Heights
// fit the architect's section and the June 2026 photograph, not a survey.
// Each of nine primary frames is 16 ft on center; the two roof cuts are not parallel.
export const KENMORE_CANOPY=Object.freeze({
 start:-34.83,end:6.40,frame0:-33.79,framePitch:4.8768,frameCount:9,
 southWest:3.65,southEast:2.55,northWest:-1.19,northEast:-7.58,
});
const lerp=T.MathUtils.lerp;
const style=(C,t)=>({x:lerp(C.start,C.end,t),south:lerp(C.southWest,C.southEast,t),
 north:lerp(C.northWest,C.northEast,t),rise:lerp(4.70,6.12,t)});
export function kenmoreCanopyPoint(x,t,lower=false){
 const C=KENMORE_CANOPY,k=style(C,(x-C.start)/(C.end-C.start)),
  theta=t*Math.PI*.49,far=Math.sin(Math.PI*.49),horizon=1-Math.cos(Math.PI*.49);
 const horizontal=(1-Math.cos(theta))/horizon;
 const vertical=Math.sin(theta)/far;
 const camber=.068+.73*Math.sin(Math.PI*.92*t)**.91;
 return [x,.61+k.rise*vertical-(lower?camber:0),lerp(k.south,k.north,horizontal)+(lower?.128*t:0)];
}
const nrad=t=>Math.min(1,Math.max(0,t));
function addGlazing(kit){
 const pos=[],uv=[],cols=[],indices=[],deep=new T.Color(0x78a0a4);
 const glass=new T.MeshPhysicalMaterial({
  name:'Kenmore busway • lightly blue-green laminated glass',color:0xa5c6c6,roughness:.131,metalness:.055,
  clearcoat:.92,clearcoatRoughness:.14,opacity:.30,transparent:true,depthWrite:false,side:T.DoubleSide,envMapIntensity:1.63,vertexColors:true
 });
 const C=KENMORE_CANOPY,c=new T.Color();
 const breaks=[C.start,...Array.from({length:C.frameCount},(_,i)=>C.frame0+i*C.framePitch),C.end];
 for(let i=0;i<breaks.length-1;i++){
  const X0=breaks[i]+.012,X1=breaks[i+1]-.012;
  for(let j=0;j<basetrim;j++){
   const u0=(j+.012)/basetrim,u1=(j+.994)/basetrim;
   let q=pos.length/3;
   const d=.020+.024*Math.sin(i*.43+j*.72)**2;
   for(const [x,t,u,v] of [[X0,u0,0,0],[X1,u0,1,0],[X1,u1,1,1],[X0,u1,0,1]]){
    const zz=kenmoreCanopyPoint(x,t);
    zz[1]+=.031+(.026*j);
    pos.push(...zz);uv.push(u,v);
    c.set(0xd5eaec).lerp(deep,d*4+(j%2)*.072);
    cols.push(c.r,c.g,c.b);
   }
   indices.push(q,q+1,q+2,q,q+2,q+3);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(indices);g.computeVertexNormals();
 // Waterborne grime accumulates at the edge of the individual panes.
 glass.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 panelSt;').replace('#include <begin_vertex>','#include <begin_vertex>\npanelSt=uv;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 panelSt;').replace('#include <color_fragment>',`#include <color_fragment>
    float seam=1.-smoothstep(.0,.11,min(panelSt.y,1.-panelSt.y));
    float scratches=.066*(.5+.5*sin(panelSt.x*1083.8+panelSt.y*8.21));
    diffuseColor.rgb*=1.-seam*.22-scratches;
    diffuseColor.a*=1.+seam*.64;
  `);
 };
 glass.customProgramCacheKey=()=> 'kenmore-laminated-shingles-v1';
 const m=new T.Mesh(g,glass);m.renderOrder=2;m.name='Kenmore canopy • separate flat shingles';
 kit.group.add(m);
}
const basetrim=8;
export function makeKenmoreCanopy({quality='medium'}={}){
 const C=KENMORE_CANOPY,k=landmarkKit('Kenmore busway',quality),{box,cyl,rod,mat}=k;
 const steel=mat(0xb2bdbf,.29,.76),polish=mat(0xd0d9d8,.25,.70),
     purlin=mat(0x809c9a,.33,.50),baseDark=mat(0x383e40,.72,.10),
     bolts=mat(0x5e6b70,.46,.78),rubber=mat(0x405258,.43,.12);
 const radial=quality==='low'?11:17;
 function chord(x,lower,m,r){
  for(let j=0;j<radial;j++){
   const a=kenmoreCanopyPoint(x,j/radial,lower),b=kenmoreCanopyPoint(x,(j+1)/radial,lower);
   rod(a,b,r,m,quality==='low'?6:10);
  }
 }
 for(let i=0;i<C.frameCount;i++){
  const x=C.frame0+i*C.framePitch,[,,z]=kenmoreCanopyPoint(x,.035);
  const p=.35+.014*i;
  box(baseDark,x,.257,z+.021,1.24,.514,1.13);box(baseDark,x,.494,z,.91,.164,.841);
  for(const a of [-p,p])for(const b of [-.25,.25])cyl(x+a,.542,z+b,.059,.06,.067,bolts,8);
  chord(x,false,steel,.061);chord(x,true,polish,.054);
  for(let j=0;j<basetrim;j++){
   const t=.045+(j+.08)*.941/basetrim,v=.045+(j+.54)*.941/basetrim;
   const a=kenmoreCanopyPoint(x,t,true),b=kenmoreCanopyPoint(x,nrad(v));
   rod(a,b,.030,steel,7);
   const q=kenmoreCanopyPoint(x,v);cyl(x,q[1]+.023,q[2],.053,.036,.061,bolts,8);
  }
 }
 for(let i=0;i<=basetrim;i++){
  const t=i/basetrim;
  for(let j=0;j<14;j++){
   const a=kenmoreCanopyPoint(lerp(C.start,C.end,j/14),t),b=kenmoreCanopyPoint(lerp(C.start,C.end,(j+1)/14),t);
   a[1]+=.016+.026*Math.max(0,i-1);b[1]+=.016+.026*Math.max(0,i-1);
   rod(a,b,i===0||i===basetrim?.031:.018,i===0||i===basetrim?polish:purlin,6);
   if(i%2===1){a[1]-=.095;b[1]-=.095;rod(a,b,.014,rubber,5)}
  }
 }
 addGlazing(k);
 k.finish();
 return {root:k.group,dispose:()=>disposeDistrict(k.group)};
}
