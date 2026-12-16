import * as T from 'three';
import payload from './park-photon-bake.js';

// Scope the transport to real station surfaces. One static RGBA8 texture
// and one filtered read: no second scene render, reflection camera or history.
export const parkPhotonEnabled=()=>{
 const value=typeof location==='undefined'?null:new URLSearchParams(location.search).get('parkPhoton');
 return value!=='0';
};
export function parkLightUV([x,y,z],strip,width,length,height){
 const across=strip===0||strip===3?(x+width/2)/width:y/height;
 const clamp=(v)=>Math.max(0,Math.min(1,v));
 return [(4+1528*clamp(z/length))/1536,(128*strip+5+118*clamp(across))/512];
}
export function createParkPhoton(root,{width,length}){
 const texture = new T.Texture();
 texture.name='Park Street · Cycles irradiance (direct + diffuse bounce)';
 texture.colorSpace=T.NoColorSpace;
 texture.generateMipmaps=true;
 texture.minFilter=T.LinearMipmapLinearFilter;
 texture.anisotropy=4;
 const ready={value:0}, roomInverse={value:new T.Matrix4()};
 const bitmap=new Image();
 bitmap.onload=()=>{texture.image=bitmap;texture.needsUpdate=true;ready.value=1;};
 bitmap.src='data:image/png;base64,'+payload;
 const illuminated=(source,strip,quality)=>{
  // One map may be shared among materials; the UV channel carries the
  // receiving face. PBR base color remains separate from transport.
  const mat=source.clone();
  texture.channel=1;mat.lightMap=texture;mat.lightMapIntensity=1;
  mat.customProgramCacheKey=()=>`park-photon-v1/${strip}/${quality==='low'?0:1}`;
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{parkBakeReady:ready,parkRoomInverse:roomInverse,parkSpan:{value:length},parkWidth:{value:width}});
   shader.vertexShader=shader.vertexShader.replace('#include <common>',`
#include <common>
varying vec3 vParkPoint;
`).replace('#include <begin_vertex>',`
#include <begin_vertex>
vParkPoint=position;
`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
#include <common>
uniform float parkBakeReady;
uniform mat4 parkRoomInverse;
uniform float parkSpan;
uniform float parkWidth;
varying vec3 vParkPoint;
vec3 parkLinear(vec3 a){return a*a*8.0;}
`).replace('#include <lights_fragment_maps>',`
#if defined(USE_LIGHTMAP) && defined(RE_IndirectDiffuse)
 vec3 unitBounce=parkLinear(texture2D(lightMap,vLightMapUv).rgb);
 // Absolute diffuse term from tracked surfaces, rather than brightening the whole scene.
 irradiance += vec3(${strip===0?'.68':strip===3?'1.26':'.61'}) + parkBakeReady*unitBounce*${strip===0?'.40':strip===3?'.47':'.56'};
#endif
#ifdef USE_ENVMAP
 #if defined(RE_IndirectSpecular)
  radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness)*.12;
 #endif
#endif
`);
   if(strip!==3&&quality!=='low')shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
 // Analytically reflect both rows of finite fluorescent emitters in the
 // original station coordinate system. Surface normals carry ceramic pits,
 // tile curvature and floor abrasion; no mirrored copy of the scene.
 vec3 rPark=reflect(normalize(vViewPosition)*-1.,normal);
 rPark=normalize(mat3(parkRoomInverse)*inverseTransformDirection(rPark,viewMatrix));
 float rawT=(2.031-vParkPoint.y)/max(.0001,rPark.y);
 float lampT=clamp(rawT,0.,38.);
 vec3 hp=vParkPoint+lampT*rPark;
 float cols=floor(parkSpan/1.28);
 float pitch=parkSpan/cols;
 float dBox=abs(abs(hp.x)-(.5*parkWidth-.031))-.056;
 float edgeZ=abs(fract(hp.z/pitch)-.5)*pitch-(pitch*.5-.066);
 float spread=${strip===0?'.13':'.035'}+.036*lampT+.14*material.roughness;
 float clipZ=smoothstep(-.13,.21,hp.z)*(1.-smoothstep(parkSpan-.21,parkSpan+.13,hp.z));
 float signal=exp(-pow(max(dBox,0.)/max(.025,spread),1.65));
 signal*=1.-smoothstep(-.023,spread,edgeZ);
 float grazing=pow(1.-max(dot(normalize(vViewPosition),normal),0.),4.);
 float fre=.048+.65*grazing;
 outgoingLight+=vec3(.87,.93,.88)*signal*clipZ*fre*float(rPark.y>.016&&rawT>0.&&rawT<38.)*exp(-.058*lampT)*${strip===0?'0.43':'1.84'};
#include <opaque_fragment>
`);
  };
  return mat;
 };
 const refresh=()=>roomInverse.value.copy(root.matrixWorld).invert();
 const bind=(mesh)=>{mesh.onBeforeRender=refresh;return mesh;};
 return {illuminated,bind};
}

// Station decks have no Cycles bake yet. Cache a conservative localized
// diffuse fill under each row of fixtures, not a claim of a baked platform.
export function parkDeckFinish(material,energy){
 material.customProgramCacheKey=()=>`park-deck-finish-v1/${energy}`;
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vParkDeck;').replace('#include <begin_vertex>','#include <begin_vertex>\nvParkDeck=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vParkDeck;').replace('#include <lights_fragment_maps>',`
#include <lights_fragment_maps>
#ifdef RE_IndirectDiffuse
 float zPhase=abs(fract((vParkDeck.z+45.92)/4.04+.5)-.5);
 float bank=.38+.62*exp(-5.*zPhase*zPhase);
 float distanceToEnd=min(vParkDeck.z+47.,34.-vParkDeck.z);
 float feather=smoothstep(-.15,4.5,distanceToEnd);
 float lift=mix(.67,1.,smoothstep(-2.5,0.,vParkDeck.y));
 irradiance+=vec3(.92,1.00,.97)*bank*feather*lift*${energy.toFixed(3)};
#endif`);
 };
 return material;
}
