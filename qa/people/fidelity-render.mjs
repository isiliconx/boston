import {build} from 'esbuild';
import {chromium} from 'playwright';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const out=process.env.OUT||'.tmp/people-fidelity';
const baseline=process.env.BASELINE_DIR,cwd=process.cwd();
mkdirSync(out,{recursive:true});
const product=await build({stdin:{contents:readFileSync('qa/people/fidelity-view.js','utf8'),resolveDir:join(cwd,'qa/people')},format:'iife',bundle:true,write:false,
 plugins:[{name:'baseline',setup(build){if(!baseline)return;build.onLoad({filter:/people-(rig|gait|bags|arms)\.js$/},args=>{
  try {const contents=readFileSync(join(baseline,args.path.split('/').at(-1)),'utf8');
   return {contents,resolveDir:join(cwd,'src')};
  } catch(error){if(error.code!=='ENOENT')throw error;}
 });}}]});
const chrome=process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined);
const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:960,height:632}});
 const logs=[];
 page.on('pageerror',e=>logs.push(e.message));page.on('console',e=>{if(e.type()==='error'){logs.push(e.text());console.error(e.text());}});
 await page.addScriptTag({content:product.outputFiles[0].text});
 await page.evaluate(data=>{window.loaded=window.prep(data);},readFileSync('assets/people/people.pack').toString('base64'));
 await page.evaluate(()=>window.loaded);
 const choices=process.env.SHOTS?.split(',').map(x=>x.trim());
 const shots=[['street',{}],['sole',{eye:'sole'}],['portrait',{eye:'face',style:8}],['darkskin',{eye:'face',style:4}],['knit',{eye:'face',style:7}],['phone',{eye:'phone',style:0,pose:'phone'}],['cabin',{eye:'cabin',style:10,pose:'sit',room:1}],['station',{eye:'full',style:4,room:2}],['far-street',{lod:'far',style:8}],['standing',{style:8,pose:'idle'}],['shelter',{shelter:true}],
  ...Array.from({length:8},(_,i)=>['gait'+i,{eye:'hand',steps:22+i*3}])];
 const selected=choices?shots.filter(([name])=>choices.includes(name)):shots.filter(([name])=>!name.startsWith('gait'));
 if(!selected.length||choices?.some(name=>!shots.some(([known])=>known===name)))throw Error('Unknown pedestrian study shot');
 const receipts=[];
 for(const [name,opt] of selected){
  const result=await page.evaluate(o=>window.study(o),opt),{jpg,...m}=result;
  receipts.push({name,...m});writeFileSync(out+'/'+name+'.jpg',Buffer.from(jpg,'base64'));
  console.log(name,JSON.stringify(m).slice(0,325));
 }
 writeFileSync(out+'/metrics.json',JSON.stringify(receipts,null,2));
 assert.deepEqual(logs,[]);
}finally{await browser.close();}
