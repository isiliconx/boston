import {existsSync as hasBrowser} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const dir='qa/train-boarding/';
const js=(await build({entryPoints:[dir+'view.js'],write:false,bundle:true,minify:true,format:'iife'})).outputFiles[0].text;
writeFileSync(dir+'view.html',`<!doctype html><meta charset="utf8"><style>body{margin:0}</style><body><script>${js.replaceAll('</script','<\\/script')}</script>`);
const browser=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:768,height:452}});
 page.on('pageerror',e=>{console.error(e);process.exitCode=2});
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,1100));});
 await page.goto(pathToFileURL(dir+'view.html').href);
 await page.waitForFunction(()=>window.loaded,{timeout:70000});
 await page.evaluate(()=>launch({}));
 for(const [i,[to,angle]] of [[1.44,'in'],[2.02,'in'],[2.47,'in'],[2.78,'out'],[3.64,'out']].entries()){
  const o=await page.evaluate(x=>go(x),{to,angle});
  await page.screenshot({path:dir+'orange-'+i+'.jpg',quality:92,timeout:90000});
  console.log('orange',i,o);
 }
}finally{await browser.close()}
