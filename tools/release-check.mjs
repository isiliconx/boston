// Public surface QA. No diagnostic globals are required or permitted.
import {chromium} from 'playwright';
import {tours} from '../src/tours.js';
import railway from '../data/network.json' with {type:'json'};
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const url=process.env.APP_URL||pathToFileURL('release/Headway-Boston.html').href;
const mobile=process.argv.includes('--mobile'),mapOnly=process.argv.includes('--map-only');
const drive=process.argv.includes('--drive'),isFile=url.startsWith('file:');
const tourKey=process.env.TOUR||'',index=tourKey?tours.findIndex(t=>t.poster===tourKey):0;
assert.ok(index>=0&&(!tourKey||!drive&&!mapOnly&&tours[index].mode!=='drive'),'TOUR must name a valid passenger or exterior preset');
const name=[isFile?'file':'hosted',mobile?'touch':'desktop',mapOnly?'map':drive?'drive':tourKey||'ride'].join('-');
const dir='qa/release/'+name+'/';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:mapOnly?{width:1440,height:900}:{width:963,height:600},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile});
const reports=[],errors=[],warnings=[],network=[],start=Date.now();
const log=(what,v)=>{reports.push({what,v,at:(Date.now()-start)/1000});console.log(what,v)};
page.setDefaultTimeout(305000);
page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
page.on('console',msg=>{if(msg.type()==='warning'||msg.type()==='error'&&!msg.text().includes('net::'))warnings.push(msg.text().slice(0,340))});
page.on('response',r=>{if(/^https?:/.test(r.url()))network.push({status:r.status(),path:new URL(r.url()).pathname})});
await page.route('https://api-v3.mbta.com/**',r=>r.abort('internetdisconnected'));
const el=selector=>page.locator(selector).first();
const click=async selector=>el(selector).click();
const shot=async name=>{await page.screenshot({path:dir+name+'.jpg',quality:95});};
try{
 await page.goto(url);
 await page.waitForFunction(()=>!document.querySelector('#initializing')&&document.querySelector('#selection')?.innerText?.includes('Drive')&&document.querySelector('#scaleText')?.textContent);
 assert.equal(await page.evaluate(()=>typeof globalThis.__railTest),'undefined');
 const count=await el('#browse .fleet').textContent();
 assert.match(count,/simulated train/);
 log('Map',count);
 await page.waitForFunction(()=>typeof document.fonts==='undefined'||document.fonts.status==='loaded');
 if(!isFile)await page.waitForFunction(()=>performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.bin')).length>=3);
 await shot('map');
 await click('#followTrain');assert.equal(await el('#followTrain').getAttribute('aria-pressed'),'true');
 await click('#followTrain');assert.equal(await el('#followTrain').getAttribute('aria-pressed'),'false');
 await click('#browse .fleet');await click('[data-do=tab][data-id=routes]');
 assert.equal(await page.locator('#results .listRow').count(),18);await page.keyboard.press('Escape');
 for(const [query,station,walk,count]of [
  ['Shaw Memorial','Park Street','Boston Common',7],
  ['Declaration balcony','State','Old State House',4],
  ['Trinity Church','Copley','Copley Square',1],
  ['Chart House','Aquarium','Long Wharf',2]
 ]){
  await el('#finder').fill(query);
  const result=page.locator('#results [data-do=station]').filter({hasText:station});
  assert.equal(await result.count(),1);
  assert((await result.innerText()).includes(walk),query+' walk missing from search');
  await result.click();
  const photo=page.locator('#modal[open] .cityCard');
  assert((await photo.innerText()).includes(walk));
  const width=await photo.evaluate(async b=>{
   const img=b.querySelector('img');await img.decode();
   return [img.naturalWidth,img.naturalHeight,b.scrollWidth-b.clientWidth];
  });
  assert.deepEqual(width,[730,391,0]);
  await click('#modal [data-do=stationPlatforms]');
  const sides=await page.locator('#modal [data-do=stationStart]').filter({hasText:'City walk'}).evaluateAll(btn=>btn.map(b=>[b.dataset.path,+b.dataset.index]));
  assert.equal(sides.length,count,station+' linked platform sides');
  if(station==='Copley'){
   const [trip,k]=sides[0];
   assert.equal(railway.paths.find(r=>r.id===trip).stops[k].id,'70154');
   await shot('city-copley');
  }
  await page.keyboard.press('Escape');
 }
 log('Walking','Four landmark searches, four distinct posters and 14 linked platform sides');
 await el('#finder').fill('Kendall');await click('[data-do=station][data-id="place-knncl"]');
 await click('[data-do=atStop][data-path="Red-3-0"]');
 assert.match(await el('#selection').innerText(),/Braintree/);
 await click('#mast [data-do=settings]');await el('#quality').selectOption('low');
 await el('#captions').check();await el('#hints').uncheck();await click('#modal .solid');
 log('Dispatch','Follow toggled; 18 directions; Kendall to Braintree selected');
 if(!mapOnly){
  if(drive)await click('#selection [data-do=drive]');
  else{
   await click('#browse [data-do=explore]');
   const cards=page.locator('#modal [data-do=tour] img');
   assert.equal(await cards.count(),tours.length);
   const photos=await cards.evaluateAll(async (images,harvard)=>{
    await Promise.all(images.map(i=>i.decode()));
    return {unique:new Set(images.map(i=>i.src)).size,valid:images.every(i=>{
     const ramp=+i.closest('[data-id]').dataset.id===harvard;
     return i.naturalWidth===(ramp?896:730)&&i.naturalHeight===(ramp?504:391);
    })};
   },tours.findIndex(t=>t.poster==='Harvard'));
   assert.deepEqual(photos,{unique:tours.length,valid:true});
   log('Tour cards',photos);await shot('rides');
   await click('#modal [data-do=tour][data-id="'+index+'"]');
  }
  await page.waitForFunction(()=>!document.querySelector('#loading').hidden||!document.querySelector('#ride').hidden);
  await page.waitForFunction(()=>document.querySelector('#loading').hidden||document.querySelector('#modal[open][data-topic=graphics]'));
  const err=await page.evaluate(()=>document.querySelector('#modal[open][data-topic=graphics]')?.innerText);
  assert(!err,err);
  await page.keyboard.press('p');await el('#pauseSign').waitFor({state:'visible'});
  const state=await page.evaluate(()=>({view:document.querySelector('#views [aria-pressed=true]')?.dataset.view,mode:document.querySelector('#driveType').textContent,heading:document.querySelector('#routeBox').innerText,display:document.querySelector('#warning').textContent,canvas:[document.querySelector('#screen').width,document.querySelector('#screen').height]}));
  assert.equal(state.view,drive?'cab':tours[index].view);assert.equal(state.mode,drive?'MANUAL':'AUTO');
  assert(state.canvas[0]>=100&&state.canvas[1]>=100);
  log('Entered 3D',state);await shot('game');
  if(!drive&&tours[index].places){
   await page.keyboard.press('p');
   await el('#transferGuide').waitFor({state:'visible'});
   await shot('city-guide');
   await click('#transferGuide [data-do=transferAuto]');
   assert.match(await el('#transferGuide').innerText(),/Auto-walk|Resume/i);
   await click('#transferGuide [data-do=transferAuto]');
   assert.match(await el('#transferGuide').innerText(),/Pause walk/i);
   log('Interaction','Guidance appears after alighting; pause and resume the walk');
  }else{
  await page.keyboard.press('2');await el('#views [data-view=passenger][aria-pressed=true]').waitFor();
  await page.keyboard.press('e');await page.keyboard.press('v');
  await page.keyboard.press('o');await el('#viewfinder').waitFor({state:'visible'});
  assert.equal(await el('#focal').isVisible(),false);
  await click('#lighter');assert.equal(await el('#photoEV').innerText(),'+0.5 EV');
  await click('#closePhoto');await el('#viewfinder').waitFor({state:'hidden'});
  await click('#hud [data-do=settings]');await click('#modal [data-do=weather][data-id=rain]');await click('#modal .solid');
  await page.keyboard.press('h');await el('#unhide').waitFor();await click('#unhide');
  await shot('passenger');
  assert.match(await el('#weatherHUD').textContent(),/Rain/);
  await page.keyboard.press('a');await el('#driveType').filter({hasText:drive?'AUTO':'MANUAL'}).waitFor();
  log('Interaction','Paused; changed to passenger; moved viewpoint; tested viewfinder; switched weather; toggled HUD and control mode');
  }
  await click('#hud [data-do=map]');await el('#home').waitFor({state:'visible'});
  log('Returned','Map');
 }
 if(!isFile){
  assert(!network.some(v=>v.status>=400),JSON.stringify(network));
  const bins=network.filter(r=>r.path.endsWith('.bin'));
  assert(bins.length>=(mapOnly?3:6),JSON.stringify(network));
 }else assert.equal(network.length,0);
 assert.deepEqual(errors,[]);
 assert.equal(warnings.filter(x=>/WebGL error|INVALID_|Scene unavailable|THREE.WebGLProgram: Shader Error/i.test(x)).length,0,JSON.stringify(warnings));
 log('PASS',{name,warnings:warnings.length,requests:network.length});
}finally{
 writeFileSync(dir+'result.json',JSON.stringify({name,reports,errors,warnings,network},null,2));
 await browser.close();
}
