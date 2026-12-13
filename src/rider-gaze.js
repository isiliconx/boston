// The four close-up rigs have a head bone but no facial bones or morphs.
// Build a small expressive layer once on their shared, quantized meshes.
// The head's inverse bind matrix puts every part in the same local frame,
// regardless of the coordinate system chosen by its original compressor.
import {Float32BufferAttribute,Vector3} from 'three';

// Millimetres from the head pivot to the centre of each eye in bind pose,
// and local height of the point where the lids come together.
const fit={
 maya:[27.332,31.487,71.111,-3.05],
 sam:[29.418,37.065,82.044,-4.17],
 harper:[28.712,36.482,74.811,-3.73],
 jordan:[28.992,39.267,83.278,-4.24]
};
const clamp=x=>Math.max(0,Math.min(1,x)), smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const kinds={body:'lid',eyelashes01:'lash','low-poly':'eye'};
const lipLine={maya:-28.8,sam:-37.8,harper:-26.4,jordan:-30.9};

export function fitRiderGaze(scene,id){
 const chart=fit[id];if(!chart)return;
 const [cx,cy,cz,seam]=chart,point=new Vector3(),delta=new Vector3();
 scene.traverse(o=>{
  if(!o.isSkinnedMesh||!o.geometry||!o.material)return;
  const kind=kinds[o.material.name?.split('.').at(-1)],g=o.geometry;
  if(!kind||g.morphAttributes.position)return;
  const head=o.skeleton.bones.findIndex(b=>b.name==='head');
  if(head<0)return;
  const fromBind=o.skeleton.boneInverses[head].clone().multiply(o.bindMatrix),toBind=fromBind.clone().invert();
  const positions=g.attributes.position;
  const add=(name)=>{
    const attr=new Float32BufferAttribute(new Float32Array(positions.count*3),3);
    attr.name=name;(g.morphAttributes.position??=[]).push(attr);return attr;
  };
  g.morphTargetsRelative=true;
  const blink=add('blink'),eyes=kind==='eye',lash=kind==='lash';
  const yaw=eyes&&add('lookX'),pitch=eyes&&add('lookY');
  const face=kind==='lid'&&add('jaw'),mouth=face&&add('setLips');
  const raw=toBind.elements;
  const store=(a,i,u,v,w)=>{
   delta.set((u*raw[0]+v*raw[4]+w*raw[8])*.001,(u*raw[1]+v*raw[5]+w*raw[9])*.001,(u*raw[2]+v*raw[6]+w*raw[10])*.001);
   a.setXYZ(i,delta.x,delta.y,delta.z);
  };
  for(let i=0;i<positions.count;i++){
   point.fromBufferAttribute(positions,i).applyMatrix4(fromBind).multiplyScalar(1000);
   const x=Math.abs(point.x)-cx,y=point.y-cy,z=point.z-cz;
   if(eyes){
    // Tangent displacement for very small rotations. During closure tuck
    // the orb behind the lid, keeping a dark pupil from peeking through.
    store(blink,i,0,-.33,-2.30);
    store(yaw,i,z,0,-Math.sign(point.x)*x);store(pitch,i,0,-z,y);
    continue;
   }
   // The second pair of face targets introduces restrained differences
   // in the jaw, chin and lip corners between instances of the same mesh.
   // No changes to eye spacing, neck alignment or eyewear attachment.
   if(face&&point.y<36&&point.y>-82&&point.z>5){
    const left=point.x<0?-1:1,side=Math.abs(point.x),height=point.y;
    const h=height-lipLine[id];
    const chin=smooth(7,44,point.z)*smooth(-82,-56,height)*(1-smooth(-22,15,height));
    const cheek=chin*smooth(8,48,side)*(1-smooth(58,76,side));
    const tip=chin*(1-smooth(7,36,side))*(1-smooth(-49,-31,height));
    // The short nasal band narrows into the bridge. It never pushes the
    // moving eye/rim positions, nor the fixed edge of the inner nostril.
    const nose=(1-smooth(5,17,side))*smooth(-21,-6,height)*(1-smooth(11,34,height))*
       smooth(cz+3,cz+24,point.z);
    const bridge=nose*smooth(-4,18,height);
    store(face,i,left*(4.8*cheek+1.19*nose),-2.36*tip+.71*bridge,1.78*tip-.84*cheek+3.1*nose);
    const lips=(1-smooth(7,20,Math.abs(h)))*(1-smooth(21,34,side))*smooth(65,86,point.z);
    const corner=smooth(6,20,side)*lips*(left>0?1:.89);
    store(mouth,i,left*.38*corner,1.42*corner-.84*Math.tanh(h)*lips,.34*lips);
   }
   if(Math.abs(x)>17||Math.abs(y)>19||z<1)continue;
   const dy=y-(seam+.0095*x*x+.091*x);
   const roll=1-smooth(12.5,16.7,Math.abs(x));
   const anchor=lash?1:smooth(1,7,z+.035*x*x);
   const w=roll*anchor*(1-smooth(6.35,dy>0?14:11,Math.abs(dy)));
   if(w<.0001)continue;
   const close=lash?-.795*dy:(dy>0?-1.042:-1.021)*dy;
   const forward=lash?1.79:dy>0?.67:.41;
   store(blink,i,0,w*close,w*forward);
  }
  o.updateMorphTargets();
 });
}

