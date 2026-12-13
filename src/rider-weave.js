// One original dark suit atlas is shared by two body meshes, in both LODs.
// Tinting the whole material multiplies the already dark wool and stains
// collars, cuffs and the striped tie. Relight just the cloth in linear RGB;
// keep the original sampler, AO, seams, buttons, alpha and normal maps.
import {Color,Vector2} from 'three';

export function tailorMaterial(m,style){
 if(!m?.map||!style?.cloth)return m;
 const coat={value:new Color(style.top)},pants={value:new Color(style.bottom)};
 const setting={value:new Vector2(...style.cloth)};
 m.color.setHex(0xffffff);
 m.roughness=Math.max(.80,m.roughness);
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{headwayCoat:coat,headwayPants:pants,headwayChecks:setting});
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>',`#include <common>
     uniform vec3 headwayCoat;
     uniform vec3 headwayPants;
     uniform vec2 headwayChecks;`)
    .replace('#include <map_fragment>',`#include <map_fragment>
     #ifdef USE_MAP
      vec2 tailoringUV = vMapUv;
      float woolLight = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      float tailoringMask = smoothstep(.012,.018,woolLight)*(1.-smoothstep(.031,.06,woolLight));
      // Exclude the tie, shirt-front and hardware packed between the
      // jacket panels. Most of the lower atlas is for the trousers,
      // but the lower-right UV island is the underside of the sleeves.
      // The collar's lower boundary is diagonal. A rectangular cut-out
      // left a black epaulette on just one shoulder, despite both
      // under-sleeve swatches below matching the rest of the coat.
      float collar = .183-.954*max(0.,tailoringUV.x-.364);
      if(tailoringUV.y<collar && tailoringUV.x>.348 && tailoringUV.x<.482) tailoringMask = 0.;
      float sleeve = step(.750,tailoringUV.x)*step(.696,tailoringUV.y);
      if(tailoringUV.y>.46 && tailoringUV.y<.696 && tailoringUV.x>.742) tailoringMask = 0.;
      float lowerSuit = smoothstep(.46,.48,tailoringUV.y)*(1.-sleeve);
      vec3 suitDye = mix(headwayCoat,headwayPants,lowerSuit);
      // A windowpane or fine warp line. Filter it out well before one
      // stripe would project to a single screen pixel.
      vec2 threadUV = tailoringUV * vec2(37.,40.);
      vec2 widthUV = max(fwidth(threadUV),vec2(.0001));
      vec2 dThread = abs(fract(threadUV)-.5);
      vec2 threads = (1.-smoothstep(vec2(.022),vec2(.035)+widthUV,dThread))
                   * (1.-smoothstep(vec2(.098),vec2(.34),widthUV));
      float threadLuma = 1. + (1.-lowerSuit)*dot(headwayChecks,threads);
      float woolRelief = clamp(woolLight/.02265,.105,1.25);
      diffuseColor.rgb = mix(diffuseColor.rgb, suitDye*woolRelief*threadLuma,tailoringMask);
     #endif`);
 };
 m.customProgramCacheKey=()=>'headway-woven-cloth-2';
 return m;
}
