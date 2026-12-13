import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const stock=new Map();
const material=new T.MeshStandardMaterial({name:'Rider · commuter objects',vertexColors:true,roughness:.784,metalness:.014,envMapIntensity:.55});
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function object(kind,variant,lod){
 const parts=[],near=lod==='near';
 function part(g,value){
  const c=new T.Color(value),count=g.attributes.position.count,colors=new Float32Array(count*3);
  for(let i=0;i<count;i++)c.toArray(colors,i*3);
  g.setAttribute('color',new T.BufferAttribute(colors,3));g.deleteAttribute('uv');
  parts.push(g.index?g.toNonIndexed():g);if(g.index)g.dispose();
 }
 function box(x,y,z,w,h,d,c,fold=0){
  part(new T.BoxGeometry(w,h,d).rotateY(fold).translate(x,y,z),c);
 }
 if(kind==='coffee'){
  const profile=(y,dx,w,c)=>part(new T.LatheGeometry(w.map(([radius,yy])=>new T.Vector2(radius,y+yy)),near?24:13).translate(0,0,dx),c);
  profile(0,0,[[.000,-.063],[.029,-.063],[.030,-.060],[.031,-.056],[.041,.050],[.039,.052],[0,.052]],variant?0xece0ca:0xe2dfd6);
  profile(0,0,[[.0389,.041],[.0438,.046],[.0448,.051],[.0441,.056],[.0357,.058],[.0349,.064],[.0319,.065],[.025,.062],[0,.063]],variant?0x292e2c:0x49423c);
  profile(0,0,[[.032,-.034],[.036,-.032],[.0385,.018],[.0365,.024],[.0339,.025]],variant?0xa27c50:0xb4946f);
  if(near){
   for(const y of [-.029,-.018,-.006,.006,.018]){
    const x=Math.abs(y+.029)*.081+.0348;
    profile(0,0,[[x,y-.0005],[x+.0019,y],[x,y+.0010]],0xa0825c);
   }
   box(0,.0635,.024,.016,.001,.007,0x171a19);
  }
 }else{
  const color=[0x8b432a,0x28394c,0x56634b,0x9b7560][variant%4];
  // Two well-thumbed blocks, open but not forced flat. Across the spine,
  // the blank gutter and short printed rows read as paper, not a screen.
  for(const sign of [-1,1]){
   const a=sign*.172,mid=sign*.049,z=-.004;
   box(mid,0,z-.004,.096,.161,.0024,color,a);
   box(mid,0,z+.002,.093,.154,.0073,0xdfd6be,a);
   box(mid,0,z+.006,.093,.152,.0017,0xece1ca,a);
   if(near){
    for(let j=0;j<13;j++){
     const x=mid+Math.sin(j*2.4+sign)*.006;
     box(x,.058-j*.0092,z+.0077-(x-mid)*Math.sin(a),.058+(j%5)*.002,.0010,.00017,0x9e9486,a);
    }
    box(mid,-.067,z+.0079,.009,.0012,.00022,0x73665b,a);
   }
  }
  box(0,0,-.0108,.008,.161,.004,color);
 }
 const g=mergeGeometries(parts);for(const p of parts)p.dispose();g.computeBoundingSphere();return g;
}
export function createRiderProp(visual,kind,phase,lod){
 if(!kind)return null;
 const variant=Math.floor(phase*1.61)%(kind==='coffee'?2:4),key=kind+'/'+variant+'/'+lod;
 if(!stock.has(key))stock.set(key,object(kind,variant,lod));
 const mesh=new T.Mesh(stock.get(key),material);
 mesh.name='Rider · '+kind;mesh.visible=false;visual.add(mesh);
 const x=V(),y=V(),z=V(),rot=new T.Matrix4(),q=new T.Quaternion(),w=new T.Quaternion();
 return {mesh,update(contact){
  mesh.visible=Boolean(contact?.prop&&contact.prop.kind===kind);
  if(!mesh.visible)return;
  const {anchor,right,forward}=contact.prop;
  visual.worldToLocal(mesh.position.copy(anchor));
  if(kind==='coffee'){
   y.set(0,1,0);z.copy(forward);z.y=0;z.normalize();x.crossVectors(y,z);
  }else{
   x.copy(right).negate();z.copy(forward).multiplyScalar(-.64);z.y=.768;z.normalize();y.crossVectors(z,x).normalize();
  }
  rot.makeBasis(x,y,z);
  mesh.quaternion.copy(visual.getWorldQuaternion(q).invert().multiply(w.setFromRotationMatrix(rot)));
 }};
}
