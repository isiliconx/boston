import {existsSync as hasBrowser} from 'node:fs';
import {materialAssets} from '../../../tools/material-assets.mjs';
import {build} from 'esbuild';import {chromium} from 'playwright';import {existsSync,readFileSync,writeFileSync} from 'node:fs';import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const dir='qa/city/realism/';
const bundle=(await build({entryPoints:[dir+'view.js'],format:'iife',bundle:true,write:false,minify:true,define:{MATERIAL_ASSETS:JSON.stringify(materialAssets)}})).outputFiles[0].text;
const geo=existsSync('data/city-world.json')?'<script type="text/plain" id="city">'+gzipSync(readFileSync('data/city-world.json'),{level:1}).toString('base64')+'</script>':'';
const ortho=process.env.GROUND||'assets/city/ground.pack';
const ground=existsSync(ortho)?'<script type="text/plain" id="ortho">'+readFileSync(ortho).toString('base64')+'</script>':'';
writeFileSync(dir+'view.html','<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'+geo+ground+'<script type="text/plain" id="hdr">'+readFileSync('assets/cloud_layers_2k.hdr').toString('base64')+'</script><script>'+bundle.replaceAll('</script','<\\/script')+'</script>');
const b=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const issues=[],report=[];
try{
 let page;const newPage=async()=>{
 const tab=await b.newPage({viewport:{width:+process.env.W||1152,height:+process.env.H||680},deviceScaleFactor:1});
 tab.on('pageerror',err=>{issues.push(err.message);console.log('ERROR',err.message,err.stack)});
 tab.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){
  const msg=m.text().slice(0,2400);console.log(msg);
  if(m.type()==='error'||/invalid|not valid|context lost|shader error/i.test(msg))issues.push(msg);
 }});
 await tab.goto(pathToFileURL(dir+'view.html').href);
 await tab.waitForFunction(()=>window.loaded,{timeout:120000});
 return tab;
 };
 const scenes=process.argv[2]?JSON.parse(process.argv[2]):[
  {id:'Red-3-0',name:'Kendall/MIT',view:'cab',hour:12,tag:'kendall-cab'},
  {view:'passenger',tag:'kendall-car'},
  {view:'exterior',tag:'kendall-out'},
  {view:'cab',d:7835,tag:'tube'},
  {view:'exterior',d:8315,hour:16.8,warm:44,tag:'longfellow'},
  {id:'Green-E-C1-0',name:'Government Center',view:'exterior',hour:14,tag:'gov'},
  {view:'passenger',tag:'green-pass'},
  {view:'cab',tag:'green-cab'}
 ];
 for(let s of scenes){
  if(s.id){await page?.close();page=await newPage();}
  const now=Date.now();
  const {result,frame}=await page.evaluate(s=>window.capture(s),s);
  writeFileSync(dir+s.tag+'.jpg',Buffer.from(frame,'base64'));
  console.log(s.tag,Date.now()-now,result);
  report.push({scenario:s,renderTimeMs:Date.now()-now,...result});
 }
}finally{await b.close()}
if(process.env.CITY_REPORT)writeFileSync(process.env.CITY_REPORT,JSON.stringify({issues,report},null,2)+'\n');
if(process.env.CHECK_GL==='1'&&issues.length)throw new Error(`${issues.length} Chromium/GL error(s) logged`);
