// Browser regression for an actual close call in the Kendall doorway. For
// every partially visible pixel, the color must be that of the *outer*
// surface or the unobstructed background, never internal eyes or clothes.
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const {outputFiles:[bundle]}=await build({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three';
 import {preparePeople} from './src/people-assets.js';
 import {createPedestrian} from './src/people-rig.js';
 window.compareRiders=async raw=>{
  await preparePeople(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)));
  const W=276,H=220,scene=new T.Scene(),camera=new T.PerspectiveCamera(49,W/H,.02,8);
  scene.background=new T.Color(0x7e8077);
  const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
  renderer.setSize(W,H);
  const gl=renderer.getContext(),sun=new T.DirectionalLight(0xffefde,2.9);
  sun.position.set(-2,6,2);scene.add(sun,new T.HemisphereLight(0xfff2df,0xdbddee,1.8));
  const read=()=>{
   renderer.render(scene,camera);
   const pix=new Uint8Array(W*H*4);
   gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pix);
   if(gl.getError())throw Error('WebGL readout failed');
   return pix;
  };
  const snap=()=>renderer.domElement.toDataURL('image/png').split(',')[1];
  const count=(a,b,j)=>Math.max(...[0,1,2].map(k=>Math.abs(a[j+k]-b[j+k])));
  const bg=read(),detail=[],shots=[];
  for(const style of [6,1,2,9]){
   const p=createPedestrian({style,lod:'near',bag:'sling',shadow:false,wear:({1:'wire',2:'buds',6:'headphones',9:'acetate'})[style]});
   scene.add(p.root);
   for(const [quality,lighting] of [['near','platform-tunnel'],['near','cabin-tunnel'],['far','outdoor']]){
    p.root.visible=true;
    p.animate(.016,{quality,lighting,pose:'idle',lookDown:.07});
    p.fadeNear(new T.Vector3(0,1.60,2));
    p.root.updateMatrixWorld(true);
    const h=p.bones.head.getWorldPosition(new T.Vector3());
    camera.position.set(.024,h.y+.006,h.z+.645);
    camera.lookAt(0,h.y-.038,h.z);
    const whole=read();
    if(quality==='near'&&lighting==='cabin-tunnel')shots.push([p.style.id+'-normal',snap()]);
    for(const d of [.34,.42,.50,.62,.79,.95]){
     p.root.visible=true;
     p.fadeNear(new T.Vector3(0,1.58,d+Math.max(0,h.z)));
     const half=read();
     if(d===.42&&quality==='near'&&lighting==='cabin-tunnel')shots.push([p.style.id+'-crossing',snap()]);
     let opaque=0,kept=0,leak=0;
     for(let i=0;i<half.length;i+=4){
      if(count(whole,bg,i)<12)continue;
      opaque++;
      const front=count(whole,half,i)<4,background=count(bg,half,i)<4;
      if(front)kept++;
      if(!front&&!background)leak++;
     }
     detail.push({style:p.style.id,quality,lighting,d,opaque,kept,leak});
    }
    p.root.visible=true;
    p.fadeNear(new T.Vector3(0,1.60,2));
    const restored=read();
    const defects=restored.reduce((n,v,i)=>n+(Math.abs(v-whole[i])>1),0);
    if(defects)throw Error('Near-clip material did not restore: '+[p.style.id,quality,lighting,defects]);
   }
   p.dispose();
  }
  renderer.dispose();
  return {detail,shots};
 };
`},bundle:true,format:'iife',write:false,minify:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({offline:true});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1400))});
 await page.addScriptTag({content:bundle.text});
 const {detail,shots}=await page.evaluate(raw=>window.compareRiders(raw),readFileSync('assets/people/people.pack').toString('base64'));
 const dir='qa/rider-coverage';
 mkdirSync(dir,{recursive:true});
 for(const [key,png]of shots)writeFileSync(dir+'/'+key+'.png',Buffer.from(png,'base64'));
 writeFileSync(dir+'/coverage.json',JSON.stringify(detail,null,2));
 console.log('Rider coverage:',detail.length,'probes;',detail.reduce((n,v)=>n+v.opaque,0),'pixels;',
   detail.reduce((n,v)=>n+v.leak,0),'pixels unlike the normal foreground or the background');
 for(const p of detail){
  assert.ok(p.opaque>1800,JSON.stringify(p));
  if(p.d<.57)assert.ok(p.kept>0&&p.kept<p.opaque,JSON.stringify(p));
  else assert.equal(p.kept,p.opaque,JSON.stringify(p));
  assert.equal(p.leak,0,JSON.stringify(p));
 }
}finally{await browser.close()}
