import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),atlas=new Map();
const charts={
 maya:{h:1.67,r:83,z:90,center:-4,y:96,top:155},
 sam:{h:1.77,r:96,z:111,center:-4,y:101,top:175},
 harper:{h:1.69,r:91,z:102,center:-3,y:101,top:171}
};
const tones=[0x38434d,0x4c4039,0x414a37,0x5b3d45,0x6e6654];
const knit=new T.MeshStandardMaterial({name:'Rider · winter hat',vertexColors:true,
 roughness:.915,metalness:0,envMapIntensity:.54});
export function platformHat(id,phase,style,weather){
 if(!charts[id])return null;
 let x=Math.imul((Math.floor(phase*21227)^(style*0x7841)),0x9e3779b9);
 x=Math.imul(x^(x>>>15),0xc2b2ae35);x^=x>>>16;
 const f=(x>>>0)/4294967296;
 // Over-ear headphones compete with an ear-covering cuff; coexistence
 // with wire frames and earbuds is harmless.
 if(weather==='snow'||weather==='ice')return f<.51?'knit':f<.57?'cap':null;
 return f<.045?'knit':f<.198?'cap':null;
}
function build(f,kind,lod,tone){
 const near=lod==='near',steps=near?64:22,parts=[], base=new T.Color(tones[tone]);
 function crown(layers,cuff=false){
  const xyz=[],colors=[],index=[],color=new T.Color();
  for(let j=0;j<layers.length;j++){
   const [y,w,d,rib=0]=layers[j];
   for(let k=0;k<steps;k++){
    const a=k*2*Math.PI/steps,c=Math.cos(a),s=Math.sin(a);
    const knitRib=kind==='knit'?(near?.89:.28)*Math.cos(k*Math.PI)*(cuff?1.14:.42):0;
    const shape=(.96+.04*Math.cos(a*6))*(kind==='cap'?2.15:1);
    const seam=kind==='cap'?1.21*Math.pow(Math.abs(Math.cos(a*3)),7)-.31:0;
    const lift=cuff?c*1.2:0;
    xyz.push(s*(w+shape+rib+knitRib),y+(2.4*c+lift)*(j===0?1:.70),f.center+c*(d+knitRib)+seam);
    const irregular=.974+.046*Math.sin(39*a+.49*j)+.051*Math.cos(7*a+.81*j);
    color.copy(base).multiplyScalar((cuff?.91:1.05)*irregular+(near&&kind==='knit'?.036*Math.cos(k*Math.PI):0));
    colors.push(color.r,color.g,color.b);
    if(j>0){
     const q=(k+1)%steps,A=(j-1)*steps+k,B=(j-1)*steps+q,C=j*steps+k,D=j*steps+q;
     index.push(A,B,C,B,D,C);
    }
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeVertexNormals();
  parts.push(g.toNonIndexed());g.dispose();
 }
 function cloth(g,c){
  const o=g.index?g.toNonIndexed():g,arr=new Float32Array(o.attributes.position.count*3);
  for(let i=0;i<arr.length;i+=3)c.toArray(arr,i);
  o.setAttribute('color',new T.Float32BufferAttribute(arr,3));o.deleteAttribute('uv');
  parts.push(o);if(o!==g)g.dispose();
 }
 function line(points,r,c){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
  cloth(new T.TubeGeometry(path,near?points.length*2:points.length-1,r,near?4:3,false),base.clone().multiplyScalar(c));
 }
 const {r,z,top}=f,y=f.y+(kind==='cap'?12:0);
 if(kind==='knit'){
  crown([[y-16,r+7,z+7],[y-5,r+9,z+8],[y+13,r+8,z+8],[top-24,r-1,z-1],
    [top-6,r*.80,z*.76],[top+7,r*.56,z*.51],[top+16,r*.25,z*.22],[top+18,1,1]]);
  crown([[y-20,r+6,z+5],[y-17,r+10,z+10,1.9],[y+6,r+11,z+11,1.8],[y+10,r+8,z+8]],true);
  const tags=new T.BoxGeometry(17,10,1.5).rotateY(-.34).translate(-43,y-6,f.center+z*.895+4);
  cloth(tags,new T.Color(0x84674a));
 }else{
  crown([[y-7,r+1,z+3],[y-1,r+6,z+6],[y+13,r+5,z+6],[top-20,r-4,z-3],[top-4,r*.79,z*.80],
   [top+7,r*.48,z*.51],[top+12,r*.18,z*.19],[top+12,1,1]]);
  crown([[y-8,r+3,z+5],[y-6,r+6,z+7],[y+0,r+5,z+6]],true);
  cloth(new T.SphereGeometry(5,near?8:5,near?5:3).scale(1,.51,1).translate(0,top+13,f.center),base);
  const span=near?20:12,xyz=[],ids=[],topTrace=[];
  for(let j=0;j<=span;j++){
   const x=(j/span*2-1)*r*.88,u=x/r;
   const hinge=z*Math.sqrt(1-u*u)+f.center-1;
   const depth=(67-23*Math.abs(u)**2)*Math.sqrt(Math.max(0,1-(u*.95)**4));
   const adj=-16*u*u;
   for(const q of [0,1])xyz.push(x,y+adj-(7+6*u*u)*q,hinge+depth*q);
   topTrace.push([x,y+adj-(7+6*u*u),hinge+depth]);
   if(j){const a=(j-1)*2,b=j*2;ids.push(a,a+1,b,b,a+1,b+1);}
  }
  const g=new T.BufferGeometry(), v=xyz.length/3;
  const bottom=xyz.map((n,i)=>i%3===1?n-1.4:n);
  for(let i=0,L=ids.length;i<L;i+=3)ids.push(v+ids[i],v+ids[i+2],v+ids[i+1]);
  g.setAttribute('position',new T.Float32BufferAttribute([...xyz,...bottom],3));g.setIndex(ids);
  g.computeVertexNormals();cloth(g,base.clone().multiplyScalar(.88));
  line(topTrace,1.35,.60);
  if(near)line(topTrace.map(([x,y,z])=>[x,y+.95,z-3.0]),.46,1.39);
 }
 const g=mergeGeometries(parts);for(const p of parts)p.dispose();g.computeBoundingSphere();return g;
}
export function addHeadwear(root,head,style,kind,lod,phase){
 const fit=charts[style.id];
 if(!fit||!kind||!head)return null;
 const tint=(Math.floor(phase*13811)>>>0)%tones.length;
 const key=style.id+'/'+kind+'/'+lod+'/'+tint;
 if(!atlas.has(key))atlas.set(key,build(fit,kind,lod,tint));
 const m=new T.Mesh(atlas.get(key),knit);
 m.name='Rider · '+kind;
 head.updateWorldMatrix(true,false);
 const rest=head.matrixWorld.clone().invert().multiply(root.matrixWorld);rest.setPosition(0,0,0);
 const scale=style.height/fit.h*.001;
 m.matrix.copy(rest.scale(V(scale*(style.width??1),scale,scale)));m.matrixAutoUpdate=false;head.add(m);
 return m;
}
