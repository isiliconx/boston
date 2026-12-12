import {existsSync as hasBrowser} from 'node:fs';
import {materialAssets} from '../../tools/material-assets.mjs';
import {build} from 'esbuild';import {chromium} from 'playwright';import {existsSync,readFileSync,writeFileSync} from 'node:fs';import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const dir='qa/integration/';
const bundle=(await build({entryPoints:[dir+'view.js'],format:'iife',bundle:true,write:false,minify:true,define:{MATERIAL_ASSETS:JSON.stringify(materialAssets)}})).outputFiles[0].text;
const geo=existsSync('data/city-world.json')?'<script type="text/plain" id="city">'+gzipSync(readFileSync('data/city-world.json'),{level:1}).toString('base64')+'</script>':'';
writeFileSync(dir+'view.html','<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'+geo+'<script type="text/plain" id="hdr">'+readFileSync('assets/cloud_layers_2k.hdr').toString('base64')+'</script><script>'+bundle.replaceAll('</script','<\\/script')+'</script>');
const b=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await b.newPage({viewport:{width:+process.env.W||1152,height:+process.env.H||680},deviceScaleFactor:1});
 page.on('pageerror',err=>console.log('ERROR',err.message,err.stack));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,2400))});
 await page.goto(pathToFileURL(dir+'view.html').href);
 await page.waitForFunction(()=>window.loaded,{timeout:70000});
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
  const now=Date.now();
  const {result,frame}=await page.evaluate(s=>({result:s.id?window.launch(s):window.draw(s),frame:document.querySelector('canvas').toDataURL('image/jpeg',.965).split(',')[1]}),s);
  writeFileSync(dir+s.tag+'.jpg',Buffer.from(frame,'base64'));
  console.log(s.tag,Date.now()-now,result);
 }
}finally{await b.close()}
