// Click the same scenic card as the release player. Only time and rendering
// are stepped by the QA API. Route selection, alighting and guiding remain
// the normal player's responsibility.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {existsSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {tours} from '../src/tours.js';
const out=process.env.OUT||'qa/journeys/porter-tour';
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
 const index=tours.findIndex(t=>t.poster==='Porter');
 const card='#modal [data-do=tour][data-id="'+index+'"]';
 assert.match(await page.locator(card).innerText(),/Ride Porter/);
 await page.screenshot({path:out+'/card.jpg',quality:92});
 await click(card);
 await page.waitForFunction(()=>window.__railTest.game.active&&window.__railTest.game.journey&&document.querySelector('#loading')?.hidden);
 const run=async(target,count=1800,paint=true)=>{
  const state=await page.evaluate(([target,count,paint])=>{
   const {game:g}=window.__railTest,j=g.journey;
   for(let i=0;i<count;i++){
    j.advance(.1);
    const s=j.transfers.walk;
    if(target==='ride'&&s?.flight?.stage==='ride'||target==='gate'&&s?.atGate||
     target==='stairs'&&s?.back&&!s.escalator&&s.step<s.hall.profile.shaft.d1-7||
     target==='return'&&!j.transfers.active)break;
   }
   if(paint)g.world.render(g.params());g.updateHUD();
   const s=j.transfers.walk;
   return {target,at:j.atStation?.name,mode:j.live?'live':'schedule',onFoot:j.outside,stage:s?.stage,gate:s?.atGate,
    started:s?.escalator,lane:s?.flight?.lane,ride:s?.flight?.elapsed,returning:s?.back,walk:g.world.walker.distance,
    car:g.run.vehicle.id,left:j.gone,labels:document.querySelector('.transferGuideTools')?.innerText,
    scroll:document.querySelector('#transferGuide').scrollWidth,client:document.querySelector('#transferGuide').clientWidth,
    gl:g.world.renderer.getContext().getError()};
  },[target,count,paint]);
  console.log(state);
  assert.equal(state.gl,0);
  assert.equal(state.at,'Porter');assert.equal(state.onFoot,true);
  assert.equal(state.mode,'schedule');
  assert.ok(state.scroll<=state.client+1);
  if(paint)await page.screenshot({path:out+'/'+target+'.jpg',quality:92});
  return state;
 };
 const start=await run('ride',1150,false);
 assert.equal(start.lane,0);assert.ok(start.started);
 const halfway=await run('half',437);
 assert.ok(halfway.ride>43&&halfway.ride<44);
 assert.ok(Math.abs(halfway.walk-start.walk)<.001);
 const gate=await run('gate');
 assert.ok(gate.gate&&gate.left);
 assert.match(gate.labels,/Ride down/);assert.match(gate.labels,/Take stairs/);
 await click('[data-do=transferAuto]');
 const stairs=await run('stairs');
 assert.ok(stairs.returning&&!stairs.started);
 const back=await run('return');
 assert.equal(back.stage,undefined);
 assert.deepEqual(errors,[]);
 console.log('PASS: actual scenic card → moving staircase → lobby → fixed stairs → same platform');
}finally{await browser.close()}
