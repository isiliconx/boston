import {chromium} from 'playwright';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const name=process.argv[2]||'desktop',standard=name==='desktop',mobile=name==='mobile',drive=name==='drive',tour=name==='tour',real=name==='live';
const sw=new Set(['drive','tour','mobileDrive']).has(name);
const dir='qa/app/'+name+'/';mkdirSync(dir,{recursive:true});
const errors=[],warnings=[],log=[],timeline=[];
const start=Date.now(),elapsed=()=>((Date.now()-start)/1000).toFixed(2);
const browser=await chromium.launch({proxy:real&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}:undefined,executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const m=mobile||name==='mobileDrive';
 const page=await browser.newPage({viewport:m?{width:390,height:844}:sw?{width:1160,height:690}:{width:1440,height:900},deviceScaleFactor:1,hasTouch:m,isMobile:m,ignoreHTTPSErrors:real&&process.env.HEADWAY_QA_PROXY==='1'});
 page.setDefaultTimeout(sw?115000:real?85000:26000);
 page.on('pageerror',e=>{console.log('PAGE ERROR',e.message,e.stack?.slice(0,700));errors.push(e.message)});
 page.on('console',msg=>{if(msg.type()==='error'&&!msg.text().includes('net::')||msg.type()==='warning'){console.log(msg.type(),msg.text().slice(0,340));warnings.push(msg.text().slice(0,200))}});
 if(real)page.on('requestfailed',req=>console.log('Public transport fetch:',req.failure().errorText));
 if(real)page.on('response',res=>{if(res.url().includes('api-v3.mbta.com/'))console.log('Feed HTTP',res.status(),res.headers()['access-control-allow-origin'])});
 page.on('request',req=>{if(req.url().startsWith('http'))log.push(req.url())});
 if(!real)await page.route('https://api-v3.mbta.com/**',route=>route.abort('internetdisconnected'));
 await page.goto(process.env.APP_URL||pathToFileURL('qa/app/Headway-Boston.html').href);
 const get=s=>page.locator(s).first();
 const click=async s=>{await get(s).click()};
 const stable=async()=>page.waitForFunction(()=>window.__railTest?.atlas?.data&&!window.__railTest.atlas.flight);
 const shot=async id=>{
  console.log('capture',id,elapsed());
  await page.screenshot({path:dir+id+'.jpg',timeout:sw?105000:35000,quality:94});
  timeline.push([id,elapsed()]);
 };
 await stable();
 console.log('warm',elapsed(),await page.evaluate(()=>({card:document.getElementById('selection').innerText.slice(0,152),stations:__railTest.stations.length,fleet:__railTest.traffic.current.length,roads:__railTest.atlas.data.roads.length,screen:__railTest.atlas.screen})));
 assert.equal(await page.evaluate(()=>__railTest.stations.length),124);
 if(sw){
  await page.evaluate(()=>{__railTest.settings.quality='low'});
  if(tour){await click('[data-do=explore]');await click('[data-do=tour][data-id="0"]')}
  else{
   await get('#finder').fill('Kendall');
   await click('[data-do=station][data-id=place-knncl]');
   await click('[data-do=atStop][data-path="Red-3-0"]');
   await click('[data-do=drive]');
  }
  console.log('launch',elapsed());
  await page.waitForFunction(()=>__railTest.game.active||document.querySelector('#modal[open][data-topic=graphics]'));
  await page.evaluate(()=>__railTest.game.freeze(true));
  console.log('scene',elapsed(),await page.evaluate(()=>({stats:__railTest.game?.world?.stats(),audio:__railTest.game.audio?.ready,status:__railTest.game.run?.message,modal:document.getElementById('modal').innerText})));
  assert(await page.evaluate(()=>__railTest.game.active));
  await shot('in-game');
  await page.evaluate(()=>{const g=__railTest.game;g.view(g.world.view==='cab'?'passenger':'cab');g.freeze(false)});
  await page.waitForFunction(()=>__railTest.game.run.clock>1.7);
  await page.evaluate(()=>__railTest.game.freeze(true));await shot('changed-view');
  console.log('motion',elapsed(),await page.evaluate(()=>{const {game:g}=__railTest;const r=g.run;g.action('control');return {mode:r.mode,seconds:r.clock,d:r.d,door:r.door,gl:g.world.renderer.getContext().getError()}}));
  await click('[data-do=map]');await stable();
  await shot('back');
 }else if(real){
  await page.waitForFunction(()=>__railTest.traffic.state!=='checking');
  console.log('observations',await page.evaluate(()=>({state:__railTest.traffic.state,detail:__railTest.traffic.detail,counts:__railTest.traffic.counts,alerts:__railTest.traffic.alerts?.length})));
  await shot('real-feed');
  assert.notEqual(await page.evaluate(()=>__railTest.traffic.state),'error');
  await click('#mast [data-do=settings]');await click('#logan');
  await page.waitForFunction(()=>!document.getElementById('logan')?.disabled);
  console.log('weather',await page.evaluate(()=>({source:__railTest.settings.lastReport,weather:__railTest.settings.weather,time:__railTest.settings.sun})));
  await shot('weather');
 }else{
  await shot('map');
  await click('#followTrain');await stable();
  const follow=await page.evaluate(()=>{const {atlas:a}=__railTest,p=a.local(a.position(a.selection));return {active:a.following,delta:Math.hypot(p.x-a.center[0],p.y-a.center[1])}});
  assert(follow.active&&follow.delta<5);console.log('following',follow);
  await get('#atlas').focus();await page.keyboard.press('ArrowUp');
  assert.equal(await get('#followTrain').getAttribute('aria-pressed'),'false');
  await click('[data-do=line][data-line="Green"]');await stable();await shot('green');
  await get('#finder').fill('Park Street');await shot('search');
  await click('.listBody [data-do=station]');await shot('park');
  await click('#modal [data-do=atStop]');await stable();await shot('free');
  await click('[data-do=itinerary]');await shot('route');
  await page.keyboard.press('Escape');
  await click('#mast [data-do=sources]');await shot('source');await click('#modal [data-do=source][data-id=live]');
  assert.equal(await page.evaluate(()=>__railTest.traffic.current.length),0);
  await shot('no-live');
  await click('#mast [data-do=sources]');await click('#modal [data-do=source][data-id=schedule]');
  await click('#mast [data-do=settings]');await shot('settings');
  await click('#modal [data-do=weather][data-id=snow]');
  assert.equal(await page.evaluate(()=>__railTest.settings.weather),'snow');
  await page.keyboard.press('Escape');
  await click('#browse [data-do=explore]');await shot('rides');await page.keyboard.press('Escape');
  await click('[data-do=line][data-line=All]');await click('[data-do=fit]');await stable();await shot('fit');
  await click('[data-do=list]');await click('[data-do=tab][data-id=routes]');await shot('routes');
  assert.equal(await page.locator('#results .listRow').count(),18);
 }
 console.log('PASS',name,elapsed(),{errors,warnings,requests:log.length});assert.deepEqual(errors,[]);
}finally{
 writeFileSync(dir+'output.json',JSON.stringify({name,errors,warnings,log,timeline},null,2));
 await browser.close();
}
