import * as T from 'three';
import {createHallMaterials} from './interchange-hall-materials.js';
import {visitPavement} from './hall-pavement.js';

export const V=(x=0,y=0,s=0)=>new T.Vector3(x,y,-s);
const up=V(0,1);
const bend=(a,b)=>new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize());
const tilt=(a,b,c)=>new T.Quaternion().setFromEuler(new T.Euler(a,b,c,'YXZ'));

// Local coordinates in metres: +s points from the platform towards the exit.
// Large surfaces have metre UVs and baked occlusion. Repeated hardware of
// each kind shares a single draw call, irrespective of the number of stairs.
export function fareKit(scene,quality,profile,option){
 const pavement=profile?.paid?visitPavement(profile.id,option):null;
 const props=createHallMaterials(quality,{surface:true,visit:true,pavement});
 const {mat:m,materials,textures,standard,basic,environment}=props;
 const chip=(c,params)=>standard({color:c,roughness:.63,...params});
 const tile=(base,color)=>{
  const copy=base.clone();copy.color.set(color);materials.add(copy);return copy;
 };
 Object.assign(m,{
   ochre:tile(m.offWhite,0xf37d3b),tanPaver:tile(m.paver,0xf7d2b3),charcoal:tile(m.floor,0xaeb5c6),
   porcelain:tile(m.offWhite,0xdfd4c7),biscuit:tile(m.offWhite,0xffe3b8),concrete:chip(0x928c80),
   turf:chip(0x48543b),leaf:chip(0x627650),olive:chip(0x665939),wood:chip(0x795132),
   steam:chip(0xb5b1a6),lead:chip(0x535658),silver:chip(0xc5c7be,{metalness:.67,roughness:.29}),
   fascia:chip(0xb3b9b9,{metalness:.45,roughness:.28}),tar:chip(0x151a1b,{metalness:.38,roughness:.32}),
   blue:chip(0x205588),yellow:chip(0xe2ac2a),ink:chip(0x212729),
   amber:basic({color:new T.Color(2.43,.86,.15)}),
   ceiling:tile(m.paint,0x928f84),sienna:tile(m.brick,0xf0b197),
   pewter:tile(m.paver,0xc9d1db),sand:tile(m.step,0xf8ede0),
   slate:tile(m.blackTile,0x819ba3),ivory:tile(m.offWhite,0xfff3dc),
   chromeGlass:standard({color:0xb4dccb,transparent:true,opacity:.19,metalness:.28,
    roughness:.18,side:T.DoubleSide,depthWrite:false}),
   sidelight:basic({color:new T.Color(.66,.79,.84),side:T.DoubleSide}),
   fire:basic({color:new T.Color(.13,1.46,.57)})
 });
 if(profile?.shaft){
  const brushed=tile(m.cladding,0xffffff);
  // Satin finish, a cooler reflected room and a strip of indirect ceiling
  // light. This belongs to the long runs, not the folding rubber belts.
  brushed.emissive.set(0x343536);
  brushed.metalness=.38;brushed.roughness=.28;
  const lid=tile(m.cladding,0xf9fcff);
  lid.emissive.set(0x6e7076);lid.metalness=.39;
  const skirt=tile(brushed,0xfafcff);
  Object.assign(m,{brushed,skirt,lid,cast:chip(0x917055,{metalness:.69,roughness:.32,emissive:0x291505}),
   patina:chip(0xcd9961,{metalness:.57,roughness:.28}),
   enamel:chip(0xdedad1,{roughness:.41,emissive:0x393832})});
 }
 scene.environment=environment;scene.environmentIntensity=profile?.shaft ? .83 : .43;
 const geo=new Set(),sheets=new Map(),batches=new Map(),signs=new Map();
 function remember(g){
  geo.add(g);
  const n=g.attributes.position.count;
  g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(n*3).fill(1),3));
  return g;
 }
 const cube=remember(new T.BoxGeometry(1,1,1));
 const tubeGeo=remember(new T.CylinderGeometry(1,1,1,quality==='low'?14:24));
 const ball=remember(new T.SphereGeometry(1,12,8));
 const face=remember(new T.PlaneGeometry(1,1));
 const bush=remember(new T.IcosahedronGeometry(1,1));
 const obj=new T.Object3D();
 function place(g,m,x,y,s,w,h,d,rot=null,shade=null){
  if(!m)throw Error('Unknown fare hall material');
  if(!batches.has(g))batches.set(g,new Map());
  const buckets=batches.get(g);
  if(!buckets.has(m))buckets.set(m,[]);
  obj.position.set(x,y,-s);obj.scale.set(w,h,d);
  if(typeof rot==='number')obj.rotation.set(0,rot,0);
  else if(rot)obj.quaternion.copy(rot);
  else obj.quaternion.identity();
  obj.updateMatrix();
  buckets.get(m).push({matrix:obj.matrix.clone(),shade});
 }
 const box=(x,y,s,w,h,d,m,q,tone)=>place(cube,m,x,y,s,w,h,d,q,tone);
 const dot=(x,y,s,w,h,d,m)=>place(ball,m,x,y,s,w,h,d);
 const shrub=(x,y,s,w,h,d,m,rot)=>place(bush,m,x,y,s,w,h,d,rot);
 const plate=(x,y,s,w,h,m,rot)=>place(face,m,x,y,s,w,h,1,rot);
 function tube(x,y,s,u,v,t,r,m){
  const a=V(x,y,s),b=V(u,v,t),l=a.distanceTo(b);
  if(l>1e-6)place(tubeGeo,m,(x+u)*.5,(y+v)*.5,(s+t)*.5,r,l,r,bend(a,b));
 }
 function beam(x,y,s,u,v,t,w,d,m){
  const a=V(x,y,s),b=V(u,v,t),l=a.distanceTo(b);
  if(l>1e-6)place(cube,m,(x+u)*.5,(y+v)*.5,(s+t)*.5,w,l,d,bend(a,b));
 }
 function quad(m,points,uv,light=[1,1,1,1]){
  if(!sheets.has(m))sheets.set(m,{v:[],t:[],l:[]});
  const {v,t,l}=sheets.get(m);
  for(const i of [0,1,2,0,2,3]){
   const [x,y,s]=points[i],a=light[i];
   v.push(x,y,-s);t.push(...uv[i]);l.push(a,a,a);
  }
 }
 function horizontal(m,a,b,l,r,y,z=y,tones){
  quad(m,[[l,y,a],[r,y,a],[r,z,b],[l,z,b]],[[l,a],[r,a],[r,b],[l,b]],tones);
 }
 function wall(m,x,a,b,y,z,base=0,top=2.7,tones=[.72,.72,1,1]){
  quad(m,[[x,y+base,a],[x,z+base,b],[x,z+top,b],[x,y+top,a]],
    [[a,base],[b,base],[b,top],[a,top]],tones);
 }
 function across(m,s,l,r,y,z,tones=[.64,.64,1,1]){
  quad(m,[[l,y,s],[r,y,s],[r,z,s],[l,z,s]],[[l,y],[r,y],[r,z],[l,z]],tones);
 }
 const decal=(key,w,h,draw)=>{
  if(typeof document==='undefined')return m.ink;
  if(signs.has(key))return signs.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.imageSmoothingEnabled=true;
  const fill=(c,x,y,l,d)=>{ctx.fillStyle=c;ctx.fillRect(x,y,l,d)};
  const label=(str,x,y,size,col,max=w-8,weight=700)=>{
    ctx.fillStyle=col;ctx.font=weight+' '+size+'px Arial,Helvetica,sans-serif';ctx.fillText(str,x,y,max);
  };
  draw({ctx,w,h,fill,label});
  const texture=new T.CanvasTexture(canvas);textures.add(texture);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=quality==='low'?2:8;
  const name=basic({map:texture,toneMapped:false,alphaTest:.08});
  signs.set(key,name);return name;
 };
 function finish(){
  for(const [m,{v,t,l}]of sheets){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(v,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(t,2));
   g.setAttribute('color',new T.Float32BufferAttribute(l,3));
   g.computeVertexNormals();g.computeBoundingSphere();geo.add(g);scene.add(new T.Mesh(g,m));
  }
  for(const [g,groups]of batches)for(const [m,list]of groups){
   const mesh=new T.InstancedMesh(g,m,list.length);
   list.forEach(({matrix,shade},i)=>{
    mesh.setMatrixAt(i,matrix);
    if(shade!=null)mesh.setColorAt(i,new T.Color().setScalar(shade));
   });
   mesh.computeBoundingSphere();scene.add(mesh);
  }
  batches.clear();sheets.clear();signs.clear();
 }
 function dispose(){
  scene.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
  for(const g of geo)g.dispose();
  for(const m of materials)m.dispose();
  for(const t of textures)t.dispose();
  materials.clear();textures.clear();geo.clear();
  scene.environment=null;scene.clear();
 }
 return {scene,m,quality,box,dot,tube,beam,plate,wall,horizontal,across,quad,shrub,decal,tilt,finish,dispose};
}
