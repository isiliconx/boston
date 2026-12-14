// World-scale variation layered over the metre/mechanical-scale surfaces.
// Keeps grout lines, relief and graphic labels intact. No additional
// textures, drawables, PBR passes, or changes to floor geometry.
const responseClass=Object.freeze({
  glaze:'ceramic',smalltile:'ceramic',brick:'masonry',
  paver:'mineral',concrete:'mineral',graniteEdge:'mineral',deckcast:'mineral',
  kendallTile:'paving',harvardTile:'paving',broadwayPaver:'paving',tactile:'tactile'
});
const amounts=Object.freeze({
  ceramic:[.163,.044,.147,.073],masonry:[.207,.058,.043,.082],mineral:[.225,.064,.179,.068],
  paving:[.271,.073,.234,.084],tactile:[.154,.077,.152,.065]
});
const vary='varying vec3 vStationSurface;';
const shaderNoise=`
float stationHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float stationNoise(vec2 p) {
  vec2 c = floor(p);
  vec2 f = fract(p);
  f *= f * (3.0 - 2.0*f);
  return mix(mix(stationHash(c),stationHash(c + vec2(1.0,0.0)),f.x),
    mix(stationHash(c + vec2(0.0,1.0)),stationHash(c + vec2(1.0,1.0)),f.x),f.y);
}
`;
const vertexPosition=`
  vec4 stationLocal = vec4(position,1.0);
  #ifdef USE_INSTANCING
    stationLocal = instanceMatrix * stationLocal;
  #endif
  vStationSurface = (modelMatrix * stationLocal).xyz;
`;
export function applyPlatformResponse(m,name,baked){
 const style=baked?responseClass[name]:null;
 if(!style&&!baked)return;
 const coeff=style?amounts[style].map(x=>x.toFixed(3)):null;
 m.onBeforeCompile=shader=>{
   if(style){
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+vary)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertexPosition);
    const [macro,track,finish,warm]=coeff;
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+vary+shaderNoise)
     .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 stationP = vec2(vStationSurface.x + .216*vStationSurface.y,
        vStationSurface.z - .114*vStationSurface.y);
      float stationN = stationNoise(stationP * vec2(.419,.370));
      float stationV = sin(stationP.x * .799 + stationP.y * 1.941 +
        .61 * sin(stationP.y * .312)) * .5 + .5;
      float stationWorn = smoothstep(.575,.95,.76*stationN + .24*stationV);
      float stationPatina = (stationN - .50) * ${macro} + (stationV - .5) * ${track};
      vec3 stationToning = vec3(1.0 + stationPatina) +
        vec3(.171,-.068,-.333) * ${warm} * (stationN - .34) * 2.0;
      diffuseColor.rgb *= stationToning;
      `)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + ${finish} * (.35 * (stationN -.5) - stationWorn), .105, 1.0);
      `);
   }
   if(baked&&m.emissiveIntensity>0)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
    totalEmissiveRadiance *= vColor.rgb;
   #endif
   ${style?'totalEmissiveRadiance *= stationToning;':''}
   `);
 };
 m.customProgramCacheKey=()=> 'station-finish-v2/'+(style??'vertex')+'/'+(m.emissiveIntensity>0?'wet':'matte');
}
