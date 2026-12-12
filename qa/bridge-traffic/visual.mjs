import {existsSync as hasBrowser} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
await build({entryPoints:['qa/bridge-traffic/preview.js'],bundle:true,format:'esm',outfile:'qa/bridge-traffic/preview.bundle.js',logLevel:'warning'});
const server=createServer(async (req,res)=>{
 const f=req.url.split('?')[0].slice(1);
 try{
  const bytes=await readFile(resolve(process.cwd(),f));
  res.writeHead(200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/json'}); res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const browser=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1200,height:704}});
try{
 page.on('pageerror',e=>{console.error(String(e));process.exitCode=1});
 await page.goto('http://127.0.0.1:'+server.address().port+'/qa/bridge-traffic/index.html');
 await page.waitForFunction(()=>window.qa,{}, {timeout:50000});
 for(const [name,t,night,view] of [['day',7.8,0,'near'],['night',45.1,1,'hero']]){
  const report=await page.evaluate(([t,n,v])=>window.show(t,n,v),[t,night,view]);console.log(name,report);
  await page.screenshot({type:'jpeg',quality:90,path:'qa/bridge-traffic/'+name+'.jpg'});
 }
}finally{await browser.close();server.close();}
