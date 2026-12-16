import * as T from 'three';

// Outdoor sky only. Screen triangles use a world-ray reconstructed from
// the active camera, so the background has no parallax or far-clip shell.
// Values from Color are scene-linear; exposure and color-space conversion
// are left to the same renderer as the buildings.
const dayTop=new T.Color(0x648cad),dayHaze=new T.Color(0xb8c5cc);
const earlyTop=new T.Color(0x2d466b),earlyHaze=new T.Color(0x8b939e);
const lateTop=new T.Color(0x192e4c),lateHaze=new T.Color(0x657387);
const treesDay=new T.Color(0x9aaba8),treesEvening=new T.Color(0x525f69);
const lightWarm=new T.Color(0xf1d8bd),lightBlue=new T.Color(0x9baecb);
const defaults={cloudCover:.43,blueHour:0};
const sunAtDefault=new T.Vector3(-.71,.20,-.675).normalize();
const bound=(x,f)=>Number.isFinite(x)?T.MathUtils.clamp(x,0,1):f;
const vertex=`
 varying vec2 ndc;
 void main() {
   ndc=position.xy;
   gl_Position=vec4(position.xy,1.,1.);
 }
`;
const fragment=`
 uniform mat4 projectionInverse, cameraPose;
 uniform vec3 zenith, haze, lowHaze, rimTint, solar;
 uniform vec2 advect;
 uniform float cover, twilight;
 varying vec2 ndc;

 float hash(vec2 p) {
   vec3 x=fract(p.xyx*.1031);
   x+=dot(x,x.yzx+33.33);
   return fract((x.x+x.y)*x.z);
 }
 float noise2(vec2 p) {
   vec2 i=floor(p),k=fract(p);
   k=k*k*(3.-2.*k);
   return mix(mix(hash(i),hash(i+vec2(1,0)),k.x),mix(hash(i+vec2(0,1)),hash(i+1.),k.x),k.y);
 }
 float banks(vec2 q) {
   const mat2 r=mat2(.82,.57,-.57,.82);
   float t=.59*noise2(q);
   q=r*q*2.04+vec2(11.7,5.7);t+=.255*noise2(q);
   q=r*q*2.09+vec2(4.9,9.3);t+=.105*noise2(q);
   q=r*q*2.15;t+=.05*noise2(q);
   return t;
 }
 void main() {
   vec3 rd=normalize((cameraPose*vec4((projectionInverse*vec4(ndc,1.,1.)).xyz,0.)).xyz);
   float altitude=rd.y,a=max(0.,altitude),lookSun=max(0.,dot(rd,solar));
   float blend=pow(smoothstep(-.040,.84,altitude),.64);
   vec3 col=mix(haze,zenith,blend);
   // Broad horizon glow, not a sun disc. Its color and intensity stay
   // modest even in the bright pass and drop further in blue hour.
   float aureole=pow(lookSun,5.)*(1.-smoothstep(.025,.57,a));
   col+=aureole*rimTint*mix(.132,.062,twilight);
   // City/park aerosol mixed into the lowest slices, not a fabricated
   // tree silhouette. Actual silhouettes remain in the scene geometry.
   float groundAir=1.-smoothstep(-.045,.09,altitude);
   col=mix(col,lowHaze,groundAir*.42);
   if(cover>.002&&altitude>.003){
     // Sloping sheet projection compresses the cloud spacing toward a
     // hazy horizon; no fixed horizontal texture or high-frequency stars.
     vec2 x=rd.xz/(a+.20);
     float broad=banks((x+advect)*2.15+vec2(41.8,11.5));
     float mask=smoothstep(.71-.35*cover,.86-.35*cover,broad);
     float light=.50+.34*broad+.13*lookSun;
     vec3 cloud=mix(haze*.67,haze*light+rimTint*.18,(1.-twilight)*.86);
     float opacity=mask*smoothstep(.008,.15,altitude)*mix(.52,.38,twilight)*cover;
     col=mix(col,cloud,opacity);
   }
   gl_FragColor=vec4(max(col,vec3(0.)),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`;

/**
 * Attach root at scene level. Use update({visible:false}) underground
 * and leave the indoor environment/background as it was. blueHour is a
 * blend 0 (clear morning) to 1 (late blue hour), not a solar clock.
 * horizonColor gives scene-linear air color; opt in to feeding it to fog.
 */
export function createSouthDeweySky(options={}){
 const {blueHour=defaults.blueHour,cloudCover=defaults.cloudCover,sunDirection}=options;
 const uniforms={
  projectionInverse:{value:new T.Matrix4()},cameraPose:{value:new T.Matrix4()},solar:{value:sunAtDefault.clone()},advect:{value:new T.Vector2()},
  zenith:{value:new T.Color()},haze:{value:new T.Color()},lowHaze:{value:new T.Color()},rimTint:{value:new T.Color()},
  cover:{value:bound(cloudCover,defaults.cloudCover)},twilight:{value:bound(blueHour,defaults.blueHour)}
 };
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
  depthWrite:false,depthTest:false,transparent:false,toneMapped:true,fog:false});
 const root=new T.Mesh(geometry,material);
 root.name='Dewey Square · infinite outdoor sky';root.renderOrder=-10000;root.frustumCulled=false;
 root.castShadow=root.receiveShadow=false;
 root.onBeforeRender=(_r,_s,camera)=>{
  uniforms.projectionInverse.value.copy(camera.projectionMatrixInverse);
  uniforms.cameraPose.value.copy(camera.matrixWorld);
 };
 const h=uniforms.haze.value,l=uniforms.lowHaze.value,z=uniforms.zenith.value,w=uniforms.rimTint.value;
 function update({time,blueHour,cloudCover,sunDirection,visible}={}){
  if(typeof visible==='boolean')root.visible=visible;
  if(Number.isFinite(blueHour))uniforms.twilight.value=bound(blueHour,uniforms.twilight.value);
  if(Number.isFinite(cloudCover))uniforms.cover.value=bound(cloudCover,uniforms.cover.value);
  if(sunDirection?.isVector3&&[sunDirection.x,sunDirection.y,sunDirection.z].every(Number.isFinite)&&sunDirection.lengthSq()>1e-9)
   uniforms.solar.value.copy(sunDirection).normalize();
  if(Number.isFinite(time)){
   // Bounded smooth drift at walking speed; no seam during a long run.
   uniforms.advect.value.set(.36*Math.sin(time*.0034),.19*Math.sin(time*.0023+.86));
  }
  const t=uniforms.twilight.value,stage=Math.max(0,Math.min(1,(t-.54)/.46));
  z.copy(dayTop).lerp(earlyTop,T.MathUtils.smoothstep(t,0,.60)).lerp(lateTop,stage);
  h.copy(dayHaze).lerp(earlyHaze,T.MathUtils.smoothstep(t,0,.65)).lerp(lateHaze,stage);
  l.copy(treesDay).lerp(treesEvening,t);w.copy(lightWarm).lerp(lightBlue,t);
 }
 function horizonColor(target=new T.Color()){
  // Matches neutral azimuth at y=0; brighter glow is directional.
  return target.copy(h).lerp(z,Math.pow(T.MathUtils.smoothstep(0,-.04,.84),.64))
   .lerp(l,(1-T.MathUtils.smoothstep(0,-.045,.09))*.42);
 }
 function dispose(){root.removeFromParent();geometry.dispose();material.dispose();}
 update({time:0,blueHour,cloudCover,sunDirection,visible:options.visible??true});
 return {root,update,horizonColor,dispose};
}
