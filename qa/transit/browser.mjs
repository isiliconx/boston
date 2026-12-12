import {existsSync as hasBrowser} from 'node:fs';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const root=new URL('../../',import.meta.url);
const route=new Map([
  ['/','<meta charset="utf8"><title>MBTA data browser smoke test</title>'],
  ['/transit.js',fs.readFileSync(new URL('src/transit.js',root))],
  ['/network.json',fs.readFileSync(new URL('data/network.json',root))]
]);
const server=http.createServer((req,res)=>{
  res.writeHead(route.has(req.url)?200:404,{'Content-Type':req.url.endsWith('.js')?'text/javascript':req.url.endsWith('.json')?'application/json':'text/html'});
  res.end(route.get(req.url)??'Not found');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try {
  const browser=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined});
  try {
    const p=await browser.newPage({ignoreHTTPSErrors:true});
    p.on('requestfailed',r=>console.error('request failed:',r.url(),r.failure()));
    p.on('response',r=>{if(r.url().startsWith('https://api-v3.'))console.error('response:',r.status(),r.headers()['access-control-allow-origin'],r.url())});
    p.on('console',m=>console.error(m.type(),m.text()));

    await p.goto('http://127.0.0.1:'+server.address().port);
    const check=async()=>p.evaluate(async()=>{
      const n=await fetch('/network.json').then(r=>r.json());
      const {fetchFleet,fetchServiceAlerts}=await import('/transit.js');
      const [f,a]=await Promise.all([fetchFleet(n,{signal:AbortSignal.timeout(75000)}),fetchServiceAlerts({signal:AbortSignal.timeout(75000)})]);
      return {source:f.source,fetched:new Date(f.fetchedAt*1000).toISOString(),counts:f.counts,vehicleCount:f.vehicles.length,active:a.map(x=>x.headline)};
    });
    const rootPath=new URL('../../',import.meta.url).pathname;
    const offline = (await build({stdin:{contents:`import n from './data/network.json';import {fetchFleet} from './src/transit.js'; globalThis.fileCheck=async()=>{const f=await fetchFleet(n,{signal:AbortSignal.timeout(75000)});return {origin:location.origin,counts:f.counts,number:f.vehicles.length}}`,resolveDir:rootPath},bundle:true,write:false,logLevel:'silent'})).outputFiles[0].text;
    const temp=fs.mkdtempSync(path.join(os.tmpdir(),'mbta-browser-'));
    const offlineFile=path.join(temp,'live.html');
    fs.writeFileSync(offlineFile,'<!doctype html><meta charset="utf-8"><script>'+offline.replaceAll('</script','<\\/script')+'</script>');
    const result=await check();
    assert(result.source.includes('MBTA'));
    assert.equal(typeof result.counts.received,'number');
    await p.goto(pathToFileURL(offlineFile).href);
    const file=await p.evaluate(()=>globalThis.fileCheck());
    assert.equal(file.origin,'file://');
    assert.equal(typeof file.counts.received,'number');
    console.log(JSON.stringify({desktop:result,file},null,2));
  } finally {await browser.close();}
} finally {server.close();}
