import * as T from 'three';
import {photoLayer} from './materials.js';

// Do not tile the same stretch of stains across the whole plaza. Blend
// low-frequency weathering with the metre-registered material scans.
const toScan=id=>photoLayer(id);
const vec=v=>new T.Vector2(v[0],v[1]);
const range={brick:1.90,concrete:1.80};
const shaders={
 brick:['kenmore_brick',.68,.52],
 concrete:['kenmore_concrete',.32,.74],
};
export function kenmorePavedMaterial(kind,angle){
 const [name,wear,base]=shaders[kind],source=toScan(name);
 if(!source)return null;
 const map=source.clone();map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
 const pack=toScan(name+'_arm'),normal=toScan(name+'_n'),cfg={value:vec([wear,base])},wet={value:0};
 const m=new T.MeshStandardMaterial({color:0xffffff,map,roughness:.91,
   ...(pack?{roughnessMap:pack,aoMap:pack,aoMapIntensity:.29}:{}),
   ...(normal?{normalMap:normal,normalScale:vec([.60,.60])}:{}),side:T.DoubleSide});
 m.name='Kenmore · '+kind+' photometric pavement';
 m.userData.damp=wet;m.userData.kenmoreUv={size:range[kind],angle};m.userData.kenmoreTag=kind;
 m.customProgramCacheKey=()=> 'Kenmore pavement wet v2';
 m.onBeforeCompile=s=>{
  s.uniforms.kmWet=wet;s.uniforms.kmMat=cfg;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 kenmoreP;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nkenmoreP=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
   uniform float kmWet; uniform vec2 kmMat; varying vec3 kenmoreP;
   float knh(vec2 p){return fract(sin(dot(p,vec2(93.31,32.79)))*47183.413);}
   float knv(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(knh(i),knh(i+vec2(1.,0.)),f.x),mix(knh(i+vec2(0.,1.)),knh(i+vec2(1.)),f.x),f.y);}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
     vec2 site=kenmoreP.xz;float k=knv(site*.48+vec2(71.9,27.2));
     float broaderNoise=knv(site*.187+vec2(17.4,39.4));
     float soot=smoothstep(.38,.80,broaderNoise*.57+k*.43);
     float moisture=kmWet*(.38+.62*soot);
     float pale=smoothstep(.76,.95,knv(site*1.37))*.065;
     diffuseColor.rgb*=kmMat.y+.40+(k-.48)*.18-soot*(kmMat.x*.21)-moisture*.27;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.202,.210,.202),pale);
   `)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-kmWet*(.10+soot*.50),.34,.96);`);
 };
 return m;
}
export function kenmorePavingUV(mesh,factor,angle=0){
 let {geometry:g}=mesh;
 const uv=g.attributes.uv,p=g.attributes.position,normal=g.attributes.normal;if(!uv||!p)return;
 const cfg=mesh.material.userData?.kenmoreUv;
 if(!cfg){for(let i=0;i<uv.count;i++){
  if(angle&&Math.abs(normal.getY(i))>.77){
   const x=p.getX(i),z=p.getZ(i);uv.setXY(i,(x*Math.cos(angle)+z*Math.sin(angle))*factor,(-x*Math.sin(angle)+z*Math.cos(angle))*factor);
  }else uv.setXY(i,uv.getX(i)*factor,uv.getY(i)*factor);
 }uv.needsUpdate=true;return;}
 const size=cfg.size,c=Math.cos(cfg.angle),s=Math.sin(cfg.angle);
 for(let i=0;i<uv.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  uv.setXY(i,(x*c+z*s)/size,(-x*s+z*c)/size);
 }
 uv.needsUpdate=true;
}
