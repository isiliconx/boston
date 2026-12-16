import {materialAssets} from './material-assets.mjs';
import {chromium} from 'playwright';
import {build} from 'esbuild';
import {writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out=process.env.OUT||'qa/kenmore-room-proof';mkdirSync(out,{recursive:true});
const b=await build({bundle:true,write:false,entryPoints:['qa/city/realism/kenmore-constellation.js'],format:'iife',target:'es2022', define:{MATERIAL_ASSETS:JSON.stringify(Object.fromEntries(Object.entries(materialAssets).filter(([k])=>k.startsWith('kenmore_')||k.startsWith('station_')||k==='asphalt')))}});
writeFileSync(out+'/geometry.html','<!doctype html><body style="background:#111;margin:0"><canvas></canvas><script>'+b.outputFiles[0].text+'</script>');
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:1380,height:900},offline:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto(pathToFileURL(out+'/geometry.html').href,{timeout:60000});
 if(errors.length)throw Error(errors.join(' | '));
 await page.waitForFunction(()=>window.ready,{},{timeout:90000});const data=[];
 const wanted=process.env.SHOTS?.split(',');
 for(const key of (await page.evaluate(()=>window.cases)).filter(k=>!wanted||wanted.includes(k))){
  const res=await page.evaluate(key=>{const met=window.proof(key,3.34),c=document.querySelector('canvas');return {...met,jpg:c.toDataURL('image/jpeg',.94).split(',')[1]}},key);
  writeFileSync(out+'/'+key+'.jpg',Buffer.from(res.jpg,'base64'));delete res.jpg;
  data.push({key,...res});console.log(key,res.triangles,res.calls);
 }
 assert.deepEqual(errors,[]);writeFileSync(out+'/stats.json',JSON.stringify(data,null,2));
}finally{await browser.close()}
