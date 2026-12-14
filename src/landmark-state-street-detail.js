import {stateNoise,mapped} from './landmark-state-materials.js';

// World-scale wear: these aren't pasted photographs, and the same microtexture
// spans adjacent slabs without a bright UV repeat. Derivative fading keeps the
// narrow recesses and chips quiet at the gable/skyline framing distance.
export function stateStreetFinish(material,kind){
 const prior=material.onBeforeCompile,cache=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.vertexShader='varying vec3 typedStreetPoint;\nvarying vec2 typedStreetBrick;\n'+shader.vertexShader.replace(
   '#include <worldpos_vertex>',`#include <worldpos_vertex>
     vec4 srcStreetPoint=vec4(transformed,1.);
     #ifdef USE_INSTANCING
      srcStreetPoint=instanceMatrix*srcStreetPoint;
     #endif
     typedStreetPoint=(modelMatrix*srcStreetPoint).xyz;
     typedStreetBrick=srcStreetPoint.xz;`);
  shader.fragmentShader=`varying vec3 typedStreetPoint;
   varying vec2 typedStreetBrick;
   float sHash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   float sNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(sHash(i),sHash(i+vec2(1,0)),f.x),
               mix(sHash(i+vec2(0,1)),sHash(i+1.),f.x),f.y);
   }\n`+shader.fragmentShader;
  const chunk=kind==='paint'?`
   vec2 q=typedStreetPoint.xz;
   float m=sNoise(q*11.7)+.71*sNoise(q*49.3)+.35*sNoise(q*121.9);
   float wear=smoothstep(1.23,1.72,m)*.53;
   float drag=smoothstep(.38,.71,sNoise(vec2(q.x*.81,q.y*5.7)));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.067,.065,.060),wear+drag*.16);
  `:kind==='brick'?`
   vec2 b=typedStreetBrick;
   vec2 p=vec2(.981*b.x-.193*b.y,.193*b.x+.981*b.y)/vec2(.204,.101);
   p.x+=mod(floor(p.y),2.)*.5;
   vec2 v=fract(p),id=floor(p),e=min(v,1.-v);
   vec2 a=max(vec2(.0001),fwidth(p))*.65;
   float inside=smoothstep(.021-a.x,.021+a.x,e.x)*smoothstep(.042-a.y,.042+a.y,e.y);
   float variation=sHash(id);
   float dirt=sNoise(b*1.52)*.23+sNoise(b*19.53)*.19;
   float micro=(sNoise(b*102.)-.5)*.20*(1.-smoothstep(.13,1.5,fwidth(b.x)*90.+fwidth(b.y)*90.));
   vec3 clay=diffuseColor.rgb*(.83+.59*variation-dirt+micro);
   clay*=mix(vec3(.86,1.02,1.08),vec3(1.13,.94,.92),variation);
   float flatten=smoothstep(.20,2.5,max(a.x,a.y));
   diffuseColor.rgb=mix(vec3(.135,.097,.074)*(1.-dirt*.41),clay,mix(inside,.92,flatten));
  `:`
   vec3 q=typedStreetPoint;
   vec2 f=vec2(q.x+.768*q.z,q.y);
   float ss=sNoise(f*3.7), r=sNoise(f*64.);
   float grain=(r-.5)*(1.-smoothstep(.19,1.7,fwidth(f.x)*64.+fwidth(f.y)*64.));
   float skirting=(1.-smoothstep(.04,.98,q.y))*(.47+.53*ss);
   float drip=sNoise(vec2(f.x*15.,f.y*.65))*sNoise(vec2(f.x*1.19,f.y*.24));
   diffuseColor.rgb*=.891+.16*ss+.19*grain-.12*skirting-.11*smoothstep(.39,.77,drip);
  `;
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',chunk+'\n#include <roughnessmap_fragment>');
 };
 material.customProgramCacheKey=()=>cache+'/state-worn-'+kind;
 return material;
}

export function stateRoadGlyph(k,x,z,w,l,yaw,label){
 const {THREE:T,group}=k,rand=stateNoise(11483);
 const c=document.createElement('canvas');c.width=512;c.height=256;
 const g=c.getContext('2d');g.fillStyle='#c5bfb0';
 g.font='800 218px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(label,256,134,478);
 g.globalCompositeOperation='destination-out';
 for(let i=0;i<2600;i++){
  g.fillStyle='rgba(0,0,0,'+(.18+rand()*.75)+')';
  g.fillRect(rand()*512,rand()*256,.35+rand()*6,.45+rand()*3.9);
 }
 const m=stateStreetFinish(new T.MeshStandardMaterial({map:mapped(T,c,{tile:false}),alphaTest:.25,roughness:.86}),'paint');
 const mesh=new T.Mesh(new T.PlaneGeometry(w,l).rotateX(-Math.PI/2),m);
 mesh.rotation.y=yaw;mesh.position.set(x,-.115,z);mesh.receiveShadow=true;group.add(mesh);
}

export function stateSignal(k,one){
 const {mat,box,rod}=k,{x,y,z,yaw=0,live=-1,walk=false}=one;
 const c=Math.cos(yaw),s=Math.sin(yaw);
 const P=(u,h,v)=>[x+u*c+v*s,y+h,z-u*s+v*c];
 const B=(u,h,v,w,h0,d,m)=>box(...P(u,h,v),w,h0,d,m,yaw);
 const body=mat(0x232526,.75,.16),gable=mat(0x333734,.65,.20),gasket=mat(0x181c1b,.86),
  bolts=mat(0x797b72,.58,.34);
 const hot=[0xa73b29,0xae732e,0x3c8c67],cold=[0x3a231f,0x473720,0x253b30];
 if(walk){
  B(0,0,0,.258,.312,.145,body);
  B(0,0,.084,.218,.268,.033,gasket);
  B(0,.015,.144,.257,.018,.136,body);
  if(one.face)one.face(...P(0,-.015,.104),yaw);
  return;
 }
 B(0,0,0,.328,.879,.231,body);
 for(const a of [-.161,.161])B(a,0,-.003,.017,.851,.228,gable);
 for(const t of [-.43,.43]){
  B(0,t,0,.300,.037,.202,gasket);
  B(0,t-.023,-.084,.188,.035,.084,bolts);
 }
 for(let i=0;i<3;i++){
  const h=.286-i*.286;
  B(0,h,.127,.290,.252,.025,gasket);
  const fill=mat(i===live?hot[i]:cold[i],i===live?.39:.63,i===live?.09:.04);
  rod(P(0,h,.142),P(0,h,.162),.094,fill,13);
  rod(P(0,h,-.127),P(0,h,-.158),.039,bolts,10);
  // The peak of the hood is deeper than its sides; the lamp is recessed.
  for(let j=0;j<5;j++){
   const a=Math.PI*(.045+j*.182);
   rod(P(Math.cos(a)*.131,h+Math.sin(a)*.117,.139),
       P(Math.cos(a)*.132,h+Math.sin(a)*.119,.212+Math.sin(a)*.052),.023,body,7);
  }
  B(0,h-.127,.130,.28,.014,.027,gable);
 }
}
