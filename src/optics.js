import * as T from 'three';
import {reflectionBanks,markerScatter} from './marker-light.js';
import {meterShader,meterStep,airShader} from './photometry.js';
// A small photographic finishing pass. Work in scene-linear light until the
// final ACES/output transform. Use local depth, not a dark halo around geometry.
const vertexShader=`
varying vec2 sampleUV;
void main(){
 sampleUV=uv;
 gl_Position=vec4(position.xy,0.0,1.0);
}`;
// A single invalid half-float can poison a 44×48 region of the quarter-res
// separable glow pass. Reject invalid radiance before any neighbourhood read
// and recover the rare invalid center from finite samples on the same frame.
const radiance=`
vec3 cleanRadiance(vec2 uv) {
 vec3 c=texture2D(source,uv).rgb;
 if(any(isnan(c)))return vec3(0.);
 return clamp(c,vec3(0.),vec3(96.));
}
vec3 baseRadiance(vec2 uv) {
 vec3 c=texture2D(source,uv).rgb;
 if(!any(isnan(c))&&!any(isinf(c)))return c;
 vec2 x=vec2(2.25*pixel.x,0.),y=vec2(0.,2.25*pixel.y);
 return (cleanRadiance(uv+x)+cleanRadiance(uv-x)+cleanRadiance(uv+y)+cleanRadiance(uv-y))*.25;
}`;
const bright=`
varying vec2 sampleUV;
uniform sampler2D source;
uniform vec2 pixel;
uniform float tunnelGlow;
${radiance}
vec4 tap(vec2 v) {
 vec3 c=cleanRadiance(sampleUV+v*pixel);
 float p=dot(c,vec3(.2126,.7152,.0722));
 // A red emitter can saturate the red sensor long before Rec.709
 // luminance reaches the white bloom threshold. Meter the original.
 float signal=max(p,.59*max(c.r,max(c.g,c.b)));
 // A sealed projector seen nearly head-on can deliver much more
 // energy than a tube strip. Preserve it in the spill, not the meter.
 float hot=tunnelGlow*smoothstep(8.,28.,p)*smoothstep(3.,8.,min(c.r,min(c.g,c.b)));
 return vec4(c*smoothstep(.81,2.33,signal)/max(1.,signal*mix(.19,.031,hot)),log2(clamp(p+.008,.009,1.34)));
}
void main(){
 gl_FragColor=(tap(vec2(-1.4,-1.4))+tap(vec2(1.4,-1.4))+tap(vec2(-1.4,1.4))+tap(vec2(1.4,1.4))+tap(vec2(0.)))*.2;
}`;
const blur=`
varying vec2 sampleUV;
uniform sampler2D source;
uniform vec2 pixel;
void main(){
 vec4 sum=texture2D(source,sampleUV)*.227027;
 sum+=(texture2D(source,sampleUV+1.384615*pixel)+texture2D(source,sampleUV-1.384615*pixel))*.316216;
 sum+=(texture2D(source,sampleUV+3.230769*pixel)+texture2D(source,sampleUV-3.230769*pixel))*.070270;
 gl_FragColor=sum;
}`;
const imaging=`
varying vec2 sampleUV;
uniform sampler2D source;
uniform sampler2D glow;
uniform sampler2D depthMap;
uniform vec2 pixel;
uniform vec2 frustum;
uniform vec2 planes;
uniform float strength;
uniform float interior;
uniform float lowLight;
uniform vec3 spot;
uniform vec4 railTravel;
uniform vec4 railSide;
${airShader}
${markerScatter}
${radiance}
float pd(vec2 uv){
 float z=texture2D(depthMap,clamp(uv,vec2(0.),vec2(1.))).r;
 return (planes.x*planes.y)/(planes.y-z*(planes.y-planes.x));
}
// Integrate a short exposure *only* outside the side of a moving car.
 // The renderer has not written glass into the depth buffer. The first
 // solid fragment is tested against the actual car plane, per tap, to
 // preserve trim, people, grab rails and the sharp edge of the window.
vec3 sideExposure(vec2 uv,vec3 original){
 vec3 ray=vec3((uv*2.-1.)*frustum,-1.);
 float across=dot(railSide.xyz,ray);
 if(abs(across)<.30)return original;
 float z=pd(uv);
 float x=across*z+railSide.w;
 if(abs(x)<railTravel.w)return original;
 vec2 d=(railTravel.xy+ray.xy*railTravel.z)/max(.01,z)*.5/frustum;
 float span=length(d/pixel);
 if(span<.30)return original;
 d*=min(1.,min(6.,.007/pixel.y)/span);
 vec3 total=original;
 float weight=1.;
 for(int i=0;i<6;i++){
  float t=(float(i)-2.5)/2.5;
  vec2 hit=clamp(uv+d*t,vec2(0.),vec2(1.));
  vec3 newRay=vec3((hit*2.-1.)*frustum,-1.);
  float localX=dot(railSide.xyz,newRay)*pd(hit)+railSide.w;
  float keep=step(railTravel.w,localX*sign(x));
  total+=cleanRadiance(hit)*keep;
  weight+=keep;
 }
 return mix(original,total/weight,.86*smoothstep(.30,1.,span));
}
// Optional thin-lens approximation for the viewfinder. Distances are in
// metres. A spot is tied to a ray in the frame, not the mesh behind it.
// Ignore background samples across near depth edges (door frames, poles).
vec3 focusSample(vec2 uv,vec3 sharp){
 float f=max(.24,pd(spot.xy));
 float z=max(.16,pd(uv));
 float scale=clamp(.0030/(pixel.y*(.098+frustum.y*frustum.y)),1.4,13.);
 float coc=min(12.,scale*abs(1./z-1./f));
 if(coc<=.38)return sharp;
 vec3 sum=sharp;
 float weight=1.;
 vec2 axis=vec2(.9486833,.3162278);
 const mat2 spin=mat2(-.73736888,.67549029,-.67549029,-.73736888);
 for(int n=0;n<24;n++){
  float rad=coc*sqrt((float(n)+.5)/24.);
  vec2 p=uv+axis*pixel*rad;
  float d=max(.16,pd(p));
  float radius=min(12.,scale*abs(1./d-1./f));
  float keep=(1.-smoothstep(.065,.37,(d-z)/z))*smoothstep(rad-1.,rad+.15,radius);
  sum+=min(cleanRadiance(p),vec3(16.))*keep;
  weight+=keep;
  axis=spin*axis;
 }
 return mix(sharp,sum/weight,smoothstep(.38,1.4,coc));
}
vec3 at(vec2 uv){
 float d=pd(uv);
 return vec3((uv*2.-1.)*frustum,-1.)*d;
}
float contact(vec2 uv,out vec3 normal){
 normal=vec3(0.,0.,1.);
 vec3 p=at(uv);
 float dist=-p.z;
 if(dist>56.||dist<.10)return 1.;
 vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
 vec3 l=p-at(uv-dx),r=at(uv+dx)-p;
 vec3 b=p-at(uv-dy),t=at(uv+dy)-p;
 vec3 xx=abs(r.z)<abs(l.z)?r:l;
 vec3 yy=abs(t.z)<abs(b.z)?t:b;
 normal=normalize(cross(xx,yy)+vec3(0.,0.,1.e-13));
 // Follow the local horizon along eight stable spokes. Reusing the
 // closest derivative on each axis prevents black outlines behind a pole,
 // handrail or passenger. Integrate each sector once, not once per tap.
 float size=clamp(.069*dist,.254,2.17);
 float span=clamp(size*.5/(dist*frustum.y*pixel.y),4.,48.);
 vec2 axis=vec2(.944056,.329786);
 const mat2 rot=mat2(.7071068,.7071068,-.7071068,.7071068);
 float amount=.0;
 for(int j=0;j<8;j++){
  float horizon=.0;
  for(int k=0;k<SECTORS;k++){
   float scale=(float(k)+.35)/(float(SECTORS)-.58);
   vec2 offset=axis*pixel*(1.1+span*scale*scale);
   vec2 entry=uv+offset;
   vec3 v=at(entry)-p;
   float r2=dot(v,v)+1.e-6;
   float cosine=dot(normal,v)*inversesqrt(r2);
   float loss=max(0.,cosine-.079)*(1.-smoothstep(.01,size*size,r2));
   vec2 inside=min(entry,1.-entry);
   loss*=smoothstep(.0,.009,min(inside.x,inside.y));
   horizon=max(horizon,loss);
  }
  amount+=horizon;
  axis=rot*axis;
 }
 float ao=clamp(amount*.147,.0,.53);
 return 1.-ao*strength*(1.-smoothstep(31.,56.,dist));
}
#ifdef FLOOR_LIGHT
// Reproject scene-linear screen colour against the resolved depth buffer.
// The purpose here is the broken sheen of rubber, pavers and rain-darkened
// asphalt, not a second perfect mirror. The sky probe handles off-screen light.
uniform vec3 eyeUp;
uniform vec4 floorState; // vertical drop, vertical tolerance, finish, wetness
uniform mat3 eyeBasis;
uniform vec3 opticalOrigin;
vec2 screenPoint(vec3 x){return .5-.5*x.xy/(frustum*x.z);}
float mottling(vec3 x){
 vec2 p=x.xz;
 return .55+.15*sin(dot(p,vec2(8.4,9.5))+sin(p.x*3.2))+.11*sin(dot(p,vec2(-25.7,22.1)))+
 .083*sin(p.y*93.6+p.x*58.)+.060*sin(103.*p.y)*sin(p.x*91.);
}
vec3 groundImage(vec3 actual,vec3 p,vec3 normal){
 float strength=floorState.z;
 if(strength<=0.||-p.z>44.||p.z>=-.1||dot(normal,eyeUp)<.91)return actual;
 #ifndef FULL_LENS
  if(floorState.w<.17&&strength<.144)return actual;
 #endif
 float drop=-dot(p,eyeUp),heightError=abs(drop-floorState.x);
 float limit=floorState.y+.024*max(0.,-p.z-2.);
 if(heightError>limit||drop<.48)return actual;
 vec3 view=normalize(p);
 // Depth quantization on shallow angles can move a highlight by several
 // screen pixels. Restrict micro-normal influence to the wet exterior.
 vec3 ray=reflect(view,normalize(mix(eyeUp,normal,.065+.21*floorState.w)));
 if(ray.z>-.08||dot(ray,eyeUp)<.035)return actual;
 float wet=floorState.w;
 vec3 world=eyeBasis*p+opticalOrigin;
 float wear=mottling(world);
 float graze=clamp(1.+dot(view,normal),0.,1.);
 float span=.046,prev=.017;
 float crossing=0.;
 vec2 hit=vec2(0.);
 for(int i=0;i<REFLECT_STEPS;i++){
  span=span*1.39+.093;
  vec3 q=p+span*ray;
  vec2 t=screenPoint(q);
  if(any(lessThan(t,vec2(.006)))||any(greaterThan(t,vec2(.994))))break;
  float delta=-q.z-pd(t);
  if(delta>.013){
   // Do not bridge foreground silhouettes to unrelated geometry.
   if(delta>max(.20,(span-prev)*2.7))return actual;
   float hi=span,lo=prev;
   for(int j=0;j<5;j++){
    float mid=(hi+lo)*.5;
    vec3 v=p+ray*mid;
    if(-v.z>pd(screenPoint(v)))hi=mid;else lo=mid;
   }
   crossing=hi;
   vec3 contact=p+ray*hi;
   hit=screenPoint(contact);
   float error=-contact.z-pd(hit);
   if(error>max(.10,.05*hi))return actual;
   break;
  }
  prev=span;
 }
 if(crossing<.15)return actual;
 vec2 rim=min(hit,1.-hit);
 float clip=smoothstep(.005,.16,min(rim.x,rim.y));
 float visibility=clip*(1.-smoothstep(.45*limit,limit,heightError))*
    (1.-smoothstep(10.,36.,crossing))*(1.-smoothstep(24.,44.,-p.z));
 float rough=mix(2.73,1.22,wet)*(.89+.29*wear);
 vec2 stepUV=pixel*rough*(.78+2.*smoothstep(.3,7.,crossing));
 vec2 v=vec2(-1.12,.47)*stepUV,h=vec2(.36,1.71)*stepUV;
 #ifdef FULL_LENS
 vec3 color=cleanRadiance(hit)*.24;
 color+=(cleanRadiance(hit-v)+cleanRadiance(hit+v))*.19;
 color+=(cleanRadiance(hit-h)+cleanRadiance(hit+h))*.13;
 color+=(cleanRadiance(hit-h*2.)+cleanRadiance(hit+h*2.))*.06;
 #else
 vec3 color=cleanRadiance(hit)*.40+(cleanRadiance(hit-h)+cleanRadiance(hit+h))*.30;
 #endif
 // Defocus distant fluorescent highlights and restore their warm halos.
 color=mix(color,texture2D(glow,hit).rgb,.28);
 float attenuation=strength*visibility*(.23+.9*graze*graze)*(.53+.76*wear);
 // The waxed cabin already has the analytic line-light reflection.
 // Screen colour contributes lower-energy silhouettes and moving glints.
 float peak=mix(.26,1.43,wet);
 vec3 ripple=color*(peak/(peak+max(max(color.r,color.g),color.b)+.0001));
 return mix(actual,actual*.69+ripple,clamp(attenuation,0.,.42));
}
#endif

void main(){
 vec2 uv=sampleUV;
 vec2 q=(uv-.5)*2.;
 vec3 rgb=baseRadiance(uv);
 if(spot.z>.5)rgb=focusSample(uv,rgb);
 else if(railTravel.w>.01)rgb=sideExposure(uv,rgb);
 vec3 normal;
 float ao=contact(uv,normal);
 rgb=stationMarkerLight(rgb,at(uv),normal);
 #ifdef FLOOR_LIGHT
  rgb=groundImage(rgb,at(uv),normal);
 #endif
 vec3 glare=texture2D(glow,uv).rgb;
 // Out on the bridge, the lamp streak is narrower than its scatter
 // radius. Gather light farther afield only under a dark, open sky.
 float openNight=lowLight*(1.-interior);
 if(openNight>.08){
  vec2 ring=pixel*17.5;
  vec3 halo=texture2D(glow,uv+vec2(ring.x,0.)).rgb+texture2D(glow,uv-vec2(ring.x,0.)).rgb;
  halo+=texture2D(glow,uv+vec2(0.,ring.y)).rgb+texture2D(glow,uv-vec2(0.,ring.y)).rgb;
  glare+=halo*openNight*.086;
 }
 rgb=streetAir(rgb*ao,at(uv))+glare*(.069+.035*interior+.036*lowLight+.052*openNight);
 // Bright, saturated red LEDs clip the red channel before the lens has
 // spread much green or blue. Keep amber signs and white tubes untouched.
 float led=glare.r-3.7*max(glare.g,glare.b);
 rgb+=vec3(1.,.011,.044)*(.13+.29*interior)*smoothstep(.034,.78,led)*max(.0,led);
 float adaptation=texture2D(meter,vec2(.5)).g;
 rgb*=adaptation;
 float lum=dot(rgb,vec3(.2126,.7152,.0722));
 vec3 shade=vec3(.965,.99,1.016);
 vec3 light=vec3(1.025,1.008,.981);
 rgb*=mix(shade,light,smoothstep(.08,.89,lum));
 rgb=mix(vec3(lum),rgb,mix(.982,1.019,interior));
 float r=dot(q,q);
 rgb*=1.-.115*smoothstep(.38,2.,r);
 gl_FragColor=vec4(max(rgb,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #ifdef FULL_LENS
  // A fine stationary reconstruction dither, strongest in low light.
  // Applied after the transfer function: no bright float noise on black.
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  float luma=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
  gl_FragColor.rgb+=grain*(2.7+1.87*lowLight+.83*interior)/255.*smoothstep(.004,.09,luma)*(1.-smoothstep(.84,1.,luma));
 #endif
}`;
const fullVertex=[-1,-1,0, 3,-1,0, -1,3,0];
function shader(fragmentShader,uniforms={},toneMapped=false,defines={}){
 return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,defines,depthTest:false,depthWrite:false,toneMapped});
}
const lateral=new T.Vector3(),relative=new T.Vector3(),forward=new T.Vector3();
// Distances are metres. Convert train displacement and the lateral clipping
// plane to optical coordinates, using the actual coach (not a compass axis).
export function railShutter(eye,motion,night,tunnel,travel,side){
 travel.set(0,0,0,0);side.set(0,0,0,0);
 if(!motion?.car||!(motion.speed>.35))return;
 const {car,speed}=motion;
 const pitch=car.group.quaternion;
 lateral.set(1,0,0).applyQuaternion(pitch);
 const x=relative.copy(eye.position).sub(car.group.position).dot(lateral);
 lateral.transformDirection(eye.matrixWorldInverse);
 side.set(lateral.x,lateral.y,lateral.z,x);
 const seconds=.003+.008*Math.max(night,tunnel);
 forward.set(0,0,-1).applyQuaternion(pitch).transformDirection(eye.matrixWorldInverse).multiplyScalar(.5*speed*seconds);
 travel.set(forward.x,forward.y,forward.z,car.profile.width*.5+.06);
}
export function createOptics(renderer,quality){
 const gl=renderer.getContext();
 if(quality==='low'||!gl.getExtension('EXT_color_buffer_float'))return null;
 const high=quality==='high';
 const samples=high?Math.min(4,renderer.capabilities.maxSamples):Math.min(2,renderer.capabilities.maxSamples);
 const w=new T.Vector2();
 const geom=new T.BufferGeometry();
 geom.setAttribute('position',new T.Float32BufferAttribute(fullVertex,3));geom.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const opts={type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false};
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
 const output=new T.WebGLRenderTarget(1,1,{...opts,depthBuffer:true,depthTexture:depth,samples,resolveDepthBuffer:true});
 const tempA=new T.WebGLRenderTarget(1,1,opts),tempB=new T.WebGLRenderTarget(1,1,opts);
 tempA.texture.generateMipmaps=true;tempA.texture.minFilter=T.LinearMipmapLinearFilter;
 let prev=new T.WebGLRenderTarget(1,1,opts),next=new T.WebGLRenderTarget(1,1,opts);
 let lastTick=NaN;
 const lastEye=new T.Vector3();
 const reader=shader(meterShader,{lightField:{value:tempA.texture},previous:{value:prev.texture},
  level:{value:2},tunnel:{value:0},dark:{value:0},elapsed:{value:0},reset:{value:1}});
 const source={value:output.texture},pixel={value:new T.Vector2()};
 const bloom=shader(bright,{source,pixel,tunnelGlow:{value:0}});
 const horizontal=shader(blur,{source:{value:tempA.texture},pixel:{value:new T.Vector2()}});
 const vertical=shader(blur,{source:{value:tempB.texture},pixel:{value:new T.Vector2()}});
 const markers=reflectionBanks();
 const finish=shader(imaging,{...markers.uniforms,source,pixel,spot:{value:new T.Vector3(.5,.5,0)},glow:{value:tempA.texture},depthMap:{value:depth},frustum:{value:new T.Vector2()},planes:{value:new T.Vector2()},strength:{value:high?.97:.82},interior:{value:0},lowLight:{value:0},
  railTravel:{value:new T.Vector4()},railSide:{value:new T.Vector4()},
  meter:{value:next.texture},airBeam:{value:new T.Vector4()},airLight:{value:new T.Color()},
  eyeUp:{value:new T.Vector3()},floorState:{value:new T.Vector4()},eyeBasis:{value:new T.Matrix3()},opticalOrigin:{value:new T.Vector3()}},
  true,high?{SECTORS:3,FLOOR_LIGHT:1,REFLECT_STEPS:17,FULL_LENS:1}:{SECTORS:2,FLOOR_LIGHT:1,REFLECT_STEPS:13});
 const triangle=new T.Mesh(geom,bloom);triangle.frustumCulled=false;
 const pass=(material,target)=>{triangle.material=material;renderer.setRenderTarget(target);renderer.render(triangle,camera)};
 return {
  linearTarget:output,
  draw(scene,eye,tunnel,night,floor=null,lens=null,motion=null,stock=null,compose=null){
   renderer.getDrawingBufferSize(w);
   if(output.width!==w.x||output.height!==w.y){
    output.setSize(w.x,w.y);
    const bw=Math.max(1,Math.ceil(w.x/4)),bh=Math.max(1,Math.ceil(w.y/4));
    tempA.setSize(bw,bh);tempB.setSize(bw,bh);
    horizontal.uniforms.pixel.value.set(1/bw,0);vertical.uniforms.pixel.value.set(0,1/bh);
    pixel.value.set(1/w.x,1/w.y);
    reader.uniforms.level.value=Math.max(0,Math.log2(Math.min(bw/7,bh/5)));
   }
   const un=finish.uniforms;
   un.spot.value.set(lens?.x??.5,lens?.y??.5,lens?.depth??0);
   un.frustum.value.set(1/eye.projectionMatrix.elements[0],1/eye.projectionMatrix.elements[5]);
   un.planes.value.set(eye.near,eye.far);un.interior.value=tunnel;un.lowLight.value=night;
   renderer.setRenderTarget(output);if(compose)compose();else renderer.render(scene,eye);
   bloom.uniforms.tunnelGlow.value=tunnel;
   markers.update(scene,eye,stock);
   railShutter(eye,lens?null:motion,night,tunnel,un.railTravel.value,un.railSide.value);
   {
    const m=eye.matrixWorld.elements;
    un.eyeUp.value.set(m[1],m[5],m[9]);
    un.eyeBasis.value.setFromMatrix4(eye.matrixWorld);
    un.opticalOrigin.value.copy(eye.position);
    if(floor)un.floorState.value.set(floor.height,floor.tolerance,floor.strength,floor.wet);
    else un.floorState.value.set(0,0,0,0);
   }
   pass(bloom,tempA);pass(horizontal,tempB);pass(vertical,tempA);
   const sky=scene.userData.citySky,target=reader.uniforms;
   const current=sky?.t.value,elapsed=lastEye.distanceToSquared(eye.position)>36?-1:meterStep(lastTick,current);
   lastEye.copy(eye.position);lastTick=current;
   const beam=sky?.solar.value;
   if(beam){
    const v=forward.copy(beam).transformDirection(eye.matrixWorldInverse);
    un.airBeam.value.set(v.x,v.y,v.z,sky.weather.value);
    un.airLight.value.copy(sky.haze.value);
   }else{
    un.airBeam.value.set(0,1,0,0);
    un.airLight.value.copy(scene.fog?.color??new T.Color(.38,.44,.49));
   }
   target.previous.value=prev.texture;target.tunnel.value=tunnel;target.dark.value=night;
   target.reset.value=+(elapsed<0);target.elapsed.value=Math.max(0,elapsed);
   pass(reader,next);un.meter.value=next.texture;
   [prev,next]=[next,prev];
   pass(finish,null);
  },
  dispose(){for(const v of [bloom,horizontal,vertical,finish,reader,prev,next,geom,output,tempA,tempB])v.dispose()}
 };
}
