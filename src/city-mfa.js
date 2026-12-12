import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {photoLayer} from './materials.js';

export const museumRoofs=new Set([32597,32598,33153,33193,33940,33941,33942,33943,33944,34357]);
const box=(a,b,c)=>new T.BoxGeometry(a,b,c);
const front=.538;
// East-northeast facade bearing from the Huntington edge of the municipal roofprint.
const position={lon:-71.093849,lat:42.3390276};
function arch(w,h,r,depth){
 const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h-r);s.absarc(0,h-r,w/2,0,Math.PI,false);s.lineTo(-w/2,0);
 return new T.ExtrudeGeometry(s,{depth,steps:1,curveSegments:12,bevelEnabled:false});
}
const C=hex=>new T.Color(hex);
export function createMfa(project,terrain){
 const origin=project(position.lon,position.lat),group=new T.Group(),materials=[];
 group.name='MFA · Lowell’s Huntington portico';group.position.set(origin.x,terrain(origin.x,origin.z),origin.z);group.rotation.y=front;
 const textures=[];
 const sandstone=photoLayer('concrete');
 const stone=(hex,roughness=.83,raise=.019)=>{
  const m=new T.MeshStandardMaterial({color:hex,roughness,vertexColors:true});
  if(sandstone){
   const uv=sandstone.clone();uv.wrapS=uv.wrapT=T.RepeatWrapping;textures.push(uv);
   uv.colorSpace=T.SRGBColorSpace;m.map=uv;
   m.bumpMap=sandstone;m.bumpScale=raise;
  }
  materials.push(m);return m;
 };
 const wall=stone(0xe0d5bf,.88,.016),trim=stone(0xc6bfac,.91,.012),dark=stone(0x8f827c,.90);
 const bronze=stone(0x4a4033,.69,0),glass=stone(0x25302d,.47,0),hot=stone(0xe8d6b8,.58,0);
 glass.emissive.setHex(0x3d2920);
 hot.emissive.setHex(0xffd798);
 const groups=new Map(),matrix=new T.Matrix4(),euler=new T.Euler(),q=new T.Quaternion(),p=new T.Vector3();
 const axis=new T.Vector3(1,1,1);
 function place(g,m,x,y,z,rotation=0){
  const geo=g.index?g.toNonIndexed():g; if(geo!==g)g.dispose();
  if(!groups.has(m))groups.set(m,[]);
  p.set(x,y,z);q.setFromEuler(euler.set(0,rotation,0));
  geo.applyMatrix4(matrix.compose(p,q,axis));
  const pos=geo.attributes.position,normal=geo.attributes.normal,uv=geo.attributes.uv,colors=new Float32Array(pos.count*3);
  const tint=C(0xffffff);
  for(let i=0;i<pos.count;i++){
   const X=pos.getX(i),Y=pos.getY(i),Z=pos.getZ(i),ny=normal.getY(i),nx=normal.getX(i),nz=normal.getZ(i);
   const t=Math.max(.70,Math.min(1.05,.98-.095*Math.exp(-Y*.56)+.055*Math.sin(X*3.42+Z*4.8)+.02*Math.sin(X*9.5+Y*8.3)));
   colors.set([t,t,t],i*3);
   const den=Math.abs(ny)>.68?.4:.56;
   uv.setXY(i,(Math.abs(nx)>Math.abs(nz)?Z:X)*den,(Math.abs(ny)>.68?Z:Y)*den);
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3));
  groups.get(m).push(geo);
 }
 const b=(x,y,z,w,h,d,m=wall)=>place(box(w,h,d),m,x,y,z);
 const col=(x,z,r,y,h,m=trim)=>place(new T.CylinderGeometry(.86*r,r,h,16),m,x,y+h*.5,z);
 const z=-.4;
 // MassGIS roofpieces stay in place; this is the articulated street facade in front of them.
 for(const side of [-1,1]){
  const wingCenter=side*42.2;
  b(wingCenter,6.75,-3.35,57.8,12.3,4.7);
  b(wingCenter,.77,-.83,57.8,1.55,.77,trim);
  b(wingCenter,12.86,-.83,58.1,.46,.77,trim);
  b(wingCenter,13.55,-.78,58.4,.31,.83,trim);
  b(wingCenter,13.18,-1.04,58.1,.3,.68,dark);
  b(wingCenter,14.35,-1.66,57.9,1.55,1.9);
  // Blind panels, not wall-to-wall office windows, in the Beaux Arts galleries.
  for(let i=0;i<8;i++){
   const x=side*(16.9+i*6.72);
   b(x,5.2,-.994,4.12,6.45,.43,trim);
   b(x,5.41,-.747,3.66,5.68,.11,wall);
   b(x,8.81,-.59,4.45,.27,.53,trim);
  }
  const tower=side*16.7;
  b(tower,8.55,.05,5.76,16.42,5.13);
  for(const y of [2.0,8.66,10.24,15.44,16.83])b(tower,y,2.55,5.93,.31,.52,trim);
  for(const x of [tower-1.73,tower+1.73]){
   b(x,7.17,2.70,.85,11.95,.62,trim);
   b(x,10.95,3.13,1.07,.37,.65,trim);
  }
  b(side*10.1,8.1,2.21,1.22,12.74,1.48);
 }
 b(0,15.1,1.85,29.5,4.78,6.92);
 b(0,13.11,5.05,29.72,.48,1.02,trim);
 b(0,14.16,5.08,29.73,.53,.89,trim);
 b(0,14.64,5.07,30.22,.22,1.13,trim);
 b(0,14.91,5.00,29.66,.21,.85,dark);
 b(0,17.05,3.99,27.28,1.35,3.05);
 b(0,17.82,4.04,28.1,.30,3.12,trim);
 for(let x=-14;x<=14.02;x+=.675)b(x,14.27,5.645,.17,.36,.15,trim);
 for(const x of [-9.0,-3.0,3.0,9.0]){
  b(x,1.23,3.42,1.82,.42,1.83,trim);
  col(x,3.42,.83,1.43,.26);
  col(x,3.42,.76,1.66,10.44);
  col(x,3.42,.81,11.81,.41);
  b(x,12.38,3.42,1.75,.47,1.69,trim);
  for(let j=0;j<18;j++){
   const a=j*Math.PI/9;
   // Fine modeled reeding gives the columns a real moving highlight/silhouette.
   const rx=x+Math.cos(a)*.719,rz=3.42+Math.sin(a)*.719;
   const v=new T.CylinderGeometry(.023,.034,9.93,5,1,true);
   place(v,wall,rx,6.66,rz);
  }
 }
 b(0,5.91,-1.0,29.7,11.9,1.1,dark);
 for(const x of [-6,0,6]){
  const opening=arch(3.52,8.91,1.76,.18);
  place(opening,dark,x,1.27,z);
  const plane=arch(2.99,8.25,1.48,.15);
  place(plane,glass,x,1.34,z+.14);
  place(arch(2.61,7.73,1.305,.03),hot,x,1.37,z+.305);
  for(let j=0;j<11;j++){
   const step=Math.PI/11,start=j*step+.016,end=(j+1)*step-.016;
   const s=new T.Shape();
   s.moveTo(1.80*Math.cos(start),1.80*Math.sin(start));
   s.absarc(0,0,1.80,start,end,false);
   s.lineTo(2.14*Math.cos(end),2.14*Math.sin(end));s.absarc(0,0,2.14,end,start,true);s.closePath();
   const arc=new T.ExtrudeGeometry(s,{depth:.35,curveSegments:2,bevelEnabled:false});
   place(arc,trim,x,8.41,z+.035);
  }
  for(const direction of [-1,1]){
   b(x+direction*1.96,4.85,z+.21,.34,7.12,.57,trim);
   b(x+direction*.62,4.48,z+.405,.087,6.17,.07,bronze);
   b(x+direction*1.07,3.82,z+.402,.074,4.92,.066,bronze);
  }
  b(x,4.34,z+.409,.11,5.93,.085,bronze);
  for(const y of [3.23,4.8,6.5,7.9])b(x,y,z+.405,2.68,.105,.095,bronze);
  b(x,1.9,z+.42,2.48,.82,.08,bronze);
 }
 for(let i=0;i<7;i++){
  const depth=11.15-i*.57;
  b(0,.11+i*.15,3.7+depth*.11,25.2-i*.3,.28,depth,trim);
 }
 b(0,.10,12.5,39.7,.19,16.8,trim);
 for(const side of [-1,1]){
  b(side*9.5,.66,17.5,1.31,1.25,1.31,trim);b(side*9.5,1.5,17.5,.23,.52,.23,bronze);
  b(side*21.4,1.41,12.8,.075,2.7,.075,bronze);
  b(side*20.5,8.39,2.72,.19,10.1,.16,bronze);
  b(side*20.49,6.74,2.82,1.35,5.7,.09,side===-1?bronze:dark);
 }
 // The distant silhouette of the equestrian sculpture is modeled, not a scalable plate.
 b(0,.43,18.8,3.4,.5,3.0,trim);
 b(0,1.49,18.8,2.7,1.73,2.42,dark);
 const blob=(x,y,z,w,h,d)=>{const g=new T.SphereGeometry(1,9,6);g.scale(w,h,d);place(g,bronze,x,y,z);};
 blob(0,3.72,18.8,.41,.47,1.1);blob(0,4.14,19.64,.30,.41,.37);blob(0,4.38,19.91,.24,.19,.4);
 blob(0,4.43,18.6,.30,.62,.32);blob(0,5.02,18.65,.19,.33,.20);
 const arm=(a,d,r)=>{
  const A=new T.Vector3(...a),D=new T.Vector3(...d),V=D.clone().sub(A),g=new T.CylinderGeometry(r*.72,r,V.length(),6);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),V.normalize()));
  const p=A.lerp(D,.5);
  place(g,bronze,p.x,p.y,p.z);
 };
 for(const s of [-1,1]){
  arm([s*.18,4.68,18.65],[s*.72,4.57,18.53],.093);arm([s*.72,4.57,18.53],[s*1.27,4.63,18.59],.071);
  arm([s*.29,3.61,19.45],[s*.29,2.46,19.45],.15);arm([s*.30,3.74,18.05],[s*.31,2.46,17.91],.13);
 }
 for(const [material,items] of groups){
  const geo=mergeGeometries(items);items.forEach(g=>g.dispose());
  if(geo){const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);}
 }
 return {
  group,update(night,pos){
   group.visible=Math.hypot(pos.x-origin.x,pos.z-origin.z)<2300;
   hot.emissiveIntensity=.25+night*1.33;glass.emissiveIntensity=night*.67;
  },
  dispose(){for(const o of group.children)o.geometry.dispose();materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());group.removeFromParent();}
 };
}
