import {existsSync as hasBrowser} from 'node:fs';
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {build} from 'esbuild';

const root=fileURLToPath(new URL('../',import.meta.url));
await fs.mkdir(path.join(root,'qa/city'),{recursive:true});
const code=(await build({entryPoints:[path.join(root,'tools/city_preview.js')],bundle:true,format:'esm',write:false})).outputFiles[0].text;
const b=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const pg=await b.newPage({viewport:{width:1360,height:900},deviceScaleFactor:1});
await pg.route('http://city.qa/**',async r=>{
 const p=new URL(r.request().url()).pathname;
 if(p.endsWith('/preview.bundle.js'))await r.fulfill({body:code,contentType:'text/javascript'});
 else {
  const name=p==='/'?'qa/city/index.html':p.slice(1);
  await r.fulfill({path:path.join(root,name)});
 }
});
const all=[
 ['longfellow-south','route=Red&stop=Charles/MGH&offset=-272&x=131&z=-147&y=34&poi=-71.080,42.3517&aimY=51'],
 ['cambridge-skyline','route=Red&stop=Charles/MGH&offset=-270&x=36&z=222&y=23&poi=-71.0836,42.3636&aimY=19'],
 ['longfellow-night','route=Red&stop=Charles/MGH&offset=-195&x=133&z=-128&y=30&poi=-71.0686,42.3579&aimY=33&night&wet'],
 ['green-b-day','route=Green-B&stop=Amory+Street&x=-118&z=-65&y=48&aimY=12'],
 ['green-c-surface','route=Green-C&stop=Saint+Paul+Street&x=62&z=-53&y=20&aimY=3&night&wet'],
 ['green-d-viaduct','route=Green-D&stop=Science+Park/West+End&x=-91&z=-130&y=48&poi=-71.0633,42.3678&aimY=28'],
 ['green-e-lechmere','route=Green-E&stop=Lechmere&x=-53&z=-139&y=32&poi=-71.0684,42.3694&aimY=15'],
 ['mattapan-milton','route=Mattapan&stop=Milton&x=-48&z=-61&y=20&aimY=0'],
 ['orange-assembly','route=Orange&stop=Assembly&x=69&z=-84&y=21&aimY=0'],
 ['blue-wonderland','route=Blue&stop=Wonderland&x=-53&z=-78&y=33&poi=-70.9923,42.4114&aimY=7'],
 ['hidden-harvard','route=Red&stop=Harvard&x=55&z=-60&y=30']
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
  await pg.screenshot({path:path.join(root,'qa/city',name+'.jpg'),type:'jpeg',quality:93,timeout:45000});
  console.log(name,JSON.stringify(stat));evidence.frames.push({name,...stat});
 } catch (e) {evidence.errors.push(name+': '+e.message);console.error(name,e.message)}
}
await fs.writeFile(path.join(root,'qa/city/geography-render.json'),JSON.stringify(evidence,null,2)+'\n');
await b.close();
if(evidence.errors.length)process.exitCode=1;
