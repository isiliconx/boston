import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {southDeweyWay as w} from '../src/south-dewey-walk.js';

const target=resolve(process.argv[2]),html=resolve(process.argv[3]);mkdirSync(target,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',
 args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const views=[['one-financial-sill',w.terminalReady,[-50.6,59.1],.131,59],
 ['fed-from-summer',w.terminalSummer[2],[82.9,48.8],.187,62],
 ['fed-from-reserve',w.reserveOverlook,[93.5,53.0],.218,63],
 ['fed-from-north', [15.757,117.571],[93.05,53.75],.296,64],
 ['federal-from-dewey',w.northDewey,[-51.,155.],.093,60],
 ['terminal-from-dewey',w.turnDewey,[2.64,27.1],.108,57],
 ['beyond-greenway',w.groveLook,[-80.4,149.4],.032,58]];
const requested=new Set((process.env.CITY_VIEWS||'').split(',').filter(Boolean));
const selected=requested.size?views.filter(([id])=>requested.has(id)):views;
assert(selected.length>0&&(!requested.size||selected.length===requested.size),'unknown camera preset');
try{
 const page=await browser.newPage({viewport:{width:1100,height:780},offline:true,reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const info={};
 for(const night of [false,true]){
  await page.goto(pathToFileURL(html).href+'?qa=1&mezz=1&dewey=1'+(night?'&night=1':''),{waitUntil:'load',timeout:135000});
  await page.waitForFunction(()=>!!window.terminal,{}, {timeout:115000});
  assert(await page.evaluate(()=>window.terminal.walkersReady));
  await page.evaluate(()=>terminal.go(540));
  for(const [id,at,aim,pitch,fov] of selected){
   const name=id+'-'+(night?'dusk':'day');
   const obj=await page.evaluate(v=>{terminal.inspect(v); return {picture:document.querySelector('canvas').toDataURL('image/jpeg',.93),metrics:terminal.metrics()};},
    [...at,'dewey-surface',Math.atan2(aim[0]-at[0],at[1]-aim[1]),pitch,fov]);
   writeFileSync(target+'/'+name+'.jpg',Buffer.from(obj.picture.split(',')[1],'base64'));info[name]=obj.metrics;
  }
 }
 assert.deepEqual(errors,[]);writeFileSync(target+'/matched-views.json',JSON.stringify({views:selected,info,errors},null,2)+'\n');
 console.log(Object.entries(info));
}finally{await browser.close();}
