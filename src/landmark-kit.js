import * as T from 'three';
import {urbanPlanting} from './landmark-trees.js';

// District geometry is authored east/south in metres. Numeric paints share
// one linear-light instance tint stream, not a separate draw per colour.
export function landmarkKit(id,quality='medium'){
 const group=new T.Group(),geometries=new Map(),materials=new Map(),batches=new Map(),solids=new Map();
 group.name='Street · '+id;
 const mat=(color,roughness=.82,metalness=0)=>{
  const key=color+'/'+roughness+'/'+metalness;
  if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness,metalness}));
  return materials.get(key);
 };
 const plain=mat(0xffffff);
 const keyOf=p=>p?.isMaterial?p:plain;
 const held=(key,fn)=>{
  if(!geometries.has(key))geometries.set(key,fn());
  return geometries.get(key);
 };
 const P=new T.Vector3(),B=new T.Vector3(),up=new T.Vector3(0,1,0),q=new T.Quaternion();
 const A=new T.Matrix4(),scale=new T.Vector3(),C=new T.Color();
 function batch(g,p,x,y,z,w,h,d,turn=0){
  if(!w||!h||!d)return;
  let m=keyOf(p),key=g.id+':'+m.id,b=batches.get(key);
  if(!b)batches.set(key,b={g,m,tint:m===plain,a:[],rgb:[]});
  P.set(x,y,z);scale.set(w,h,d);
  if(turn?.isQuaternion)q.copy(turn);else q.setFromAxisAngle(up,turn);
  A.compose(P,q,scale);b.a.push(...A.elements);
  if(b.tint){
   C.set(p?.isMaterial?0xffffff:p??0xffffff);
   b.rgb.push(C.r,C.g,C.b);
  }
 }
 function box(x,y,z,w,h,d,p,yaw=0){
  batch(held('box',()=>new T.BoxGeometry(1,1,1)),p,x,y,z,w,h,d,yaw);
 }
 function cyl(x,y,z,rt,rb,h,p,sides=16){
  const r=Math.max(rt,rb);
  if(!r)return;
  const a=+(rt/r).toFixed(3),b=+(rb/r).toFixed(3);
  const g=held('c'+a+'/'+b+'/'+sides,()=>new T.CylinderGeometry(a,b,1,sides));
  batch(g,p,x,y,z,r,h,r);
 }
 function rod(a,b,r,p,sides=8){
  const u=a.isVector3?a.toArray():a,v=b.isVector3?b.toArray():b;
  B.set(v[0]-u[0],v[1]-u[1],v[2]-u[2]);
  const h=B.length();if(h<1e-6)return;
  const mid=(i)=>(u[i]+v[i])*.5;
  batch(held('rod'+sides,()=>new T.CylinderGeometry(1,1,1,sides)),p,mid(0),mid(1),mid(2),r,h,r,q.setFromUnitVectors(up,B.normalize()));
 }
 function slab(points,y,depth,p){
  if(!points||points.length<3)return;
  let m=keyOf(p),s=solids.get(m);
  if(!s)solids.set(m,s={coords:[],uv:[],rgb:[]});
  const v=points.map(([x,z])=>new T.Vector2(x,z));
  if(T.ShapeUtils.isClockWise(v))v.reverse();
  const tri=T.ShapeUtils.triangulateShape(v,[]);
  C.set(p?.isMaterial?0xffffff:p);
  const emit=(pt,h,u=pt.x,t=pt.y)=>{
   s.coords.push(pt.x,h,pt.y);s.uv.push(u,t);
   if(m===plain)s.rgb.push(C.r,C.g,C.b);
  };
  for(const [a,b,c]of tri){
   emit(v[c],y);emit(v[b],y);emit(v[a],y);
   if(depth>0){emit(v[a],y-depth);emit(v[b],y-depth);emit(v[c],y-depth)}
  }
  if(depth>0)for(let i=0,j=v.length-1;i<v.length;j=i++){
   const a=v[j],b=v[i],u=a.distanceTo(b);
   emit(a,y,0,y);emit(b,y,u,y);emit(a,y-depth,0,y-depth);
   emit(b,y,u,y);emit(b,y-depth,u,y-depth);emit(a,y-depth,0,y-depth);
  }
 }
 const glass=m=>m?.transparent&&!m.alphaTest;
 const finish=()=>{
  for(const {g,m,a,tint,rgb}of batches.values()){
   const count=a.length/16;
   if(!count)continue;
   const obj=new T.InstancedMesh(g,m,count);
   obj.instanceMatrix.array.set(a);
   if(tint)obj.instanceColor=new T.InstancedBufferAttribute(new Float32Array(rgb),3);
   obj.receiveShadow=!glass(m);
   obj.castShadow=!glass(m)&&!m.isMeshBasicMaterial;
   obj.computeBoundingSphere();group.add(obj);
  }
  batches.clear();
  for(const [m,s] of solids){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(s.coords,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(s.uv,2));g.computeVertexNormals();
   let material=m;
   if(s.rgb.length){
    material=m.clone();material.vertexColors=true;
    g.setAttribute('color',new T.Float32BufferAttribute(s.rgb,3));
   }
   const obj=new T.Mesh(g,material);
   obj.receiveShadow=true;obj.castShadow=!glass(m)&&!m.isMeshBasicMaterial;
   group.add(obj);
  }
  solids.clear();
 };
 const lamps=new T.MeshStandardMaterial({color:0xf7edd7,emissive:0xffc57d,emissiveIntensity:.18,roughness:.31});
 function lamp(x,y,z,h=4){
  const metal=0x212d2e;
  cyl(x,y+.14,z,.14,.18,.28,metal,12);cyl(x,y+.42,z,.097,.126,.32,metal,12);
  cyl(x,y+(h-.04)*.5,z,.042,.073,h-1.02,metal,12);
  for(const v of [.205,.595,h-.555])cyl(x,y+v,z,.124,.124,.044,metal,12);
  cyl(x,y+h-.455,z,.163,.082,.148,metal,12);
  cyl(x,y+h-.248,z,.192,.135,.275,lamps,12);
  cyl(x,y+h-.079,z,.151,.192,.093,lamps,12);
  cyl(x,y+h+.016,z,.084,.206,.098,metal,12);
  cyl(x,y+h+.111,z,.027,.056,.126,metal,12);
  for(let i=0;i<4;i++){
   const a=i*Math.PI*.5+.41,u=Math.cos(a),v=Math.sin(a);
   rod([x+.14*u,y+h-.38,z+.14*v],[x+.183*u,y+h-.045,z+.183*v],.009,metal,5);
  }
 }
 function bench(x,y,z,a=0){
  const u=Math.cos(a),v=Math.sin(a),metal=0x2a3330;
  const t=(dx,dy,dz)=>[x+dx*u+dz*v,y+dy,z-dx*v+dz*u];
  for(const b of [-.687,.687]){
   for(const l of [-1,1]){
    rod(t(b,.013,l*.22),t(b,.45,l*.132),.028,metal);
    box(...t(b,.019,l*.219),.092,.036,.105,metal,a);
   }
   rod(t(b,.412,-.25),t(b,.412,.25),.029,metal);
   rod(t(b,.415,-.194),t(b,.925,-.322),.024,metal);
   rod(t(b,.43,.166),t(b,.645,.148),.018,metal);
   rod(t(b,.645,.148),t(b,.645,-.242),.023,metal);
  }
  for(let i=0;i<6;i++)box(...t(0,.46,.226-i*.085),1.877,.044,.071,i%2?0x8a6241:0x80543b,a);
  for(let i=0;i<5;i++)box(...t(0,.567+i*.083,-.19-i*.021),1.877,.066,.041,i%2?0x876040:0x714c34,a);
 }
 const plants=urbanPlanting({group,batch,held,rod,quality});
 const update=({night=0,rain=0,ordinal=220,time=0})=>{
  lamps.emissiveIntensity=.075+night*3.75;
  plain.roughness=.83-rain*.36;plants.update(ordinal,time);
 };
 return {id,quality,group,box,cyl,rod,slab,tree:plants.tree,bench,lamp,mat,THREE:T,finish,update};
}

export function disposeDistrict(group){
 const seen=new Set();
 const drop=a=>{if(!a||seen.has(a))return;seen.add(a);a.dispose?.()};
 group.traverse(o=>{
  if(o.isInstancedMesh)drop(o);
  drop(o.geometry);
  for(const m of [].concat(o.material||[])){
   for(const k in m)if(m[k]?.isTexture)drop(m[k]);
   drop(m);
  }
 });
 group.removeFromParent();
}
