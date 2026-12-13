// Render actual packed garments on a flat light meter, before and after
// switching the in-game light, the close-camera mask and the mesh LOD.
// The collar/stripe/fasteners should still look like the original atlas.
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const {outputFiles:[bundle]}=await build({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three';
 import {preparePeople,peopleModels} from './src/people-assets.js';
 import {createPedestrian,pedestrianStyles,riderCoverageMaterial} from './src/people-rig.js';
 window.clothMeter=async raw=>{
  await preparePeople(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)));
  const W=320,scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,8);
  camera.position.z=2;
  const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
  renderer.setSize(W,W);
  scene.add(new T.HemisphereLight(0xffffff,0xffffff,Math.PI));
  const square=new T.Mesh(new T.PlaneGeometry(2,2));
  scene.add(square);
  const gl=renderer.getContext(),pixels=new Uint8Array(W*W*4);
  const swatches=[[80,190],[137,451],[238,46],[245,83],[381,260],[550,494],[565,570],[288,96]];
  const read=(m)=>{
   square.material=m;
   renderer.render(scene,camera);
   gl.readPixels(0,0,W,W,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   if(gl.getError())throw Error('WebGL readout failed');
   return swatches.map(([u,v],idx)=>{
    let n=0,total=[0,0,0];
    const r=idx<2?12:idx===4?0:1;
    for(let y=(v>>1)-r;y<=(v>>1)+r;y++)for(let x=(u>>1)-r;x<=(u>>1)+r;x++){
     const f=(y*W+x)*4;
     n++;for(let j=0;j<3;j++)total[j]+=pixels[f+j];
    }
    return total.map(t=>Math.round(t/n));
   });
  };
  function garment(rig){
   let found;
   rig.traverse(o=>{
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
     if(m?.name?.includes('original tailored business fabric'))found=m;
    }
   });
   if(!found?.map)throw Error('Original business atlas not found');
   return found;
  }
  const result=[];
  for(let i=0;i<pedestrianStyles.length;i++){
   const look=pedestrianStyles[i];
   if(!look.cloth)continue;
   const person=createPedestrian({style:i,lod:'near',bag:false,shadow:false});
   for(const quality of ['near','far']){
    const base=garment(peopleModels().get(look.id+'/'+quality).scene);
    const untouched=read(base);
    for(const lighting of ['outdoor','platform-tunnel','platform-night','cabin-tunnel']){
     person.animate(.016,{quality,lighting,pose:'idle'});
     const m=garment(person.rig),samples=read(m),masked=riderCoverageMaterial(m,{value:1});
     const covered=read(masked);masked.dispose();
     result.push({i,quality,lighting,untouched,samples,covered});
    }
   }
   person.dispose();
  }
  renderer.dispose();
  return result;
 };
`},bundle:true,format:'iife',write:false,minify:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({offline:true}),errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))});
 await page.addScriptTag({content:bundle.text});
 const rows=await page.evaluate(raw=>window.clothMeter(raw),readFileSync('assets/people/people.pack').toString('base64'));
 const dir='qa/rider-coverage';
 mkdirSync(dir,{recursive:true});
 writeFileSync(dir+'/fabric.json',JSON.stringify(rows,null,2));
 assert.deepEqual(errors,[]);
 assert.equal(rows.length,48);
 let serial=0,nearest=Infinity,seam=0;
 const delta=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 for(const row of rows){
  const {i,quality,lighting,samples,untouched}=row;
  assert.deepEqual(samples,row.covered,'mismatch on masked '+[i,quality,lighting]);
  if(lighting==='outdoor'){
   for(const j of [5,6,7])assert.ok(delta(samples[j],samples[0])<11,'sleeves and shoulder should match the coat '+[i,j,quality,samples[j],samples[0]]);
   for(let j=2;j<5;j++)assert.ok(delta(samples[j],untouched[j])<6,'button, tie or shirt stained '+[i,j,quality,samples[j],untouched[j]]);
  }
  for(const other of rows){
   if(other.lighting!==lighting)continue;
   if(i===other.i&&quality!==other.quality)seam=Math.max(seam,delta(samples[0],other.samples[0]),delta(samples[1],other.samples[1]));
   if(i>=other.i||quality!==other.quality)continue;
   nearest=Math.min(nearest,delta(samples[0],other.samples[0]));serial++;
  }
 }
 console.log('Fabric:',rows.length,'lighting/LOD/material cases;',serial,'pairings; min jacket RGB distance',nearest.toFixed(2),'; max LOD shift',seam.toFixed(2));
 assert.ok(nearest>=23,'weak wardrobe contrast');
 assert.ok(seam<=8,'visible colour jump at mesh switch');
}finally{await browser.close()}
