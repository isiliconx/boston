// Deterministic browser integration, isolated from the real transit service.
// The train a player selected disappears; another train must not take its place.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
const path=network.paths.find(p=>p.id==='Red-3-0'),stop=path.stops.find(s=>s.name==='Kendall/MIT');
const rel=(type,id)=>({data:{type,id}});
const fixture=(label)=>({data:[{type:'vehicle',id:'test-'+label,
 attributes:{direction_id:0,latitude:stop.lat,longitude:stop.lon,current_status:'STOPPED_AT',updated_at:new Date().toISOString(),label,revenue:'REVENUE'},
 relationships:{route:rel('route','Red'),trip:rel('trip','example'),stop:rel('stop',stop.id)}}],
 included:[{type:'trip',id:'example',attributes:{headsign:'Braintree'},relationships:{route_pattern:rel('route_pattern','Red-3-0')}}]});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined)});
try{
 const p=await browser.newPage({viewport:{width:1070,height:700}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));let count=0;
 const feed=(r,json)=>r.fulfill({json,headers:{'access-control-allow-origin':'*','cache-control':'no-store'}});
 await p.route('https://api-v3.mbta.com/alerts**',r=>feed(r,{data:[]}));
 await p.route('https://api-v3.mbta.com/vehicles**',r=>feed(r,fixture(++count===1?'1901':'1902')));
 await p.goto(pathToFileURL('release/Headway-Boston.html').href);
 p.setDefaultTimeout(60000);
 await p.waitForFunction(()=>document.querySelector('#selection')?.innerText?.includes('#1901'));
 await p.locator('#followTrain').click();
 assert.equal(await p.locator('#followTrain').getAttribute('aria-pressed'),'true');
 await p.waitForFunction(()=>document.querySelector('#selection')?.hidden);
 assert(count>1);
 assert.equal(await p.locator('#followTrain').getAttribute('aria-pressed'),'false');
 assert.match(await p.locator('#sourceMenu').innerText(),/Live/);
 await p.locator('#browse .fleet').click();
 await p.locator('#results [data-do=pick]').first().click();
 assert.match(await p.locator('#selection').innerText(),/#1902/);
 assert.deepEqual(errors,[]);
 console.log('PASS: a departing live marker clears follow and selection; another train must be picked explicitly.');
}finally{await browser.close()}
