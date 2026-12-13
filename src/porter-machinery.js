import * as T from 'three';
import {brushSteel} from './porter-steel.js';
import {foldedCeiling,castGloves} from './porter-art.js';
import {beltHeight,treadCentre,treadPhase} from './porter-flight.js';

// Positive s walks toward the lobby. On the ascent, from left to right:
// one down belt, two up belts, a divided fixed staircase. Only the stair is
// walkable freely; an occupied belt carries its rider to the next landing.
const dirs=[-1,1],mix=(a,b,t)=>a+t*(b-a);

function treadMesh(sh,k){
 const vertices=[],shades=[],indices=[];
 function slab(x,y,z,w,h,d,base){
  const g=new T.BoxGeometry(w,h,d);
  g.translate(x,y,z);
  const offset=vertices.length/3,shade=new T.Color(base);
  for(let i=0;i<g.attributes.position.count;i++){
   vertices.push(g.attributes.position.getX(i),g.attributes.position.getY(i),g.attributes.position.getZ(i));
   shades.push(shade.r,shade.g,shade.b);
  }
  for(const i of g.index.array)indices.push(i+offset);
  g.dispose();
 }
 const p=sh.pitch;
 slab(0,-.123,0,.999,.246,p+.001,0x3b3c39);
 slab(0,-.1,p*.5+.001,.998,.189,.017,0x777a76);
 // The tread nose is visible on both runs; the raised ribs run in the
 // direction of travel, not across the foot. One mesh for all three belts.
 slab(0,.003,p*.5-.01,1,.007,.027,0x9c956d);
 const ribs=k.quality==='low'?13:k.quality==='medium'?21:29;
 for(let j=0;j<ribs;j++){
  const x=(j-(ribs-1)/2)*.944/ribs;
  slab(x,.002,-.017,.38/ribs,.005,p-.046,0x8e8e84);
 }
 for(const d of dirs)slab(d*.482,.005,0,.019,.008,p-.008,0xc9a741);
 const g=new T.BufferGeometry();
 g.setIndex(indices);
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('color',new T.Float32BufferAttribute(shades,3));
 g.computeVertexNormals();
 const steel=new T.MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.49});
 const steps=new T.InstancedMesh(g,steel,sh.count*sh.lanes.length);
 steps.instanceMatrix.setUsage(T.DynamicDrawUsage);
 steps.frustumCulled=false;steps.name='Porter / three escalators';
 k.scene.add(steps);
 const matrix=new T.Matrix4();
 const reflection=k.quality==='low'?null:brushSteel(k.m.skirt,sh);
 let prior=NaN;
 function update(seconds){
  const phase=treadPhase(sh,seconds||0);
  if(phase===prior)return;prior=phase;
  if(reflection)reflection.value=phase;
  let ptr=0;
  for(const lane of sh.lanes){
   for(let i=0;i<sh.count;i++){
    const s=treadCentre(sh,lane,(i+phase)/sh.count);
    matrix.makeTranslation(lane.x,beltHeight(sh,s),-s);
    steps.setMatrixAt(ptr++,matrix);
   }
  }
  steps.instanceMatrix.needsUpdate=true;
 }
 update(0);
 return {update,dispose(){
  k.scene.remove(steps);steps.dispose();steel.dispose();g.dispose();
 }};
}

function escalatorGuard(k,sh,x){
 const {m,box,tube,beam,wall}=k,lo=sh.low-.186,hi=sh.high+.186;
 const edges=[lo,sh.s0,sh.s0+.24,sh.s0+.475,sh.s0+.695,sh.s1-.695,sh.s1-.475,sh.s1-.24,sh.s1,hi];
 for(let j=1;j<edges.length;j++){
  const a=edges[j-1],b=edges[j],u=beltHeight(sh,a),v=beltHeight(sh,b);
  for(const d of dirs){
   wall(m.skirt,x+d*.098,a,b,u,v,-.496,.816);
   beam(x+d*.096,u+.134,a,x+d*.096,v+.134,b,.013,.113,m.ink);
   beam(x+d*.096,u+.755,a,x+d*.096,v+.755,b,.019,.066,m.dull);
   beam(x+d*.068,u+.851,a,x+d*.068,v+.851,b,.093,.072,m.metal);
   tube(x+d*.108,u+.939,a,x+d*.108,v+.939,b,.041,m.tar);
  }
  beam(x,u+.796,a,x,v+.796,b,.224,.092,m.brushed);
 }
 for(const d of dirs){
  const s=d>0?hi:lo,y=d>0?sh.y1:sh.y0;
  box(x,y+.396,s,.196,.79,.127,m.cladding);
  for(const dir of dirs){
   const u=x+dir*.108;
   for(let j=0;j<12;j++){
    const a=Math.PI*j/12,b=Math.PI*(j+1)/12;
    tube(u,y+.688+.251*Math.cos(a),s+d*.251*Math.sin(a),
     u,y+.688+.251*Math.cos(b),s+d*.251*Math.sin(b),.041,m.tar);
   }
   tube(u,y+.441,s,u,y+.267,s-d*.093,.038,m.tar);
   tube(u,y+.269,s-d*.091,u,y+.213,s-d*.122,.046,m.lead);
  }
 }
 for(let s=sh.s0+.187;s<sh.s1-.48;s+=1.84){
  const y=beltHeight(sh,s);
  for(const d of dirs)box(x+d*.098,y+.416,s,.008,.65,.014,m.ink);
 }
}

