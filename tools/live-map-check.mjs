// Optional network check. The page itself performs the standard public GETs.
// Keep raw reports out of local snapshots. A valid empty feed is not a failure.
import {chromium} from 'playwright';
import {existsSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const url=process.env.APP_URL||pathToFileURL('release/Headway-Boston.html').href;
const dir='qa/release/live-'+(url.startsWith('file:')?'file':'web');
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined,
 args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,
  ignoreHTTPSErrors:process.env.HEADWAY_QA_PROXY==='1'});
 const errors=[],observations=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.on('requestfailed',req=>console.warn('Transport',new URL(req.url()).hostname,req.failure()?.errorText));
 page.on('response',res=>{
   const u=new URL(res.url());
   if(u.hostname==='api-v3.mbta.com')observations.push({path:u.pathname,status:res.status(),
    origin:res.headers()['access-control-allow-origin']});
 });
 await page.goto(url);
 await page.waitForFunction(()=>!document.querySelector('#initializing')&&/Live|Timetable/.test(document.querySelector('#sourceMenu')?.innerText),null,{timeout:85000});
 assert.equal(await page.evaluate(()=>typeof globalThis.__railTest),'undefined');
 await page.locator('#sourceMenu').click();
 const detail=await page.locator('#modal .introBand').innerText();
 assert.doesNotMatch(detail,/Connecting|Feed unavailable/);
 await page.locator('#modal [data-do=source][data-id=live]').click();
 await page.waitForFunction(()=>document.querySelector('#sourceMenu')?.innerText?.includes('Live'));
 const fleet=await page.locator('#browse .fleet').innerText();
 const n=Number.parseInt(fleet,10);
 assert.match(fleet,/live train/);
 assert.ok(n>=0);
 if(n){
  assert.match(detail,/\d+ recent vehicle reports/);
  assert.equal(Number.parseInt(detail,10),n);
  assert.match(await page.locator('#selection').innerText(),/Ride/);
 }else assert.match(detail,/No current vehicle reports/);
 await page.screenshot({path:dir+'/map.jpg',quality:95});
 assert.ok(observations.some(o=>o.path==='/vehicles'&&o.status===200),JSON.stringify(observations));
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({at:new Date().toISOString(),fleet,observations,detail},null,2));
}finally{await browser.close()}
