// World-scale variation layered over the metre/mechanical-scale surfaces.
// Keeps grout lines, relief and graphic labels intact. No additional
// textures, drawables, PBR passes, or changes to floor geometry.
const responseClass=Object.freeze({
  glaze:'ceramic',smalltile:'ceramic',brick:'masonry',
  paver:'mineral',concrete:'mineral',graniteEdge:'mineral',deckcast:'mineral',
  kendallTile:'clay',harvardTile:'paving',broadwayPaver:'paving',aquariumPaver:'fired',tactile:'tactile',
  tunnelcast:'bore',tunnelboard:'bore',tunnelblock:'masonryBore'
});
const amounts=Object.freeze({
  ceramic:[.163,.044,.147,.073],masonry:[.207,.058,.043,.082],mineral:[.225,.064,.179,.068],
  paving:[.238,.059,.205,.086],clay:[.172,.041,.194,.076],fired:[.221,.065,.242,.103],tactile:[.178,.090,.187,.084],
  enamel:[.115,.038,.126,.063],paint:[.286,.063,.152,.132],iron:[.182,.058,.169,.088],
  bore:[.294,.095,.157,.119],masonryBore:[.363,.094,.100,.125]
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
export function applyPlatformResponse(m,name,baked,role){
 const style=role||(baked?responseClass[name]:null);
 if(!style&&!baked)return;
 const coeff=style?amounts[style].map(x=>x.toFixed(3)):null;
 const vertical=style==='bore'||style==='masonryBore'||style==='paint';
 const scuffed=style==='paving'||style==='clay'||style==='fired'||style==='tactile';
 // Elongated runoffs and isolated deposits don't repeat at the scale of
 // the base concrete/tile texture. Their roughness responses are separate.
 const variation=vertical?`
      vec2 stationRun = vec2(vStationSurface.x * .862 + vStationSurface.z * .565,
        vStationSurface.x * -.565 + vStationSurface.z * .862);
      float stationU = vStationSurface.y;
      float stationRunoff = stationNoise(stationRun * 1.722 + vec2(stationU * .067,stationU * .143));
      float stationFray = stationNoise(stationRun * 6.182 - vec2(stationU * .138,stationU * .49));
      float stationFlow = smoothstep(.645,.955,.68*stationRunoff+.32*stationFray);
      float stationSalt = smoothstep(.68,.92,.81*stationFray+.19*stationN) *
        (.24+.76*stationNoise(stationRun*1.52+vec2(.42*stationU,.65*stationU)));
      stationPatina += stationSalt * .128 - stationFlow * .223;
      stationWorn = stationWorn*.23+stationFlow*.83-stationSalt*.32;
      `:scuffed?`
      vec2 stGrain = vStationSurface.xz * 3.51;
      float stationSmear = stationNoise(vec2(stGrain.x + .13*stGrain.y,stGrain.y * .79));
      float stationGrit = stationNoise(vec2(stGrain.x * 1.68,stGrain.y * 3.7));
      float stationTrack = smoothstep(.605,.945, .68*stationSmear+.32*stationGrit);
      stationPatina -= stationTrack*.162;
      stationWorn = .76*stationWorn + stationTrack*.61;
      `:'';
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
      float stationV = stationNoise(stationP * vec2(.922,1.071)+vec2(2.1,.05));
      float stationWorn = smoothstep(.55,.91,.73*stationN + .27*stationV);
      float stationPatina = (stationN - .50) * ${macro} + (stationV - .5) * ${track};
      ${variation}
      vec3 stationToning = vec3(1.0 + stationPatina) +
        vec3(.171,-.068,-.333) * ${warm} * (stationN - .34) * 2.0;
      diffuseColor.rgb *= stationToning;
      `)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + ${finish} * (.35 * (stationN -.5) - stationWorn), .105, 1.0);
      `);
   }
   if(m.emissiveIntensity>0)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
    ${baked?'totalEmissiveRadiance *= vColor.rgb;':''}
   #endif
   ${style?'totalEmissiveRadiance *= stationToning;':''}
   `);
 };
 m.customProgramCacheKey=()=> 'station-finish-v3/'+(style??'vertex')+'/'+(+baked)+'/'+(m.emissiveIntensity>0?'wet':'matte');
}
