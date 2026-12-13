// Real user flow on the dispatch map. Use the optional release argument
// to enter the uninstrumented distribution at ordinary playback speed.
import {chromium} from 'playwright';
import {existsSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {STOP:station='Park Street',PATH_ID:origin='Red-3-0',APP_URL:release,OUT:dir='qa/journeys/entry'}=process.env;
const mobile=process.argv.includes('--touch');
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1140,height:660},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,offline:true});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,420))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text().slice(0,250))});
 page.setDefaultTimeout(180000);
 mkdirSync(dir,{recursive:true});
 const capture=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:93});
 const click=async q=>mobile?q.tap():q.click(),press=q=>click(page.locator(q).first());
 await page.goto(release||pathToFileURL('qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>!document.querySelector('#initializing')&&document.querySelector('#scaleText')?.textContent);
 if(!release){
  await page.evaluate(()=>{const {game:g,traffic,settings}=window.__railTest;
   g.tick=()=>{};settings.quality='low';settings.sound=false;traffic.jump(16*3600+28*60);
  });
 }else{
  assert.equal(await page.evaluate(()=>typeof window.__railTest),'undefined');
  await press('#mast [data-do=settings]');
  await page.selectOption('#quality','low');
  await press('#modal .solid');
 }
 await page.locator('#finder').fill(station);
 const row=page.locator('#results [data-do=station]').filter({hasText:station}).first();
 await click(row);await capture('01-map');
 await press('#modal [data-do=stationPlatforms]');
 const choices=page.locator('#modal [data-do=stationStart]');
 await choices.first().waitFor();
 await capture('02-directions');
 const stations=await choices.evaluateAll(list=>list.map(x=>[x.dataset.path,x.innerText,x.getBoundingClientRect().width]));
 assert.ok(stations.some(([p])=>p===origin),JSON.stringify(stations));
 assert.ok(await page.locator('#dialogBody').evaluate(b=>b.scrollWidth<=b.clientWidth+1),'button overflow');
 await press('#modal [data-do=stationStart][data-path="'+origin+'"]');
 if(!release&&await page.locator('#loading').isVisible()){
  assert.equal(await page.locator('#loadingText').textContent(),station);
  assert.equal(await page.locator('#loading').evaluate(b=>b.scrollWidth<=b.clientWidth+1),true,'loading screen fits');
  await capture('02-loading');
 }
 await page.waitForFunction(()=>!document.querySelector('#ride').hidden&&document.querySelector('#loading').hidden&&document.querySelector('#screen'));
 if(!release){
  const result=await page.evaluate(()=>{
   const {game:g}=window.__railTest,j=g.journey,a=j.a;
   for(let i=0;i<109&&!a.outside;i++)j.advance(.1);
   const landingTime=+j.elapsed.toFixed(2);
   if(a.outside)for(let i=0;i<25;i++)j.advance(.1);
   g.world.resolution=1;g.world.resize();g.world.render(g.params());g.audioTick();g.updateHUD();
   return {outside:a.outside,station:a.station?.name,live:j.live,status:g.run.commandOpen,time:landingTime,pan:g.world.pan,side:a.side,door:g.run.door,
    origin:g.run.path.id,offered:j.transfers.options().some(o=>o.kind==='visit'),safe:!!a.nav?.canStand(a.d,a.x,{side:a.side,radius:.205})};
  });
  console.log('alighted',result);
  assert.equal(result.live,false);assert.equal(result.outside,true);
  assert.ok(Math.abs(result.pan-result.side*.82)<.01,'platform face-in');
  assert.equal(result.safe,true);assert.equal(result.station,station);assert.equal(result.origin,origin);
 }
 await page.waitForFunction(()=>document.querySelector('#ride')?.classList.contains('onPlatform'),null,{timeout:150000});
 await capture('03-platform');
 const next=page.locator('#transferTrigger');
 if(await next.isVisible()){
  await click(next);
  if(await page.locator('[data-station-list=walk]').count())await press('[data-station-list=walk]');
  await capture('04-options');
  await page.keyboard.press('Escape');
 }
 await press('#hud [data-do=map]');await page.locator('#home').waitFor();
 assert.deepEqual(errors,[]);console.log('Entry PASS',release?'release':'QA',station,origin,mobile?'touch':'desktop');
}finally{await browser.close()}