// Staggered eyelid motion. A shorter downstroke, a moment of contact, then
// a slower opening. No frame-rate-dependent random calls or wall-clock timer.
export function eyeClosure(t,seed){
 const n=seed*22.19;
 const span=9.2+.98*Math.sin(n);
 const u=(t+seed*14.53+1.5)%span;
 const pulse=d=>d<0||d>.229?0:d<.067?smooth(0,.067,d):1-smooth(.099,.229,d);
 return Math.max(pulse(u),pulse(u-span*(.49+.113*Math.sin(n*6.27))),
        Math.sin(n*3.3)>.73?pulse(u-.39):0);
}
export function riderFocus(scene,seed){
 const blink=[];let eye=null,face=null;
 scene.traverse(o=>{
  if(o.morphTargetDictionary?.blink===0){
    blink.push(o.morphTargetInfluences);
    if(o.morphTargetDictionary.lookX===1)eye=o.morphTargetInfluences;
    if(o.morphTargetDictionary.jaw===1)face=o.morphTargetInfluences;
  }
 });
 if(!eye)return ()=>{};
 const rhythm=.69+.125*Math.sin(seed*19.73);
 if(face)face[1]=.87*Math.sin(seed*185.443);
 return (t,still,phone,pitch,yaw)=>{
  const a=still?0:eyeClosure(t,seed),phase=(t+seed*17.23)*rhythm;
  const k=Math.floor(phase),blend=smooth(.034,.113,phase-k);
  const shift=(inc,offset)=>Math.sin(k*inc+offset)*(1-blend)+Math.sin((k+1)*inc+offset)*blend;
  const rest=still?0:phone?.19:.068+.040*Math.sin(seed*14.13+t*1.14);
  for(const w of blink)w[0]=rest+(1-rest)*a;
  if(face)face[2]=.47+.17*Math.sin(seed*18.35)+(still?0:.23*Math.sin(t*.93+seed*2.36));
  eye[1]=still?0:Math.min(.115,Math.max(-.115,yaw*.102+shift(2.483,seed)*(phone?.031:.089)));
  eye[2]=still?0:Math.min(.089,Math.max(-.055,pitch*.108+(phone?.040:-.004)+shift(3.843,.75*seed)*(phone?.017:.037)));
 };
}

// Preserve the separate albedo and narrow, dim catchlight of the eye,
// without the red cast of the donor atlas under the warm overhead lights.
export function riderEyes(m,index){
 const tint={value:new Vector3(...[[.55,.35,.165],[.74,.407,.20],[.365,.495,.398],[.315,.452,.503]][[0,1,2,0,0,1,2,3,0,1,0,0][index]??1])};
 m.roughness=.385;m.envMapIntensity=.52;
 m.onBeforeCompile=shader=>{
  shader.uniforms.irisTint=tint;
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>',`#include <common>
     uniform vec3 irisTint;`)
    .replace('#include <map_fragment>',`#include <map_fragment>
     float irisWeight=smoothstep(.004,.037,diffuseColor.r-diffuseColor.g)*(1.-smoothstep(.11,.26,diffuseColor.g));
     vec3 irisBrown=irisTint*(diffuseColor.r*1.20+.008);
     diffuseColor.rgb=mix(diffuseColor.rgb,irisBrown,irisWeight);`)
    .replace('#include <opaque_fragment>',`
     vec3 eyeView=normalize(vViewPosition);
     vec3 eyeUp=normalize(vec3(viewMatrix[1]));
     vec3 eyeHalf=normalize(eyeView+eyeUp*.265+vec3(.155,0.,0.));
     float eyeCatch=.032*pow(max(0.,dot(normal,eyeHalf)),95.);
     #ifdef USE_MAP
      vec2 irisUV=vMapUv-mix(vec2(.2828,.7165),vec2(.6989,.304),step(.5,vMapUv.x));
      vec2 glint=(irisUV+vec2(.041,.048)+eyeView.xy*.05)*vec2(.76,1.23);
      float spread=max(fwidth(glint.x),fwidth(glint.y));
      eyeCatch+=.318*(1.-smoothstep(.002,.014+min(spread,.009),length(glint)))*(1.-smoothstep(.030,.093,spread));
     #endif
     float softEye=1.-smoothstep(.075,.34,dot(outgoingLight,vec3(.2126,.7152,.0722)));
     outgoingLight += sqrt(max(vec3(0.),diffuseColor.rgb))*.128*softEye+vec3(.95,.978,.99)*eyeCatch;
     #include <opaque_fragment>`);
 };
 m.customProgramCacheKey=()=>'headway-eye-light-v1';
}
