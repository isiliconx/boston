// Render the same walk's authored architecture without requiring a train
// ride. Optional JSON second argument: [{at:[x,z],look:[x,z],height:1.6,
// yaw:...,pitch:0,aimHeight:...,hour:16,weather:'clear',fov:67,tag:'...'}].
import {build} from 'esbuild';
import {materialAssets} from './material-assets.mjs';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const key=process.argv[2],custom=JSON.parse(process.argv[3]||'null');
assert(/^(common|state|wharf|copley)$/.test(key));
const dest=resolve(process.env.OUT||('qa/landmarks/'+key));
mkdirSync(dest,{recursive:true});
const width=Number(process.env.W||896),height=Number(process.env.H||504),quality=process.env.QUALITY||'medium';
const module=process.env.STUDY_MODULE||'./src/landmark-'+key+'.js';
const result=await build({stdin:{contents:`import * as T from 'three';
import {Atmosphere} from './src/atmosphere.js';
import {sunDirection} from './src/sky-boston.js';
import {streetLight} from './src/street-light.js';
import {createOptics} from './src/optics.js';
import {landmarkKit} from './src/landmark-kit.js';
import {prepareLayers} from './src/materials.js';
import {district,buildDistrict} from ${JSON.stringify(module)};
window.boot=async (hdr,width,height,quality)=>{
 await prepareLayers();
 const raw=atob(hdr),bytes=new Uint8Array(raw.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
 const scene=new T.Scene();
 const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true});
 const camera=new T.PerspectiveCamera(67,width/height,.064,6800);
 renderer.setSize(width,height);renderer.toneMapping=T.ACESFilmicToneMapping;
 document.body.appendChild(renderer.domElement);
 const atmo=new Atmosphere(scene,renderer,bytes.buffer,quality),k=landmarkKit(district.id,quality);
 scene.add(k.group);
 const scripted=buildDistrict(k);k.finish();
 const radiance=streetLight(k.group,district.id,quality,atmo,district.floor);
 const optics=createOptics(renderer,quality);
 // The live walk has its own light rig, not the carriage lights.
 scene.remove(atmo.lamp,atmo.lamp.target,atmo.cabin,atmo.platform);
 renderer.info.autoReset=false;
 return {
  stops:district.stops,
  sample(o){
   const t=o.time??22;
   const a=o.at,b=o.look??[a[0]+district.out[0],a[1]+district.out[1]],y=district.floor?.(...a)??0;
   camera.position.set(a[0],y+(o.height??1.60),a[1]);
   const pitch=o.pitch??0;
   const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
   camera.lookAt(b[0],o.aimHeight??camera.position.y+Math.tan(pitch)*d,b[1]);
   camera.fov=o.fov??67;camera.updateProjectionMatrix();camera.updateMatrixWorld();
   const weather=o.weather??'clear',hour=o.hour??16.5,ordinal=o.ordinal??216;
   const sun=sunDirection(hour,{ordinal,offset:-4,yearDays:365});
   atmo.update({hour,weather,clock:t,eye:camera.position,lead:camera.position,front:camera.position,tunnel:0,platform:0,view:'platform',solarPosition:sun});
   const size=quality==='high'?72:64;
   Object.assign(atmo.sun.shadow.camera,{left:-size,right:size,top:size,bottom:-size});
   atmo.sun.shadow.camera.updateProjectionMatrix();
   renderer.shadowMap.needsUpdate=true;
   const params={camera,time:t,horizon:atmo.sky.material.uniforms.haze.value,day:1-sun.night,night:sun.night,rain:+(weather==='rain'),weather,ordinal,sun:new T.Vector3(sun.x,sun.y,sun.z)};
   radiance.update(params);params.directLight=radiance.directLight;
   k.update(params);scripted?.update?.(params);
   renderer.info.reset();
   const common=district.id==='common',wet=params.rain;
   const floor={height:o.height??1.60,tolerance:common?.30:.223,strength:common?.038+.148*wet:.086+.417*wet,wet};
   if(optics)optics.draw(scene,camera,0,sun.night,floor);
   else renderer.render(scene,camera);
   const gl=renderer.getContext();
   if(gl.isContextLost()||gl.getError())throw Error('WebGL context failed');
   const px=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,px);
   let sum=0;for(let i=0;i<px.length;i+=64)sum+=px[i]+px[i+1]+px[i+2];
   if(sum<width*height*.0004)throw Error('No visible pixels');
   return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,brightness:+(sum/(width*height)*16/3).toFixed(1),jpg:renderer.domElement.toDataURL('image/jpeg',.953).split(',')[1]};
  }
 };
};`,resolveDir:process.cwd()},bundle:true,write:false,define:{MATERIAL_ASSETS:JSON.stringify(materialAssets)},format:'iife'});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width,height}});
const bad=[];
page.on('pageerror',e=>bad.push(e.message));
page.on('console',e=>{if(e.type()==='error'){bad.push(e.text().slice(0,450));console.log(e.text().slice(0,750))}});
try{
 await page.addScriptTag({content:result.outputFiles[0].text});
 const data=existsSync('dist/assets/sky.bin')?gunzipSync(readFileSync('dist/assets/sky.bin')):readFileSync('assets/cloud_layers_2k.hdr');
 const stops=await page.evaluate(async args=>{window.d=await window.boot(...args);return window.d.stops},[data.toString('base64'),width,height,quality]);
 const shots=custom??[{tag:'exit',at:[0,0]},...stops];
 for(const [i,s]of shots.entries()){
  const name=String(s.tag||i).replace(/[^a-zA-Z0-9_-]/g,'-');
  const {jpg,...metrics}=await page.evaluate(o=>window.d.sample(o),s);
  writeFileSync(dest+'/'+name+'.jpg',Buffer.from(jpg,'base64'));
  console.log(key,name,s.name||'',metrics);
 }
 assert.deepEqual(bad,[]);
}finally{await browser.close()}
