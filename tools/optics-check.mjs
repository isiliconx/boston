// One non-finite pixel used to poison dozens of rows of separable glow.
// Draw a deliberately overflowing lamp beside a NaN specular highlight.
// Read the finished color from WebGL; a canvas screenshot can hide GPU faults.
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const {outputFiles:[bundle]}=await build({stdin:{contents:`
 import * as T from 'three';
 import {createOptics} from './src/optics.js';
 import {mirrorRadiance} from './src/mirror-radiance.js';
 const w=192,h=128;
 const r=new T.WebGLRenderer({preserveDrawingBuffer:true});
 r.setSize(w,h);
 r.toneMapping=T.ACESFilmicToneMapping;
 const eye=new T.PerspectiveCamera(48,w/h,.05,500),scene=new T.Scene();
 const material=new T.ShaderMaterial({
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:mirrorRadiance+
   'uniform bool guarded; uniform sampler2D testMirror;'+
   'void main(){'+
   'vec3 c=vec3(.24,.28,.33);'+
   'if(guarded) c+=mirrorSample(testMirror,vec2(.5))*.03;'+
   'else{'+
   'if(abs(gl_FragCoord.x-64.)<1.&&abs(gl_FragCoord.y-64.)<2.) c.r=uintBitsToFloat(0x7fc00000u);'+
   'if(abs(gl_FragCoord.x-128.)<1.&&abs(gl_FragCoord.y-64.)<2.) c.b=1.0e11;'+
   '}gl_FragColor=vec4(c,1.);}',
  uniforms:{guarded:{value:false},testMirror:{value:new T.DataTexture(new Float32Array([NaN,Infinity,24,1]),1,1,T.RGBAFormat,T.FloatType)}}
 });
 material.uniforms.testMirror.value.needsUpdate=true;
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),material);
 plane.frustumCulled=false;
 scene.add(plane);
 const gl=r.getContext(),pixels=new Uint8Array(w*h*4);
 window.results=[];
 for(const quality of ['medium','high']){
  const optics=createOptics(r,quality);
  if(!optics)throw Error('Requires WebGL2 half float support');
  for(const mirror of [false,true]){
   material.uniforms.guarded.value=mirror;
   optics.draw(scene,eye,1,0);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let dark=0,min=255,max=0;
   for(let i=0;i<pixels.length;i+=4){
    const v=(pixels[i]+pixels[i+1]+pixels[i+2])/3;
    if(v<35)dark++;
    min=Math.min(min,v);max=Math.max(max,v);
   }
   window.results.push({quality,mirror,dark,min,max,error:gl.getError()});
  }
  optics.dispose();
 }
 material.uniforms.testMirror.value.dispose();
 material.dispose();plane.geometry.dispose();r.dispose();
`,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({offline:true});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addScriptTag({content:bundle.text});
 const results=await page.evaluate(()=>window.results);
 assert.deepEqual(errors,[]);
 console.log(results);
 assert.equal(results.length,4);
 for(const row of results){assert.equal(row.error,0);assert.equal(row.dark,0);assert.ok(row.max<254)}
}finally{await browser.close()}
