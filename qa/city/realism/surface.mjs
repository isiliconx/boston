import {existsSync as hasBrowser} from 'node:fs';
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {build} from 'esbuild';

const root=fileURLToPath(new URL('../../../',import.meta.url));
await fs.mkdir(path.join(root,'qa/city/realism'),{recursive:true});
const code=(await build({entryPoints:[path.join(root,'qa/city/realism/surface.js')],bundle:true,format:'esm',write:false})).outputFiles[0].text;
const b=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const pg=await b.newPage({viewport:{width:800,height:450},deviceScaleFactor:1});
await pg.route('http://city.qa/**',async r=>{
 const p=new URL(r.request().url()).pathname;
 if(p.endsWith('/preview.bundle.js'))await r.fulfill({body:code,contentType:'text/javascript'});
 else {
  const name=p==='/'?'qa/city/index.html':p.slice(1);
  await r.fulfill({path:path.join(root,name)});
 }
});
const all=[
 ['surface-river-night','route=Red&stop=Charles/MGH&offset=-390&x=50&z=-40&y=4&poi=-71.077,42.3495&aimY=52&night'],
 ['surface-river-day','route=Red&stop=Charles/MGH&offset=-390&x=86&z=-52&y=24&poi=-71.085,42.3630&aimY=18'],
 ['surface-mfa','route=Green-E&stop=Museum+of+Fine+Arts&offset=-108&x=4&z=1&y=3.15&poi=-71.093849,42.3390276&aimY=9.2'],
 ['surface-fenwood','route=Green-E&stop=Fenwood+Road&offset=-21&x=-1&z=1&y=2.55&poi=-71.107,42.333&aimY=11']
];
const filter=process.argv.slice(2);
const scenes=filter.length?all.filter(([k])=>filter.includes(k)):all;
const evidence={frames:[],errors:[]};
pg.on('pageerror',e=>{evidence.errors.push(String(e));console.error('PAGE', e)});
pg.on('console',r=>{if(r.type()==='log')console.log(r.text());if(r.type()==='error'){evidence.errors.push(r.text());console.error('CONSOLE',r.text())}});
for(const [name,query] of scenes){
 try {
  await pg.goto('http://city.qa/?'+query);
  await pg.waitForFunction(()=>window.cityStats,null,{timeout:90000});
  const stat=await pg.evaluate(()=>window.cityStats);
  await pg.screenshot({path:path.join(root,'qa/city/realism',name+'.jpg'),type:'jpeg',quality:93,timeout:45000});
  console.log(name,JSON.stringify(stat));evidence.frames.push({name,...stat});
  if(name==='surface-river-day'&&process.env.MOTION==='1'){
   const many=Array.from({length:12},(_,i)=>[i*1.3,Math.sin(i*.15)*.36,i*.51,6+i*.09]);
   const frames=await pg.evaluate(a=>window.dispatchSurface(a),many);
   for(let i=0;i<frames.length;i++){
    const {png,error,stats}=frames[i];
    if(error!==0)evidence.errors.push('WebGL motion '+i+': '+error);
    await fs.writeFile(path.join(root,'qa/city/realism','motion-'+String(i).padStart(2,'0')+'.jpg'),Buffer.from(png,'base64'));
    evidence.frames.push({name:'motion-'+i,...stats});
   }
  }
 } catch (e) {evidence.errors.push(name+': '+e.message);console.error(name,e.message)}
}
await fs.writeFile(path.join(root,'qa/city/realism/surface-report.json'),JSON.stringify(evidence,null,2)+'\n');
await b.close();
if(evidence.errors.length)process.exitCode=1;
