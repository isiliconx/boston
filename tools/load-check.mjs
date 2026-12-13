// Run after node tools/build.mjs --qa. The observation below is a fixture.
// It passes through the same V3 decoder and expiration policy as actual service.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const base=Date.parse('2026-12-10T22:00:00Z')/1000;
const network=JSON.parse(readFileSync('data/network.json'));
const path=network.paths.find(p=>p.id==='Red-3-0');
const stop=path.stops.find(s=>s.name==='Park Street');
const id='fixture-red-1903',trip=id+'-trip',relation=(type,id)=>({data:{type,id}});
const response={data:[{type:'vehicle',id,attributes:{
 label:'1903',revenue:'REVENUE',direction_id:path.direction,current_status:'STOPPED_AT',
 current_stop_sequence:stop.sequence,longitude:stop.lon,latitude:stop.lat,bearing:null,speed:0,
 updated_at:new Date(base*1000).toISOString(),
 carriages:[0,22,41,null,69,82].map((n,i)=>({label:String(1903+i),occupancy_percentage:n,
  occupancy_status:n==null?'NO_DATA_AVAILABLE':n>=75?'FULL':'MANY_SEATS_AVAILABLE'}))
},relationships:{route:relation('route',path.route),trip:relation('trip',trip),stop:relation('stop',stop.id)}}],
 included:[{type:'trip',id:trip,attributes:{headsign:path.headsign},relationships:{route_pattern:relation('route_pattern',path.patternId)}},
 {type:'stop',id:stop.id,attributes:{name:stop.name},relationships:{parent_station:relation('stop',stop.parentId)}}]};
const dir=process.env.OUT||'qa/journeys/load-7';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 for(const [width,height] of [[1280,807],[390,844],[844,390]]){
  const mobile=width<900,errors=[];
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
  page.setDefaultTimeout(130000);
  const click=q=>mobile?page.locator(q).first().tap():page.locator(q).first().click();
  const snap=name=>page.screenshot({path:dir+'/'+width+'-'+name+'.jpg',quality:94});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.addInitScript(t=>{window.loadTime=t;Date.now=()=>window.loadTime*1000},base);
  await page.route(/^https?:\/\//,q=>q.fulfill({json:new URL(q.request().url()).pathname==='/vehicles'?response:{data:[]},
   headers:{'access-control-allow-origin':'*','content-type':'application/vnd.api+json'}}));
  await page.goto(pathToFileURL('qa/app/Headway-Boston.html').href);
  await page.waitForFunction(id=>window.__railTest?.traffic?.lastLive?.some(v=>v.id===id),id);
  await page.evaluate(()=>{const {traffic,select,settings}=window.__railTest;
   clearTimeout(traffic.timer);traffic.mode='live';traffic.refresh(true);select(traffic.current[0],true);
   settings.sound=false;settings.quality='low';settings.hints=false;
  });
  await page.locator('#mapLoad').filter({hasText:'Partly live'}).waitFor();
  const clipped=await page.locator('#mapLoad').evaluate(b=>b.scrollWidth>b.clientWidth+1);
  assert(!clipped,'Map load strip cannot overflow');await snap('map');await click('#mapLoad');
  await page.locator('#dialogBody').filter({hasText:'5 of 6'}).waitFor();await snap('coaches');
  assert.match(await page.locator('#dialogBody').innerText(),/No report/);
  const check=await page.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('#modal').getBoundingClientRect().right]);
  assert(check.every(w=>w<=width+1));await click('#dialogHeader button');
  const riding=process.argv.includes('--ride')&&width===1280;
  if(riding){
   await click('#selection [data-do=ride]');await page.waitForFunction(()=>window.__railTest.game.active);
   await page.locator('#rideLoad').filter({hasText:'Partly live'}).waitFor();
   await snap('aboard');await click('#rideLoad');
  }else await click('#mapLoad');
  await page.evaluate(()=>{window.loadTime+=45});
  await page.locator('#dialogBody').filter({hasText:'Typical for this stop'}).waitFor();
  assert(!await page.locator('.loadCars').count());await snap('expired');
  await click('#dialogHeader button');
  await page.locator(riding?'#rideLoad':'#mapLoad').filter({hasText:'Typical'}).waitFor();
  if(riding)await click('#hud [data-do=map]');
  assert.deepEqual(errors,[]);console.log('PASS',width,height,'map, 5/6 cars, expired at 45 s',riding?'plus onboard HUD':'');
  await page.close();
 }
}finally{await browser.close()}
