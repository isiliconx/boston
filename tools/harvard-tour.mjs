// Click the same scenic card as the release player. Only time and rendering
// are stepped by the QA API. Route selection, alighting and guiding remain
// the normal player's responsibility.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {existsSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {tours} from '../src/tours.js';
import {scenicServiceTime} from '../src/traffic.js';
const out=process.env.OUT||'qa/journeys/harvard-tour';
const mobile=process.argv.includes('--touch');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const errors=[];
 const page=await browser.newPage({deviceScaleFactor:1,offline:true,
  hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:390,height:844}:{width:1056,height:628}});
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,280))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text().slice(0,420))});
 const click=async selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
 page.setDefaultTimeout(215000);
 await page.goto(pathToFileURL('qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(q=>{
  const {game,settings}=window.__railTest;
  settings.quality=q;settings.sound=false;settings.hints=false;
  game.tick=()=>{};
 },process.env.QUALITY||'low');
 await click('#browse [data-do=explore]');
 const index=tours.findIndex(t=>t.poster==='Harvard');
 const card='#modal [data-do=tour][data-id="'+index+'"]';
 assert.match(await page.locator(card).innerText(),/Walk through Harvard/);
 await page.locator(card).scrollIntoViewIfNeeded();
 await page.screenshot({path:out+'/card.jpg',quality:92});
 await click(card);
 await page.waitForFunction(()=>window.__railTest.game.active&&window.__railTest.game.journey&&document.querySelector('#loading')?.hidden);
 const sample=async(target,limit=90)=>{
  const state=await page.evaluate(([target,limit])=>{
   const {game:g}=window.__railTest,j=g.journey,w=g.world;
   const dt=1/30;
   let max=0,turns=0;
   for(let i=0;i<limit*30;i++){
    const last=j.transfers.walk,at=last?.step,x=last?.x;
    j.advance(dt);
    const s=w.passage;
    if(last===s&&s)max=Math.max(max,Math.hypot(s.step-at,s.x-x));
    if(s?.turnProgress)turns++;
    if(target==='upper'&&s?.step>1.84||
       target==='lobby'&&s?.step>48.3||
       target==='across'&&s?.turnProgress>1.547||
       target==='turn'&&s?.turnProgress>=Math.PI||
       target==='lower'&&s?.rampLane?.stopId==='70067'&&s.step<8.6||
       target==='end'&&j.a.station?.id==='70067'&&j.a.outside&&!j.transfers.active)break;
   }
   w.render(g.params());g.updateHUD();
   const s=w.passage,u=document.querySelector('#transferGuide');
   return {target,max,turns,auto:s?.auto,step:s?.step,lane:s?.rampLane?.stopId,pan:w.pan,
    onFoot:j.a.outside,at:j.a.station?.id,left:j.gone,walk:j.a.distance,
    departure:j.scheduleNow-j.elapsed,board:document.querySelector('#nextCaption').textContent,
    destination:document.querySelector('#nextName').textContent,
    guide:u?.innerText,scroll:u?.scrollWidth,client:u?.clientWidth,mode:j.live?'live':'schedule',hidden:!!document.getElementById('modal').open,
    hall:!!s,gl:w.renderer.getContext().getError()};
  },[target,limit]);
  console.log(target,JSON.stringify(state));
  assert.equal(state.gl,0);assert.equal(state.hidden,false);
  assert.equal(state.mode,'schedule');assert.ok(state.onFoot);
  assert(Math.abs(state.departure-scenicServiceTime(tours[index].hour))<.02,'Scenic clock jumped');
  if(target!=='end'){
   assert.equal(state.board,'Lower platform');
   assert.match(state.destination,/Ashmont|Braintree/);
  }
  assert.ok(state.scroll<=state.client+1);
  assert(state.max<.071,'unexpected jump: '+state.max);
  await page.screenshot({path:out+'/'+target+'.jpg',quality:92,timeout:200000});
  return state;
 };
 const upper=await sample('upper');
 assert.equal(upper.lane,'70068');assert(upper.auto);
 const lobby=await sample('lobby');assert.equal(lobby.lane,'70068');
 const arc=await sample('across');assert(arc.turns>50);
 const turn=await sample('turn');assert.equal(turn.lane,'70067');
 assert(Math.abs(Math.abs(turn.pan)-Math.PI)<.1);
 const inbound=await sample('lower');assert.equal(inbound.lane,'70067');
 const platform=await sample('end');assert.equal(platform.at,'70067');assert(!platform.hall);
 assert(platform.walk-upper.walk>93,'missed a ramp');
 assert.deepEqual(errors,[]);
 console.log('PASS: actual scenic card → down from Alewife side → level turn → down to inbound side');
}finally{await browser.close()}
