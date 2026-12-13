import {mirrorRadiance} from './mirror-radiance.js';

// A brushed panel sees the same world as its windows, not an unrelated sky.
// Reuse the exterior mirror camera and its projected image. Stretch the
// reflection vertically as in a horizontally brushed sheet, preserving the
// enamel and the shallow, imperfect shape of the individual panels.
export function fitBodyImage(m,p){
 const mirror=m.glass?.userData.reflection;
 if(!mirror)return;
 for(const [mat,amount,stretch] of [[m.shell,p.metal?.245:.059,.022],[m.exteriorColor,.069,.010],[m.paint,.062,.009]]){
  if(!mat)continue;
  const before=mat.onBeforeCompile,oldKey=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>oldKey+'-exterior-v2';
  mat.onBeforeCompile=function(s,renderer){
   before.call(this,s,renderer);
   Object.assign(s.uniforms,{surround:mirror.frame,mirrorProjection:mirror.matrix,
    mirrorSide:mirror.side,mirrorExterior:mirror.exterior,washAmount:{value:amount},sheetWidth:{value:p.width*.5},spread:{value:stretch}});
   s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
    uniform mat4 mirrorProjection;
    varying vec4 imageCoord;
    varying vec3 bodyPosition;`).replace('#include <begin_vertex>',`#include <begin_vertex>
    imageCoord=mirrorProjection*modelMatrix*vec4(transformed,1.);
    bodyPosition=position;`);
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    ${mirrorRadiance}
    uniform sampler2D surround;
    uniform float mirrorSide, mirrorExterior, washAmount, spread, sheetWidth;
    varying vec4 imageCoord;
    varying vec3 bodyPosition;`).replace('#include <opaque_fragment>',`
    if(mirrorExterior>.001 && imageCoord.w>.001 && mirrorSide*bodyPosition.x>sheetWidth-.174){
     vec2 coord=imageCoord.xy/imageCoord.w;
     float visibility=smoothstep(.0,.065,min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y)));
     // Slight oil-canning of the stamped sheet, continuous in car coordinates.
     float z=bodyPosition.z, h=bodyPosition.y;
     float crease=sin(z*4.71+sin(z*1.715))+.39*sin(z*17.+h);
     coord.y+=.0028*crease+.0048*sin(h*11.4+z*.28);
     vec2 a=vec2(.00072,spread);
     vec3 rolling=mirrorSample(surround,coord).rgb*.40;
     rolling+=(mirrorSample(surround,coord-a).rgb+mirrorSample(surround,coord+a).rgb)*.224;
     rolling+=(mirrorSample(surround,coord-a*2.36).rgb+mirrorSample(surround,coord+a*2.36).rgb)*.076;
     float incident=clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),.0,1.);
     float fresnel=.57+.75*pow(1.-incident,2.);
     float amount=visibility*mirrorExterior*washAmount*fresnel;
     // Keep indirect highlights under control near the setting sun.
     vec3 reflected=rolling/(1.+.21*max(rolling.r,max(rolling.g,rolling.b)));
     outgoingLight=mix(outgoingLight,reflected,amount);
    }
    #include <opaque_fragment>`);
  };
 }
}
