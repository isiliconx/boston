import * as T from 'three';
import {photoLayer} from './materials.js';

// Repeating CC0 scans. Keep the registered, metre-sized UVs and the art
// direction of the site, not whatever white balance the source camera used.
const specs={
 meetinghouse:{size:1,tone:[1.38,.681,.559],normal:.69,rough:.97},
 waterfront:{size:1.4,tone:[1.07,.79,.704],normal:.72,rough:.93},
 harborwalk:{size:2,tone:[3.41,2.14,1.68],normal:.84,rough:.94},
 slabs:{size:2.10,tone:[3.82,4.79,5.54],normal:.92,rough:.96}
};
const finish=new Map();
export function streetMaps(name,u=1,v=u){
 const key=name+'/'+u+'/'+v;
 if(finish.has(key))return finish.get(key);
 const id='street_'+name;
 const layer=photoLayer(id),normal=photoLayer(id+'_n'),packed=photoLayer(id+'_arm');
 if(!(layer&&normal&&packed))return null;
 const spec=specs[name];
 const make=(raw,srgb=false)=>{
  const tex=raw.clone();tex.repeat.set(u/spec.size,v/spec.size);
  tex.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
  tex.anisotropy=4;tex.needsUpdate=true;return tex;
 };
 const data={...spec,base:make(layer,true),bump:make(normal),arm:make(packed)};
 finish.set(key,data);
 return data;
}
export function dressedStone(name,u,v,brightness=1){
 const set=streetMaps(name,u,v);
 if(!set)return null;
 const material=new T.MeshStandardMaterial({map:set.base,normalMap:set.bump,roughnessMap:set.arm,aoMap:set.arm,
  aoMapIntensity:.66,metalness:.018,roughness:set.rough,normalScale:new T.Vector2(set.normal,set.normal)});
 material.color.fromArray(set.tone).multiplyScalar(brightness);
 return material;
}
export function warehouseSurface(out,pattern,shade=1){
 const set=streetMaps('waterfront');
 if(!set)return false;
 // The wharf kit batches differently sized cuboids. Recover the dominant
 // wall coordinates from the instance transforms, before rotating the
 // entire neighborhood onto the station's actual exit bearing.
 out.customProgramCacheKey=()=>('dock-scan-10/'+shade);
 out.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{
   dockPigment:{value:set.base},dockNormal:{value:set.bump},dockArm:{value:set.arm},
   dockTone:{value:new T.Vector3(...set.tone).multiplyScalar(shade)},dockPattern:{value:pattern}
  });
  sh.vertexShader='varying vec3 dockLocal; varying vec3 dockPlane;\n'+sh.vertexShader;
  sh.vertexShader=sh.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
   vec4 localPanel=vec4(transformed,1.);
   dockPlane=objectNormal;
   #ifdef USE_INSTANCING
    localPanel=instanceMatrix*localPanel;
    dockPlane=mat3(instanceMatrix)*dockPlane;
   #endif
   dockLocal=localPanel.xyz;`);
  sh.fragmentShader=`
   uniform sampler2D dockPigment,dockNormal,dockArm,dockPattern;
   uniform vec3 dockTone;
   varying vec3 dockLocal,dockPlane;
   `+sh.fragmentShader;
  sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
   vec2 beamA=vec2(.9781476,-.2079117),beamB=vec2(.2079117,.9781476);
   vec2 strip=vec2(dot(dockLocal.xz,beamA),dot(dockLocal.xz,beamB));
   vec3 wallNormal=normalize(dockPlane);
   vec2 facing=vec2(dot(wallNormal.xz,beamA),dot(wallNormal.xz,beamB));
   vec2 bonded=abs(wallNormal.y)>.53?strip:vec2(abs(facing.x)>abs(facing.y)?strip.y:strip.x,dockLocal.y);
   vec2 brickUnit=bonded/1.4;
   vec3 armSample=texture2D(dockArm,brickUnit).rgb;
   vec3 pigment=texture2D(dockPigment,brickUnit).rgb*dockTone;
   float scatter=texture2D(dockPattern,bonded*vec2(.039,.059)).r;
   float runoff=smoothstep(.20,.02+.43,scatter)*(1.-smoothstep(.0,1.34,dockLocal.y));
   float salt=(1.-smoothstep(.14,.62,dockLocal.y))*.37;
   diffuseColor.rgb*=pigment*(.917+.37*scatter)*(1.-runoff*.28)*(1.-.41*(1.-armSample.r));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.206,.161,.118),salt);
   `);
  sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor*armSample.g+.035,.31,.995);`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 x0=dFdx(-vViewPosition),y0=dFdy(-vViewPosition);
   vec2 stx=dFdx(brickUnit),sty=dFdy(brickUnit);
   vec3 crossX=cross(y0,normal),crossY=cross(normal,x0);
   vec3 tanU=crossX*stx.x+crossY*sty.x,tanV=crossX*stx.y+crossY*sty.y;
   float normScale=inversesqrt(max(max(dot(tanU,tanU),dot(tanV,tanV)),1.e-18));
   vec3 relief=texture2D(dockNormal,brickUnit).rgb*2.-1.;
   normal=normalize(normal*max(.41,relief.z)+.76*normScale*(relief.x*tanU+relief.y*tanV));`);
 };
 return true;
}
