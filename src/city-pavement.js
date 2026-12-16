import * as T from 'three';

// Spatial variation is measured in metres and continuous across the GIS chunks.
// One small shared data texture keeps the field a handful of filtered reads;
// no planar cameras, point lights, screen/history buffers or additional meshes.
export const STREET_FINISH=Object.freeze({
 asphalt:Object.freeze({damp:[.62,.86],rough:[.22,.46,.81,.94]}),
 concrete:Object.freeze({damp:[.59,.85],rough:[.41,.65,.85,.98]}),
 marking:Object.freeze({damp:[.72,.91],rough:[.47,.68,.77,.92]})
});
export const cityStreetFinishEnabled=()=>typeof location==='undefined'||new URLSearchParams(location.search).get('streetFinish')!=='0';
export function pavementNoise(size=128){
 if(!Number.isInteger(size)||size<16||size>256)throw new RangeError('Pavement noise dimension');
 const data=new Uint8Array(size*size*4);
 let state=0x78baccda;
 for(let i=0;i<data.length;i++){
  state^=state<<13;state^=state>>>17;state^=state<<5;
  data[i]=state>>>24;
 }
 return data;
}
export function createStreetFinish(){
 const tex=new T.DataTexture(pavementNoise(),128,128);
 tex.name='City · four decorrelated pavement fields';
 tex.colorSpace=T.NoColorSpace;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 const weather={value:new T.Vector2(0,1)},enabled=cityStreetFinishEnabled();
 return {weather,apply:(m,kind)=>enabled?bindStreetFinish(m,kind,{texture:{value:tex},weather}):m,dispose:()=>tex.dispose(),enabled};
}

// Local state stays on materials' existing program hooks so the same finish
// can be appended to the aerial/orthophoto clone instead of dropping detail
// when the aerial tile finishes decoding.
export function bindStreetFinish(material,kind,uniform){
 const p=STREET_FINISH[kind];if(!p)throw new RangeError('Unknown street finish '+kind);
 const old=material.onBeforeCompile,oldKey=material.customProgramCacheKey.call(material);
 material.userData.streetFinishKind=kind;
 material.customProgramCacheKey=()=>oldKey+'|street-finish-v1:'+kind;
 material.onBeforeCompile=(s,r)=>{
  old.call(material,s,r);
  s.uniforms.streetFinishNoise=uniform.texture;s.uniforms.streetFinishWeather=uniform.weather;
  s.vertexShader='varying vec2 streetFinishPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 streetFinishWorld=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    streetFinishWorld=instanceMatrix*streetFinishWorld;
   #endif
   streetFinishPos=(modelMatrix*streetFinishWorld).xz;`);
  // Insert at color_fragment so the same physically based finish layers over
  // both the material scan and any already-blended survey aerial.
  s.fragmentShader=`varying vec2 streetFinishPos;
   uniform sampler2D streetFinishNoise;
   uniform vec2 streetFinishWeather;
   `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 sf=streetFinishPos;
   float sfFoot=max(length(dFdx(sf)),length(dFdy(sf)));
   vec4 sfBed=texture2D(streetFinishNoise,sf/1520.);
   vec4 sfGrain=streetFinishWeather.y>.5?texture2D(streetFinishNoise,mat2(.961,-.276,.276,.961)*sf/7.68+vec2(.11,.36)):vec4(.5);
   float sfNear=1.-smoothstep(.008,.097,sfFoot);
   // The river/atmosphere own the weather state; there is no animation
   // or view-dependent noise in this pavement. Soft masks are continuous.
   float sfWet=clamp(streetFinishWeather.x,0.,1.);
   float sfBalance=smoothstep(.19,.82,.63*sfBed.r+.37*sfBed.g);
   float sfPores=(sfGrain.b-.49)*sfNear;
   float sfPatch=smoothstep(.56,.60,.66*sfBed.g+.34*sfBed.b+(sfGrain.r-.5)*sfNear*.098);
   float sfDamp=sfWet*mix(${p.damp[0]},${p.damp[1]},sfBalance);
   float sfFilm=smoothstep(.46,.69,sfBed.a*.72+sfBed.r*.28)*sfWet;
   ${kind==='asphalt'?`
   // Cooler recent repairs, fading aggregates, and humidity darkening.
   diffuseColor.rgb*=mix(vec3(.93,.914,.89),vec3(1.23,1.18,1.13),sfBalance);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.735,.765),sfPatch*.88);
   // Tar seams track the irregular repair boundaries, not an overlay
   // projected onto bridges, sidewalks and markings alike. Widen the
   // antialias filter at grazing angles to avoid salt-and-pepper shimmer.
   float repair=.66*sfBed.g+.34*sfBed.b+(sfGrain.r-.5)*sfNear*.098;
   float feather=max(.011,.85*fwidth(repair));
   float seal=(1.-smoothstep(.009,.011+feather,abs(repair-.574)))
     *smoothstep(.42,.68,sfBed.a)*(1.-smoothstep(.048,.28,sfFoot));
   diffuseColor.rgb*=1.-.25*seal+sfPores*.34;
   `:kind==='concrete'?`
   diffuseColor.rgb*=mix(vec3(.87,.87,.844),vec3(1.128,1.123,1.087),sfBalance);
   diffuseColor.rgb*=1.-sfPatch*.096+sfPores*.24;
   `:`
   // Intact macro geometry, with aggregate showing through abraded paint.
   // Preserve sign legibility even when the marks become sub-pixel.
   float chips=smoothstep(.59,.88,sfGrain.g)*sfNear;
   float wear=.03+.21*sfPatch+.50*chips;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.037,.039,.040),wear);
   `}
   diffuseColor.rgb*=1.-sfDamp*${kind==='marking'?'.19':'.37'};
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float sfDry=mix(${p.rough[2]},${p.rough[3]},sfBalance);
   float sfWater=mix(${p.rough[0]},${p.rough[1]},1.-sfFilm);
   roughnessFactor=clamp(mix(sfDry,sfWater,sfWet)+sfPores*.071,.18,.99);`);
 };
 return material;
}
