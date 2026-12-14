// Diagnostic for the actual primary-camera buffer, not the reflected
// camera. Sun and cloud color are not a reliable depth test. At dusk the
// Charles can have a stronger red channel than blue.
import * as T from 'three';
import {Y} from '../src/city-geometry.js';

const WIDTH=96,HEIGHT=18;
export function riverDepth(world){
 const {scene,camera,renderer}=world;
 const water=scene.getObjectByName('Boston water horizons');
 const ground=scene.getObjectByName('City distant ground backdrop');
 if(!water||!ground)throw Error('Missing river or depth control');
 const pixels=new Uint8Array(WIDTH*HEIGHT*4);
 const target=new T.WebGLRenderTarget(WIDTH,HEIGHT,{depthBuffer:false});
 const inv=new T.Matrix4(),z={value:null};
 const material=new T.ShaderMaterial({
  uniforms:{zbuf:z,inv:{value:inv},datum:{value:Y.water},control:{value:ground.position.y}},
  depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:`varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 p;
   uniform sampler2D zbuf;
   uniform mat4 inv;
   uniform float datum,control;
   void main(){
    vec2 sampleUV=mix(vec2(.012,.382),vec2(.988,.69),p);
    float depth=texture2D(zbuf,sampleUV).r;
    vec4 at=inv*vec4(sampleUV*2.-1.,depth*2.-1.,1.);
    float y=at.y/max(at.w,.000001);
    gl_FragColor=vec4(float(abs(y-datum)<.18),float(abs(y-control)<.5),0.,1.);
   }`
 });
 const geometry=new T.PlaneGeometry(2,2);
 const quad=new T.Mesh(geometry,material);quad.frustumCulled=false;
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const original=scene.onBeforeRender;
 scene.onBeforeRender=function(r,s,eye,dest){
  if(eye===camera&&dest?.depthTexture)z.value=dest.depthTexture;
  return original.apply(this,arguments);
 };
 return {
  read(){
   if(!z.value||ground.material.depthWrite||!water.visible||!water.children.length||
     water.children.some(m=>m.renderOrder<=ground.renderOrder||!m.material.depthWrite))
    throw Error('River depth setup missing');
   inv.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
   const active=renderer.getRenderTarget();
   try{
    renderer.setRenderTarget(target);renderer.render(quad,ortho);
    renderer.readRenderTargetPixels(target,0,0,WIDTH,HEIGHT,pixels);
   }finally{renderer.setRenderTarget(active);z.value=null}
   let surface=0,occluded=0;
   for(let k=0;k<pixels.length;k+=4){if(pixels[k]>127)surface++;if(pixels[k+1]>127)occluded++}
   return {surface,occluded,samples:WIDTH*HEIGHT};
  },
  dispose(){
   scene.onBeforeRender=original;target.dispose();material.dispose();geometry.dispose();
  }
 };
}
