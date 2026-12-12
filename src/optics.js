import * as T from 'three';
// A small photographic finishing pass. Work in scene-linear light until the
// final ACES/output transform. Use local depth, not a dark halo around geometry.
const vertexShader=`
varying vec2 sampleUV;
void main(){
 sampleUV=uv;
 gl_Position=vec4(position.xy,0.0,1.0);
}`;
const bright=`
varying vec2 sampleUV;
uniform sampler2D source;
uniform vec2 pixel;
vec3 tap(vec2 v) {
 vec3 c=texture2D(source,sampleUV+v*pixel).rgb;
 float p=dot(c,vec3(.2126,.7152,.0722));
 return c*smoothstep(.86,2.6,p)/max(1.,p*.19);
}
void main(){
 gl_FragColor=vec4((tap(vec2(-1.4,-1.4))+tap(vec2(1.4,-1.4))+tap(vec2(-1.4,1.4))+tap(vec2(1.4,1.4))+tap(vec2(0.)))*.2,1.);
}`;
const blur=`
varying vec2 sampleUV;
uniform sampler2D source;
uniform vec2 pixel;
void main(){
 vec3 sum=texture2D(source,sampleUV).rgb*.227027;
 sum+=(texture2D(source,sampleUV+1.384615*pixel).rgb+texture2D(source,sampleUV-1.384615*pixel).rgb)*.316216;
 sum+=(texture2D(source,sampleUV+3.230769*pixel).rgb+texture2D(source,sampleUV-3.230769*pixel).rgb)*.070270;
 gl_FragColor=vec4(sum,1.);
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
float pd(vec2 uv){
 float z=texture2D(depthMap,clamp(uv,vec2(0.),vec2(1.))).r;
 return (planes.x*planes.y)/(planes.y-z*(planes.y-planes.x));
}
vec3 at(vec2 uv){
 float d=pd(uv);
 return vec3((uv*2.-1.)*frustum,-1.)*d;
}
float contact(vec2 uv){
 vec3 p=at(uv);
 float dist=-p.z;
 if(dist>56.||dist<.10)return 1.;
 vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
 vec3 l=p-at(uv-dx),r=at(uv+dx)-p;
 vec3 b=p-at(uv-dy),t=at(uv+dy)-p;
 vec3 xx=abs(r.z)<abs(l.z)?r:l;
 vec3 yy=abs(t.z)<abs(b.z)?t:b;
 vec3 normal=normalize(cross(xx,yy)+vec3(0.,0.,1.e-13));
 float size=clamp(.053*dist,.19,1.5);
 float span=clamp(size*.5/(dist*frustum.y*pixel.y),3.,34.);
 vec2 axis=vec2(.9486833,.3162278);
 const mat2 rot=mat2(-.73736888,.67549029,-.67549029,-.73736888);
 float amount=.0;
 for(int j=0;j<SAMPLES;j++){
  float scale=(float(j)+.60)/float(SAMPLES);
  vec2 offset=axis*pixel*(1.2+span*scale*scale);
  vec3 v=at(uv+offset)-p;
  float r2=dot(v,v)+1.e-6;
  float cosine=dot(normal,v)*inversesqrt(r2);
  amount+=max(0.,cosine-.097)*(1.-smoothstep(.0,size*size,r2));
  axis=rot*axis;
 }
 float ao=clamp(amount*2.45/float(SAMPLES),0.,.41);
 return 1.-ao*strength*(1.-smoothstep(30.,56.,dist));
}
void main(){
 vec2 uv=sampleUV;
 vec2 q=(uv-.5)*2.;
 vec3 rgb=texture2D(source,uv).rgb;
 float ao=contact(uv);
 vec3 glare=texture2D(glow,uv).rgb;
 rgb=rgb*ao+glare*(.055+.037*interior+.038*lowLight);
 float lum=dot(rgb,vec3(.2126,.7152,.0722));
 vec3 shade=vec3(.965,.99,1.016);
 vec3 light=vec3(1.025,1.008,.981);
 rgb*=mix(shade,light,smoothstep(.08,.89,lum));
 rgb=mix(vec3(lum),rgb,1.028);
 float r=dot(q,q);
 rgb*=1.-.115*smoothstep(.38,2.,r);
 gl_FragColor=vec4(max(rgb,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const fullVertex=[-1,-1,0, 3,-1,0, -1,3,0];
function shader(fragmentShader,uniforms={},toneMapped=false,defines={}){
 return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,defines,depthTest:false,depthWrite:false,toneMapped});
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
 const source={value:output.texture},pixel={value:new T.Vector2()};
 const bloom=shader(bright,{source,pixel});
 const horizontal=shader(blur,{source:{value:tempA.texture},pixel:{value:new T.Vector2()}});
 const vertical=shader(blur,{source:{value:tempB.texture},pixel:{value:new T.Vector2()}});
 const finish=shader(imaging,{source,pixel,glow:{value:tempA.texture},depthMap:{value:depth},frustum:{value:new T.Vector2()},planes:{value:new T.Vector2()},strength:{value:high?.97:.82},interior:{value:0},lowLight:{value:0}},true,{SAMPLES:high?15:10});
 const triangle=new T.Mesh(geom,bloom);triangle.frustumCulled=false;
 const pass=(material,target)=>{triangle.material=material;renderer.setRenderTarget(target);renderer.render(triangle,camera)};
 return {
  draw(scene,eye,tunnel,night){
   renderer.getDrawingBufferSize(w);
   if(output.width!==w.x||output.height!==w.y){
    output.setSize(w.x,w.y);
    const bw=Math.max(1,Math.ceil(w.x/4)),bh=Math.max(1,Math.ceil(w.y/4));
    tempA.setSize(bw,bh);tempB.setSize(bw,bh);
    horizontal.uniforms.pixel.value.set(1/bw,0);vertical.uniforms.pixel.value.set(0,1/bh);
    pixel.value.set(1/w.x,1/w.y);
   }
   const un=finish.uniforms;
   un.frustum.value.set(1/eye.projectionMatrix.elements[0],1/eye.projectionMatrix.elements[5]);
   un.planes.value.set(eye.near,eye.far);un.interior.value=tunnel;un.lowLight.value=night;
   renderer.setRenderTarget(output);renderer.render(scene,eye);
   pass(bloom,tempA);pass(horizontal,tempB);pass(vertical,tempA);
   pass(finish,null);
  },
  dispose(){for(const v of [bloom,horizontal,vertical,finish,geom,output,tempA,tempB])v.dispose()}
 };
}
