// A rendered regression in a small lighting fixture. Each portrait comes
// from the normal character controller; do not set animation weights by hand.
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const {outputFiles:[bundle]}=await build({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three';
 import {preparePeople} from './src/people-assets.js';
 import {createPedestrian} from './src/people-rig.js';
 const scene=new T.Scene(),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 const gl=r.getContext();
 const width=350,height=271;
 r.setSize(width,height);r.toneMapping=T.ACESFilmicToneMapping;
 const cam=new T.PerspectiveCamera(18,width/height,.04,7);
 scene.background=new T.Color('#66777c');
 const sky=new T.HemisphereLight(0xe3edff,0x53483e,.44),sun=new T.DirectionalLight(0xffefdb,.48);
 sun.position.set(-5,8,7);
 const rim=new T.DirectionalLight(0xdddfff,.42);rim.position.set(8,4,-6);
 scene.add(sky,sun,rim);
 window.load=async raw=>{await preparePeople(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)))};
 window.probe=(style)=>{
  const a=createPedestrian({style,bag:false,phase:0,wear:false});
  scene.add(a.root);
  const frames=[];
  let t=0;
  const eye=a.rig.getObjectByName('low-poly'),v=eye.morphTargetInfluences;
  const tick=dt=>{a.animate(dt,{pose:'idle',quality:'near',lighting:'platform-tunnel'});t+=dt};
  function snapshot(name){
   const p=a.bones.head.getWorldPosition(new T.Vector3());p.y+=.033;
   cam.position.copy(p);cam.position.z+=.68;cam.lookAt(p);
   r.render(scene,cam);
   const pixels=r.domElement.toDataURL('image/jpeg',.968).split(',')[1];
   frames.push({name,t,weights:[...v],calls:r.info.render.calls,err:gl.getError(),pixels});
  }
  // Wait until a whole blink can be sampled with 10 ms resolution.
  for(let n=0;n<850;n++){
   tick(.01);
   if(!frames.length&&v[0]<.15)snapshot('open');
   else if(frames.length===1&&v[0]>.4&&v[0]<.72)snapshot('downstroke');
   else if(frames.length===2&&v[0]>.996)snapshot('closed');
   else if(frames.length===3&&v[0]<.12){snapshot('reopen');break;}
  }
  a.animate(.008,{pose:'idle',reduced:true,quality:'near',lighting:'platform-tunnel'});
  const reduced=[...v];
  scene.remove(a.root);a.dispose();
  return {id:a.style.id,frames,reduced};
 };
`},bundle:true,format:'iife',write:false});
const out='qa/people/expressions/';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({
 executablePath:process.env.CHROMIUM||process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']
});
try{
 const page=await browser.newPage(),errors=[],reports=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('WebGL error'))errors.push(m.text().slice(0,530))});
 await page.addScriptTag({content:bundle.text});
 await page.evaluate(data=>window.load(data),readFileSync('assets/people/people.pack').toString('base64'));
 for(const style of [0,4,8,10]){
  const {id,frames,reduced}=await page.evaluate(i=>window.probe(i),style);
  assert.equal(frames.length,4,id);
  assert.deepEqual(reduced,[0,0,0],id);
  assert.equal(new Set(frames.map(f=>f.pixels)).size,4);
  assert.ok(frames[3].t-frames[1].t<.26,'stuck blink');
  const rows=[];
  for(const {pixels,...f} of frames){
   assert.equal(f.err,0);assert.ok(f.calls>4);
   assert.ok(f.weights.every(Number.isFinite));
   const bytes=Buffer.from(pixels,'base64');assert.ok(bytes.length>3500);
   writeFileSync(out+id+'-'+f.name+'.jpg',bytes);rows.push(f);
  }
  reports.push({id,rows});
 }
 assert.deepEqual(errors,[]);
 writeFileSync(out+'metrics.json',JSON.stringify(reports,null,2));
 console.log('Facial animation: four rigs, 16 rendered states, eight moving eyes, Reduce Motion reset OK');
}finally{await browser.close()}