function entry(k,sh,sign){
 const {m,box,plate,decal,tube}=k;
 const lower=sign===1,s=lower?sh.low:sh.high,y=lower?sh.y0:sh.y1;
 const arrow=decal('porter-go',128,128,({ctx,fill})=>{
  fill('#122923',0,0,128,128);ctx.strokeStyle='#86f3c8';ctx.lineWidth=12;
  ctx.beginPath();ctx.moveTo(64,105);ctx.lineTo(64,21);ctx.moveTo(25,57);
  ctx.lineTo(64,21);ctx.lineTo(103,57);ctx.stroke();
 });
 const back=decal('porter-stop',128,128,({ctx,fill})=>{
  fill('#201e1e',0,0,128,128);ctx.beginPath();ctx.arc(64,64,53,0,Math.PI*2);
  ctx.fillStyle='#d73a28';ctx.fill();fill('#edeada',23,54,82,20);
 });
 for(const lane of sh.lanes){
  const x=lane.x;
  // Comb plates overlap the ends of the recycled tread loop.
  box(x,y-.019,s-sign*.501,1.047,.073,1.053,m.dull);
  box(x,y+.024,s-sign*.054,1.027,.012,.139,m.yellow);
  for(let i=-12;i<=12;i++)box(x+i*.04,y+.019,s-sign*.529,.012,.009,.778,m.lead);
  const tag=decal('shaft-number-'+lane.id,212,126,({label,fill})=>{
   fill('#242721',0,0,212,126);label(lane.id,106,66,89,'#fff9e7');
  });
  box(x+.556*sign,y+.615,s-.346*sign,.144,.304,.101,m.lead);
  plate(x+.556*sign,y+.539,s-.399*sign,.121,.076,tag,lower?0:Math.PI);
  plate(x+.556*sign,y+.682,s-.399*sign,.122,.122,lane.dir===sign?arrow:back,lower?0:Math.PI);
 }

}

export function porterMachinery(k,p){
 const sh=p.shaft;
 if(!sh)return null;
 const {m,box,tube,beam,wall,horizontal,across}=k;
 const {wall:x,curb:l,s0:a,s1:b,begin,finish,y0,y1}=sh,w=p.half,h=p.ceiling;
 across(m.step,begin,x,-w,y0,y0+h);
 for(const s of [begin+.03,finish-.022])box(x+.077,(s<sh.s0?y0:y1)+h*.5,s,.153,h,.228,m.steam);
 for(const q of p.pieces){
  const {s0,s1,y0:u,y1:v}=q;
  if(s0<begin||s1>finish)continue;
  if(s0<a||s1>b)wall(m.soot,x,s0,s1,u,v,-.372,h);
  if(s0<a||s1>b)horizontal(m.ceiling,s0,s1,x,-w,u+h,v+h);
  // Retain clearance at both landings; no rails across the turn onto a
  // moving path, and nothing to clip the rider returning to the staircase.
  if(s0===a){
   const n=Math.max(1,Math.round((b-a)/.315));
   wall(m.soot,x,a,b,y0,y1,-.372,h);
   for(let i=0;i<n;i++){
    const t=(i+.5)/n,s=mix(a,b,t),y=mix(y0,y1,t);
    box(x+.091,y+2.151,s,.086,2.826,.043,m.blackSteel);
    for(const base of [1.291,2.209,3.201])
     box(x+.141,y+base,s,.017,.093,.037,m.nosing);
   }
   wall(m.brick,x+.018,a,b,y0,y1,-.26,1.01);
   for(const base of [1.041,2.019])beam(x+.131,y0+base,a,x+.131,y1+base,b,.045,.064,m.dull);
  }
  if(s0>=a&&s1<=b){
   wall(m.paidFloor,l,s0,s1,u,v,-.335,1.018);
   beam(l,u+1.011,s0,l,v+1.011,s1,.087,.059,m.dull);
   beam(l+.089,u+.862,s0,l+.089,v+.862,s1,.051,.053,m.pale);
  }
  if(s0>=a&&s1<=b)continue;
  for(const X of [x+.42,-w-.19]){
   beam(X,u+h-.112,s0,X,v+h-.112,s1,.063,.059,m.blackSteel);
   beam(X,u+h-.158,s0,X,v+h-.158,s1,.025,.039,m.tubeCool);
  }
 }
 for(const r of [sh.low,sh.high]){
  const y=r<sh.s0?sh.y0:sh.y1;
  for(const d of dirs){
   const s=r+(r<sh.s0?-1:1)*.59;
   tube(x+.137,y+.037,s+d*.22,x+.137,y+3.621,s+d*.22,.041,m.steam);
  }
 }
 horizontal(m.ink,sh.low,sh.high,x,l,y0-.746,y1-.746);
 for(let j=0;j<4;j++)escalatorGuard(k,sh,l-j*1.26);
 for(const sign of dirs)entry(k,sh,sign);
 foldedCeiling(k,p);
 castGloves(k,p);
 return treadMesh(sh,k);
}
