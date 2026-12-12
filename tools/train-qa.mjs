import {existsSync as hasBrowser} from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
const dir=process.env.OUT||'qa/train-artifacts';
await mkdir(dir,{recursive:true});
await build({entryPoints:['tools/train-qa-entry.js'],bundle:true,format:'iife',outfile:dir+'/qa.js'});
const host=createServer(async(req,res)=>{
  if(req.url==='/qa.js'){res.setHeader('Content-Type','application/javascript');res.end(await readFile(dir+'/qa.js'));}
  else if(req.url==='/favicon.ico')res.writeHead(204).end();
  else res.end('<!doctype html><meta charset=utf-8><title>Train QA</title><style>body{margin:0}</style><script src="/qa.js" defer></script>');
});
await new Promise(r=>host.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:782}});
 page.on('pageerror',e=>{console.error(e);process.exitCode=2;});
 await page.goto('http://127.0.0.1:'+host.address().port);
 await page.waitForFunction('typeof window.trainQA === "function"');
 const specs=[['Red','','ALEWIFE'],['Orange','','FOREST HILLS'],['Blue','','WONDERLAND'],['Green-B','type7','BOSTON COLLEGE'],['Green-C','type8','CLEVELAND CIRCLE'],['Green-D','type9','RIVERSIDE'],['Mattapan','','MATTAPAN–ASHMONT'],['Red','red18','BRAINTREE'],['Red','red17','ASHMONT'],['Red','red15','ASHMONT'],['Red','red16','ALEWIFE']];
 for(const [i,[route,variant,headsign]] of specs.entries()){
  if(process.env.ONLY && !process.env.ONLY.split(',').includes(String(i)))continue;
  const angles=process.env.ANGLES?process.env.ANGLES.split(','):process.env.FULL?['hero','cab','passenger','door',...(variant.startsWith('type')?['joint']:[])]:['hero'];
  for(const angle of angles) {
   const meta=await page.evaluate(x=>window.trainQA(x),{route,variant,headsign,angle,door:angle==='door'?1:0,side:1,articulation:angle==='joint'?.31:0,night:process.env.NIGHT?1:0,wet:process.env.WET?1:0,crowd:!!process.env.CROWD});
   await page.screenshot({path:dir+'/'+i+'-'+angle+'.jpg',type:'jpeg',quality:93});
   console.log(i,angle,meta);
  }
 }
}finally{await browser.close();host.close();}
