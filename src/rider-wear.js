// Millimetres in the unposed head's frame. Dimensions come from the four
// bundled meshes (not facial measurements of riders in field photographs).
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const fit={
 maya:  {height:1.67,width:1,   cx:32,cy:36,lens:112,ear:88,ey:24,ez:-7,top:165},
 sam:   {height:1.77,width:1,   cx:32,cy:40,lens:115,ear:84,ey:29,ez:-9,top:175},
 harper:{height:1.69,width:1,   cx:31,cy:37,lens:111,ear:87,ey:25,ez:-8,top:166},
 jordan:{height:1.85,width:1.03,cx:34,cy:38,lens:123,ear:87,ey:27,ez:-7,top:189}
};
const parts=new Map();
const hardware=new T.MeshStandardMaterial({name:'Rider · accessories',vertexColors:true,
 roughness:.48,metalness:.24,envMapIntensity:1.25});
// Thin enough to read the eyes and eyelashes underneath, but not colorless
// in a passing pool of light. A lens never writes over its own frame.
const glass=new T.MeshStandardMaterial({name:'Rider · lenses',color:0xa1c8cb,
 transparent:true,opacity:.105,depthWrite:false,roughness:.19,metalness:.24,envMapIntensity:1.9});
const body=0x22262b, graphite=0x3b4148, cloth=0x1c1e21, ivory=0xecebea, bevel=0x85868a;
export function faceAccessory(id,style,phase){
 // Keep this independent of the platform seed; changing the wardrobe should
 // not change passenger routes or train exchanges. Stable across LOD swaps.
 let k=Math.imul((Math.floor(phase*100003)^Math.imul(style+11,127)),0x9e3779b9);
 k=Math.imul(k^(k>>>16),0x45d9f3b);
 const u=(k>>>0)/4294967296;
 if(u<.31)return u<.16?'wire':'acetate';
 if(u<.47)return 'buds';
 if(u<.55&&id!=='jordan')return 'headphones';
 return null;
}
function build(f,kind,far){
 const shell=[],lenses=[];
 function part(g,c){
  if(c==null){lenses.push(g);return}
  const p=g.getAttribute('position'),color=new T.Color(c),data=new Float32Array(p.count*3);
  for(let j=0;j<p.count;j++)color.toArray(data,3*j);
  g.setAttribute('color',new T.BufferAttribute(data,3));shell.push(g);
 }
 function line(points,r,c,steps=points.length-1,closed=false){
  const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)),closed);
  part(new T.TubeGeometry(curve,steps,r,far?3:5,closed),c);
 }
 function oval(x,y,z,w,h,d,c){
  const m=new T.SphereGeometry(1,far?7:12,far?4:7);
  part(m.scale(w,h,d).translate(x,y,z),c);
 }
 const {cx,cy,lens,ear,ey,ez,top}=f;
 if(kind==='wire'||kind==='acetate'){
  const wire=kind==='wire',rim=wire?0x877358:0x261f20,r=wire?1.1:2.15;
  const W=cx-6.8,H=wire?21:18;
  const step=far?12:28;
  for(const s of [-1,1]){
   const loop=[],flat=[];
   for(let j=0;j<step;j++){
    const a=2*Math.PI*j/step;
    const e=t=>Math.sign(t)*Math.pow(Math.abs(t),wire?.89:.58);
    const u=e(Math.cos(a)),v=e(Math.sin(a)),dz=-4*u+1.65*v;
    const pt=[s*(cx+u*(W+v*1.3)),cy+v*H+1.2,lens+dz+.7];
    loop.push(pt);flat.push(...pt);
   }
   line(loop,r,rim,step,true);
   if(!far){
    const m=new T.BufferGeometry();
    m.setAttribute('position',new T.Float32BufferAttribute(flat,3));
    const faces=[];
    for(let j=1;j<=step-2;j++)faces.push(...(s>0?[0,j,j+1]:[0,j+1,j]));
    m.setIndex(faces);m.computeVertexNormals();part(m,null);
   }
   const hinge=cx+W;
   line([[s*(hinge-1),cy+8,lens-3],[s*(hinge+8),cy+8,lens-7],
    [s*(ear-8),cy+5,50],[s*(ear-6),ey+22,ez+9],[s*(ear-6),ey+15,ez-14]],
    wire?1.32:2.55,rim,far?5:11);
   if(!far)oval(s*(hinge+5),cy+8,lens-4.1,1.9,1.15,1.2,0xdbc198);
  }
  line([[-8,cy+6,lens+3],[0,cy+8.5,lens+5],[8,cy+6,lens+3]],r,rim,far?2:5);
 }else if(kind==='buds'){
  for(const s of [-1,1]){
   oval(s*(ear+1),ey-3,ez+8,8,9.2,8.1,ivory);
   line([[s*(ear+5),ey,ez+10],[s*(ear+5),ey-17,ez+13],
    [s*(ear+4),ey-22,ez+15]],3.35,ivory,4);
   if(!far)oval(s*(ear+8.8),ey-.9,ez+8,1,2.8,1.56,body);
  }
 }else if(kind==='headphones'){
  for(const s of [-1,1]){
   const X=s*(ear+8);
   oval(X,ey+1,ez,17,44,37,cloth);
   oval(X+s*10,ey+1,ez,13,43,35,graphite);
   oval(X+s*13,ey+1,ez,13.5,38.5,30.7,body);
   if(!far){
    oval(X+s*26,ey+1,ez,1.3,28.5,23.5,graphite);
    line([[X+s*16,ey+4,ez+3],[X+s*13,ey+28,ez+4],[X+s*3,ey+62,ez+3]],5,body,7);
    oval(X+s*9,ey+48,ez+3,6.2,6.7,5.8,bevel);
   }
  }
  const arc=[];
  for(let i=0;i<=10;i++){
   const a=(.09+.82*i/10)*Math.PI;
   arc.push([(ear+14)*Math.cos(a),ey+4+(top-ey+3)*Math.sin(a),ez+3]);
  }
  line(arc,6.8,body,far?10:18);
  if(!far)line(arc.map(([x,y,z])=>[x,y,z-8.1]),5.5,cloth,18);
 }
 const main=mergeGeometries(shell),lensGeo=lenses.length?mergeGeometries(lenses):null;
 for(const g of [...shell,...lenses])g.dispose();
 return {main,lensGeo};
}

export function fitAccessory(root,head,style,kind,lod){
 const f=fit[style.id];
 if(!kind||!f||!head)return null;
 const key=style.id+'/'+kind+'/'+lod;
 if(!parts.has(key))parts.set(key,build(f,kind,lod==='far'));
 const {main,lensGeo}=parts.get(key);
 const mesh=new T.Mesh(main,hardware);
 mesh.name='Rider · accessory · '+kind;
 if(lensGeo){
  const lens=new T.Mesh(lensGeo,glass);lens.name='Rider · accessory · lenses';mesh.add(lens);
 }
 // Solve in the rest frame. Camera-facing rotations, phone poses, gait,
 // carriage sway, and LOD swaps are all inherited directly from the head.
 head.updateWorldMatrix(true,false);
 const rest=head.matrixWorld.clone().invert().multiply(root.matrixWorld);
 rest.setPosition(0,0,0);
 const k=style.height/f.height*.001;
 mesh.matrix.copy(rest.scale(V(k*(style.width??1)/f.width,k,k)));
 mesh.matrixAutoUpdate=false;head.add(mesh);
 return mesh;
}
