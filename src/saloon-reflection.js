import * as T from 'three';

// The CRRC display sits just below a satin ceiling. Intersect the eye ray
// mirrored across that ceiling with the ACTUAL face, in metres in car space.
// No second camera, pasted lettering, extra target, or per-frame canvas read.
// One batched receiver per saloon; the opposite face never shines through.
export function displayReflectionMaterial(map){
 return new T.ShaderMaterial({
  name:'Red diode reflection in the coated soffit',
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  blending:T.AdditiveBlending,
  uniforms:{board:{value:map}},
  vertexShader:`
   attribute vec4 face;
   varying vec3 ray;
   varying vec3 offset;
   varying vec2 panel;
   void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);
    ray=transpose(mat3(modelViewMatrix))*(-mv.xyz);
    offset=position-face.xyz;
    panel=vec2(face.w,position.x);
    gl_Position=projectionMatrix*mv;
   }
  `,
  fragmentShader:`
   uniform sampler2D board;
   varying vec3 ray;
   varying vec3 offset;
   varying vec2 panel;
   float bulb(vec2 uv){
    vec2 q=abs(uv-.5);
    vec2 mask=1.-smoothstep(vec2(.43,.38),vec2(.515,.56),q);
    return texture2D(board,uv).r*mask.x*mask.y;
   }
   void main(){
    float d=panel.x;
    if(ray.z*d<.001||ray.y>=0.)discard;
    float t=offset.z/ray.z;
    vec2 uv=vec2((offset.x-t*ray.x)*d/1.15,(offset.y+t*ray.y)/.157)+.5;
    if(uv.x<-.12||uv.x>1.12||uv.y<-.7||uv.y>1.7)discard;
    vec2 bx=vec2(.0048+.018*abs(offset.z),0.);
    vec2 by=vec2(0.,.068+.147*abs(offset.z));
    float lit=bulb(uv)*.20;
    lit+=(bulb(uv+by)+bulb(uv-by))*.115;
    lit+=(bulb(uv+bx+by*1.83)+bulb(uv-bx-by*1.83))*.10;
    lit+=(bulb(uv-bx+by*2.51)+bulb(uv+bx-by*2.51))*.066;
    lit+=(bulb(uv+bx)+bulb(uv-bx))*.118;
    float roll=1.-smoothstep(.565,.639,abs(panel.y));
    float fade=1.-smoothstep(1.61,2.66,abs(offset.z));
    gl_FragColor=vec4(vec3(1.83,.045,.012)*lit*fade*roll,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `
 });
}
export function displayReceivers(car,material){
 const xyz=[],face=[],index=[],y=car.profile.shoulder-.095-.0245;
 const half=car.profile.width*.5*.46-.021;
 for(const {center,dir,width} of car.signs){
  if(width!==1.15)continue;
  const k=xyz.length/3;
  for(const [x,z]of [[-half,.005],[half,.005],[half,2.68],[-half,2.68]]){
   xyz.push(x,y,center[2]+dir*z);face.push(...center,dir);
  }
  index.push(k,k+1,k+2,k,k+2,k+3);
 }
 if(!xyz.length)return null;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 g.setAttribute('face',new T.Float32BufferAttribute(face,4));
 g.setIndex(index);
 const mesh=new T.Mesh(g,material);mesh.name='In-car display ceiling reflections';
 return mesh;
}
