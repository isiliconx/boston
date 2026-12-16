import {chromium} from 'playwright';
import {build} from 'esbuild';
import {writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out='qa/kenmore-proof';mkdirSync(out,{recursive:true});
const b=await build({bundle:true,write:false,entryPoints:['qa/city/realism/kenmore-canopy-view.js'],format:'iife',target:'es2022'});
writeFileSync(out+'/geometry.html','<!doctype html><body style="background:#111;margin:0"><canvas></canvas><script>'+b.outputFiles[0].text+'</script>');
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:880},offline:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto(pathToFileURL(out+'/geometry.html').href);
 await page.waitForFunction(()=>window.ready);const data=[];
 for(const [key,...p] of [
  ['traffic-side',[14,1.65,14],[-13,2.49,.1],44],
  ['from-busway',[-5,1.65,-14],[-14,2.29,1.6],48],
  ['underside',[-24,1.65,-1.15],[1,3.86,1.2],59]
 ].map(([id,a,b,f])=>[id,...a,...b,f])){
  const res=await page.evaluate(p=>{const met=window.proof(...p),c=document.querySelector('canvas');return {...met,jpg:c.toDataURL('image/jpeg',.94).split(',')[1]}},p);
  writeFileSync(out+'/'+key+'.jpg',Buffer.from(res.jpg,'base64'));delete res.jpg;
  data.push({key,...res});
 }
 assert.deepEqual(errors,[]);writeFileSync(out+'/stats.json',JSON.stringify(data,null,2));console.log(data);
}finally{await browser.close()}
