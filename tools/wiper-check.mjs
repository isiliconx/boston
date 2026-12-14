// Check the actual fragment mask against dense positions sampled along the animated blades.
// Operates on a blank local WebGL target; no scenery, user data or network access needed.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {bladeField} from '../src/rail-glass.js';
import {bladePose} from '../src/trainFace.js';
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 const probes=[.057,.294,.488,.633,.807,1],b={x:0,y:0,w:1,h:1,s:1};
 const poses=probes.map(extent=>Array.from({length:480},(_,i)=>bladePose(b,extent*i/479)));
 const checks=await(await browser.newPage()).evaluate(({shader,poses,probes})=>{
  const W=448,H=448,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const gl=cv.getContext('webgl2',{antialias:false,depth:false,preserveDrawingBuffer:true});
  const comp=(type,src)=>{
   const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   return shader;
  };
  const prog=gl.createProgram();
  gl.attachShader(prog,comp(gl.VERTEX_SHADER,"#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.);}"));
  gl.attachShader(prog,comp(gl.FRAGMENT_SHADER,"#version 300 es\nprecision highp float;\nuniform float dry;\nout vec4 frag;\n"+shader+
   "void main(){float v=sweptBand(gl_FragCoord.xy/448.-vec2(.5,0.),dry);frag=vec4(v,v,v,1.);}"));
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
  const uniform=gl.getUniformLocation(prog,'dry'),pixels=new Uint8Array(W*H*4),checks=[];
  for(let t=0;t<probes.length;t++){
   gl.uniform1f(uniform,probes[t]);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   const covered=new Uint8Array(W*H);
   for(const {from,to} of poses[t])for(let j=0;j<480;j++){
    const h=j/479,x=Math.floor((.5+from[0]+(to[0]-from[0])*h)*W),y=Math.floor((from[1]+(to[1]-from[1])*h)*H);
    covered[y*W+x]=1;
   }
   let active=0,uncovered=0,over=0,coveredCount=0;
   for(let i=0;i<covered.length;i++){
    if(covered[i]){
     coveredCount++;
     if(pixels[4*i]<70)uncovered++;
    }
    if(pixels[4*i]>155){
     active++;
     if(!covered[i])over++;
    }
   }
   checks.push({progress:probes[t],active,covered:coveredCount,uncovered,over});
  }
  if(gl.getError())throw Error('GL');
  return checks;
 },{shader:bladeField(),probes,poses});
 console.table(checks);
 let last=0;
 for(const v of checks){
  assert(v.active>last);last=v.active;
  assert(v.uncovered<.001*v.covered);
  assert(v.over<.018*v.active);
 }
}finally{await browser.close()}
