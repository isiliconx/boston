// Stationary, tileable slope spectra. A chart-scale swell must not turn
// into a checkerboard as soon as you approach the end of Long Wharf.
// Integer spatial frequencies keep both derivatives continuous at a seam.
// RG and BA are *independent* vector fields, not copies at different scales.
export function windSlopes(size=192){
 const bytes=new Uint8Array(size*size*4),cs=new Float32Array(size);
 for(let i=0;i<size;i++)cs[i]=Math.cos(i*Math.PI*2/size);
 let seed=34711;
 const dice=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const u=new Float32Array(size*size),v=new Float32Array(size*size);
 for(let component=0;component<2;component++){
  u.fill(0);v.fill(0);
  for(let i=0;i<42;i++){
   const angle=(component?.47:.11)+(dice()+dice()-1)*1.84;
   const freq=2.4+Math.pow(dice(),1.3)*23.6;
   const a=Math.round(Math.cos(angle)*freq),b=Math.round(Math.sin(angle)*freq);
   const phase=Math.floor(dice()*size),weight=(.59+.41*dice())/(Math.hypot(a,b)*Math.pow(freq,.27));
   // Begin safely above zero for negative frequencies in either axis.
   for(let y=0,index=0;y<size;y++)for(let x=0;x<size;x++,index++){
    const slope=weight*cs[(phase+x*a+y*b+size*60)%size];
    u[index]+=a*slope;v[index]+=b*slope;
   }
  }
  let rms=0;
  for(let i=0;i<u.length;i++)rms+=u[i]**2+v[i]**2;
  const norm=63/Math.sqrt(rms/u.length);
  for(let i=0;i<u.length;i++){
   bytes[i*4+2*component]=Math.round(Math.max(0,Math.min(255,127.5+norm*u[i])));
   bytes[i*4+2*component+1]=Math.round(Math.max(0,Math.min(255,127.5+norm*v[i])));
  }
 }
 return bytes;
}

export function windTexture(T){
 const field=new T.DataTexture(windSlopes(),192,192,T.RGBAFormat,T.UnsignedByteType);
 field.wrapS=field.wrapT=T.RepeatWrapping;
 field.generateMipmaps=true;field.minFilter=T.LinearMipmapLinearFilter;field.magFilter=T.LinearFilter;
 field.anisotropy=4;field.needsUpdate=true;
 field.name='Long Wharf · directional wind slopes';
 return field;
}

export const harborWind=/* glsl */ `
 uniform sampler2D tDiffuse,harborSlopes;
 uniform float clock,gloom,wet;
 uniform vec3 sun,skyWash;
 varying vec4 vUv; varying vec3 pWorld;

 void main(){
  vec2 p=pWorld.xz;
  float t=clock;
  vec3 v=normalize(cameraPosition-pWorld);
  float dist=distance(cameraPosition,pWorld);
  float att=1.-smoothstep(185.,950.,dist);
  // A deep pair of crossing swells, onshore wind chop, short facets.
  // Derivative-filtered texture levels integrate the short waves at a
  // distance instead of allowing a one-pixel shimmer on the far shore.
  mat2 yaw=mat2(.843,-.538,.538,.843);
  mat2 turn=mat2(.537,.844,-.844,.537);
  vec2 warp=texture2D(harborSlopes,p/88.-t*vec2(.024,.006)).rg-.5;
  vec2 chop=texture2D(harborSlopes,(p+warp*1.27)/24.-t*vec2(.078,.018)).ba-.5;
  vec2 wind=texture2D(harborSlopes,yaw*(p+chop*.17)/9.27-t*vec2(.119,.024)).rg-.5;
  vec2 fine=texture2D(harborSlopes,turn*p/3.17-t*vec2(.164,-.042)).ba-.5;
  vec2 lace=texture2D(harborSlopes,p/.873-t*vec2(.273,-.015)).rg-.5;
  vec2 swell=warp*.204+chop*.223;
  vec2 cap=wind*yaw*.202+fine*turn*.153+lace*.129;
  vec2 n2=(swell+cap*(.93+warp.x*.48))*(1.+wet*.34)*mix(.38,1.,att);
  vec3 n=normalize(vec3(n2.x,1.,n2.y)); float ndv=clamp(dot(n,v),0.,1.);
  vec3 reflectedRay=reflect(-v,n);
  vec3 projected=mat3(viewMatrix)*(reflectedRay-reflect(-v,vec3(0.,1.,0.)));
  vec2 uv=vUv.xy/vUv.w+projected.xy*vec2(.081,.143)*att;
  // Never stretch the top/left texel into a curtain at a steep view angle.
  float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
  vec3 image=texture2D(tDiffuse,clamp(uv,.003,.997)).rgb*.842;
  vec3 reflected=mix(skyWash,image,smoothstep(-.02,.038,border)*(.966-.55*smoothstep(270.,1640.,dist)));
  float fres=.024+.954*pow(1.-ndv,4.73);
  float facet=clamp(.393+dot(n2,vec2(.67,.88))+warp.y*.31+cap.y*.57,0.,1.);
  vec3 body=mix(vec3(.013,.052,.062),vec3(.068,.181,.172),facet)*mix(1.,.094,gloom);
  vec3 L=normalize(sun);float shine=clamp(dot(reflectedRay,L),0.,1.);
  // Microfacet lobe widens as the footprint starts integrating wavelets.
  float sharp=mix(122.,1280.,1.-smoothstep(39.,415.,dist));
  float spec=(pow(shine,sharp)*(.0042*sharp)+pow(shine,43.)*.142)*(1.-wet*.91)*(1.-gloom)*smoothstep(-.027,.05,L.y);
  vec3 glare=mix(vec3(1.,.445,.173),vec3(1.,.938,.832),smoothstep(.04,.64,L.y));
  vec3 col=mix(body,reflected,.075+.89*fres)+spec*glare;
  col=mix(col,skyWash,smoothstep(442.,2020.,dist)*.71);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;


// A change to the inspector's time, weather or camera lens is independent
// of the animation clock. In particular photo mode can hold clock still.
export function harborMirrorCache(quality){
 let at=-Infinity,eye,aim,light,focal,aspect,night,weather;
 return (camera,clock,sun,dusk,sky)=>{
  const m=camera.projectionMatrix.elements;
  const {position,quaternion}=camera;
  if(eye&&clock>=at&&clock-at<(quality==='low'?.23:.14)&&
     weather===sky&&Math.abs(night-dusk)<.009&&light.distanceToSquared(sun)<.000052&&
     Math.abs(m[0]-aspect)<.0005&&Math.abs(m[5]-focal)<.0005&&
     eye.distanceToSquared(position)<.055&&aim.angleTo(quaternion)<.023)return false;
  at=clock;weather=sky;night=dusk;aspect=m[0];focal=m[5];
  eye=(eye??position.clone()).copy(position);
  aim=(aim??quaternion.clone()).copy(quaternion);
  light=(light??sun.clone()).copy(sun);
  return true;
 };
}
