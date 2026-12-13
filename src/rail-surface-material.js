import {RAIL_LOCAL_U,RAIL_TOP_REPEAT} from './rail-surface-profile.js';

// Procedural visual signals over the existing licensed station surface maps.
// Per-fragment work is limited to the small rail/slab/guard meshes. Anchored
// to rail chainage so the pattern neither swims nor starts over on chunk load.
function decorate(m,id,uniforms,coord,map,rough='',blend=false){
 if(m.userData[id])return m;
 m.userData[id]=true;
 const base=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.customProgramCacheKey=()=>key+'-'+id;
 m.onBeforeCompile=s=>{
  base.call(m,s);Object.assign(s.uniforms,uniforms);
  s.vertexShader=(blend?'attribute float streetBlend; varying float wearStreetBlend;\n':'')+'varying vec2 wearTrackUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n wearTrackUV=uv;'+(blend?' wearStreetBlend=streetBlend;':''));
  s.fragmentShader=(blend?'varying float wearStreetBlend;\n':'')+'uniform float trackWet; varying vec2 wearTrackUV;\n'+s.fragmentShader
   .replace('#include <map_fragment>','#include <map_fragment>\n'+coord+'\n'+map)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+rough);
 };
 return m;
}

export function railheadWear(material,trackWet){
 return decorate(material,'railhead-machined-wear-v1',{trackWet},
  `vec2 wear=wearTrackUV*${RAIL_TOP_REPEAT.toFixed(2)}-vec2(${RAIL_LOCAL_U.toFixed(2)},0.); float across=wear.x; float km=wear.y;`,
  `
  float footprint=abs(across-(.0038*sin(km*.33)+.0015*sin(km*1.8)));
  float halfWidth=.012+.003*cos(km*.21);
  float ride=1.-smoothstep(halfWidth*.58,halfWidth+min(.012,fwidth(across)),footprint);
  float longitudinal=sin(across*952.+sin(km*.25))*.54+sin(across*551.+km*.078)*.46;
  longitudinal*=1.-smoothstep(.002,.013,fwidth(across));
  float oxide=.36+.18*sin(km*.147)+.13*sin(km*.78);
  float headColour=ride*(.92+.08*cos(km*.701));
  diffuseColor.rgb*=mix(vec3(.45,.399,.359)*(1.+oxide*.32),vec3(1.18,1.17,1.12),headColour);
  diffuseColor.rgb*=1.+longitudinal*.14*(.40+.60*ride);
  `, 'roughnessFactor=clamp(roughnessFactor+.36*(1.-ride)-.048*ride*trackWet+.020*longitudinal,.112,.69);');
}

export function thirdRailGuardWear(material,trackWet){
 return decorate(material,'third-rail-guard-sections-v1',{trackWet},
  'vec2 surface=wearTrackUV*1.50; float km=surface.y; float across=surface.x;',
  `
  float joint=abs(fract((km+.10)/2.62+.5)-.5)*2.62;
  float split=(1.-smoothstep(.010,.019+min(fwidth(km),.025),joint))*.51;
  split*=1.-smoothstep(.06,.28,fwidth(km));
  float sheen=.29*sin(km*.58+across*5.)+.27*sin(km*.186-across*27.5);
  float scuffs=smoothstep(.67,.98,sin(km*.341)*.50+.5)*smoothstep(.67,.95,sin(km*3.11+across*9.)*.5+.5);
  float lip=(1.-smoothstep(.036,.069,abs(across-.078)))+(1.-smoothstep(.035,.060,abs(across-.237)));
  diffuseColor.rgb*=mix(vec3(.85,.83,.80),vec3(1.57,1.48,1.35),min(1.,lip*.78+sheen*.24));
  diffuseColor.rgb*=1.-split+scuffs*.15;
  `, 'roughnessFactor=clamp(roughnessFactor-sheen*.18-trackWet*.19+split*.25,.41,1.);');
}

export function streetSlabWear(material,trackWet){
 return decorate(material,'street-embedded-track-slab-v1',{trackWet},
  'float u=wearTrackUV.x, km=wearTrackUV.y; float x=u;',
  `
  float bedOxide=.49*sin(km*.053+x*1.58)+.34*sin(km*.212-x*2.1)+.17*sin(km*.75+x*5.9);
  float dab=.58*sin(km*.132+x*2.79)+.24*sin(km*.41+x*5.62)+.18*sin(km*1.072+x*11.91);
  float iron=smoothstep(-.27,.88,bedOxide);
  float repairDab=smoothstep(.38,.82,dab);
  float tcell=floor(km/5.22+.5);
  float jointOffset=.088*sin(tcell*15.18)+.145*sin(tcell*2.968);
  float jointsBase=(km+.014*sin(x*8.0+km*.23)+.007*sin(x*22.0+km*.53)+jointOffset)/5.22;
  float joint=abs(fract(jointsBase+.5)-.5)*5.22;
  float jointAA=min(.074,fwidth(km));
  float score=(1.-smoothstep(.010,.022+jointAA,joint))*(1.-smoothstep(.06,.44,jointAA));
  float spall=(1.-smoothstep(.008,.051+.023*sin(x*45.+km*.62),joint))*
     smoothstep(.35,.66,sin(x*17.5-km*.115)*.45+.55);
  float aggregate=sin(x*525.+km*116.)*sin(x*414.-km*302.)*(1.-smoothstep(.005,.019,max(fwidth(x),fwidth(km))));
  float shoulderWet=wearStreetBlend;
  float stain=.20*iron+.25*repairDab;
  diffuseColor.rgb*=mix(vec3(1.05,1.023,.964),vec3(.71,.57,.47),stain);
  diffuseColor.rgb*=1.-score*.26*(1.-shoulderWet)+spall*.053+aggregate*.079;
  diffuseColor.rgb*=mix(vec3(1.),vec3(.53,.56,.60),shoulderWet);
  diffuseColor.rgb*=1.-trackWet*(.12+.31*repairDab);
  `,'roughnessFactor=clamp(roughnessFactor-trackWet*(.15+.38*repairDab)+.11*score+.04*wearStreetBlend,.285,.99);',true);
}

export function bridgeCurbWear(material,trackWet){
 return decorate(material,'longfellow-median-runoff-v1',{trackWet},
  'vec2 w=wearTrackUV*2.65; float km=w.y;',
  `
  float joint=abs(fract(km/4.56+.5)-.5)*4.56;
  float hair=1.-smoothstep(.013,.023+min(.054,fwidth(km)),joint);
  float lowBand=1.-smoothstep(.04,.745,w.x);
  float drip=smoothstep(.27,.77,sin(km*.42)*.58+sin(km*1.81)*.28+sin(km*4.01)*.16);
  float dripWidth=.25+.60*drip;
  float slope=smoothstep(.0,.16,w.x)*(1.-smoothstep(.16,1.27,w.x));
  float soot=.11*lowBand+.31*slope*dripWidth;
  diffuseColor.rgb*=mix(vec3(1.06,1.045,1.01),vec3(.57,.44,.34),soot);
  diffuseColor.rgb*=1.-.24*hair-.13*trackWet*dripWidth;
  `,'roughnessFactor=clamp(roughnessFactor-trackWet*dripWidth*.23,.52,1.);');
}
