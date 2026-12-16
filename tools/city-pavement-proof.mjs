import {existsSync as hasBrowser} from 'node:fs';
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {build} from 'esbuild';
import {materialAssets} from './material-assets.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
await fs.mkdir(path.join(root,'qa/city'),{recursive:true});
const contents=(await fs.readFile(path.join(root,'tools/city_preview.js'),'utf8'))
 .replace('const network=',"const {prepareLayers}=await import('../src/materials.js');await prepareLayers();const network=")
 .replace('window.cityTest={',"window.pavementCapture=()=>{renderer.render(scene,c);const gl=renderer.getContext();return {gl:gl.getError(),jpg:renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]};};window.cityTest={");
const code=(await build({stdin:{contents,resolveDir:path.join(root,'tools')},bundle:true,format:'esm',write:false,define:{MATERIAL_ASSETS:JSON.stringify(Object.fromEntries(['asphalt','concrete','ballast'].map(k=>[k,materialAssets[k]])))}})).outputFiles[0].text;
const b=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const pg=await b.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
await pg.route('http://city.qa/**',async r=>{
 const p=new URL(r.request().url()).pathname;
 if(p.endsWith('/preview.bundle.js'))await r.fulfill({body:code,contentType:'text/javascript'});
 else {
  const name=p==='/'?'qa/city/index.html':p.slice(1);
  await r.fulfill({path:path.join(root,name)});
 }
});
const angles=[
 ['amory-dry','route=Green-B&stop=Amory+Street&x=15&z=12&y=2.5&aimY=-.2'],
 ['coolidge-wet','route=Green-C&stop=Coolidge+Corner&x=-9&z=-13&y=2.5&aimY=-.2&wet'],
 ['assembly-wet','route=Orange&stop=Assembly&x=32&z=-43&y=4&aimY=-.2&wet'],
];
const all=angles.flatMap(([n,query])=>[['before',0],['after',1]].map(([v,mode])=>[n+'-'+v,query+'&w=960&h=540&streetFinish='+mode]));
const filter=process.argv.slice(2);
const scenes=filter.length?all.filter(([k])=>filter.includes(k)):all;
const evidence={frames:[],errors:[]};
const out=process.env.OUT ? path.resolve(process.env.OUT) : path.join(root,'qa/city');
await fs.mkdir(out,{recursive:true});
pg.on('pageerror',e=>{evidence.errors.push(String(e));console.error('PAGE', e)});
pg.on('console',r=>{if(r.type()==='log')console.log(r.text());if(r.type()==='error'){evidence.errors.push(r.text());console.error('CONSOLE',r.text())}});
for(const [name,query] of scenes){
 try {
  await pg.goto('http://city.qa/?'+query);
  await pg.waitForFunction(()=>window.cityStats,null,{timeout:90000});
  const stat=await pg.evaluate(()=>window.cityStats);
  const {gl,jpg}=await pg.evaluate(()=>pavementCapture());
  if(gl!==0)throw Error('WebGL error '+gl);
  await fs.writeFile(path.join(out,name+'.jpg'),Buffer.from(jpg,'base64'));
  console.log(name,JSON.stringify(stat));evidence.frames.push({name,...stat});
 } catch (e) {evidence.errors.push(name+': '+e.message);console.error(name,e.message)}
}
await fs.writeFile(path.join(out,'pavement-render.json'),JSON.stringify(evidence,null,2)+'\n');
await b.close();
if(evidence.errors.length)process.exitCode=1;
