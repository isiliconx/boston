// Exercise a real itinerary. QA controls the clock/draw cadence, never the
// player's location, selected station, passage or destination.
import {chromium} from 'playwright';
import {tours} from '../src/tours.js';
import {scenicServiceTime} from '../src/traffic.js';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const args=process.argv.slice(2),key=args[0]||'state',touch=args.includes('--touch'),quick=args.includes('--quick');
const index=tours.findIndex(t=>t.guidedExit==='landmark:'+key),tour=tours[index];
assert(tour,'Expected common, state, copley or wharf.');
const dest=process.env.OUT??('qa/journeys/city-'+key+(touch?'-touch':''));
mkdirSync(dest,{recursive:true});
const native=process.env.GPU==='1';
const launch={executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:native?['--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer',...(process.platform==='win32'?['--use-angle=d3d11']:[])]:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']};
const width=+(process.env.W||1136),height=+(process.env.H||645),quality=process.env.QUALITY||'low';
const browser=await chromium.launch(launch);
try{
 const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width,height},deviceScaleFactor:1,offline:true,hasTouch:touch,isMobile:touch});
 const errors=[],samples=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack?.slice(0,770))});
 page.on('console',m=>{
  if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text().slice(0,500));console.log('GL',m.text().slice(0,979))}
  if(m.type()==='warning'&&/not found|shader|unavailable|WebGL: INVALID|TypeError/.test(m.text()))console.warn(m.text().slice(0,272));
 });
 const click=async q=>touch?page.locator(q).tap():page.locator(q).click();
 page.setDefaultTimeout(345000);
 await page.goto(pathToFileURL(process.env.APP||'qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(q=>{
  const {game,settings}=window.__railTest;
  settings.quality=q;settings.sound=false;settings.hints=false;
  game.tick=()=>{};
 },quality);
 await click('#browse [data-do=explore]');
 const card='#modal [data-do=tour][data-id="'+index+'"]';
 assert.match(await page.locator(card).innerText(),new RegExp(tour.name));
 await page.screenshot({path:dest+'/walks.jpg',quality:88});
 const before=performance.now();
 await click(card);
 await page.waitForFunction(()=>window.__railTest.game.active&&window.__railTest.game.journey&&document.querySelector('#loading')?.hidden||document.querySelector('#modal[open][data-topic=graphics]'));
 const err=await page.evaluate(()=>document.querySelector('#modal[open][data-topic=graphics]')?.innerText);
 assert(!err,err);
 const driver=await page.evaluate(()=>{
  const {world:w}=window.__railTest.game,gl=w.renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');
  return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 });
 if(native)assert.doesNotMatch(driver,/llvmpipe|swiftshader|software|Microsoft Basic Render/i);
 console.log(key,'startup',Math.round(performance.now()-before)+'ms',driver);
 const trial=async (name,arg=0,limit=245)=>{
  const o=await page.evaluate(([name,arg,limit])=>{
   const {game:g}=window.__railTest,j=g.journey,w=g.world;
   let eyeMax=0,turnMax=0,time=0,hit=false;
   let prev,last;
   const start=performance.now();
   for(let i=0;i<limit*30;i++){
    j.advance(1/30);
    const s=w.passage,r=s?.street,q=s?.hall?.streetProfile;
    if(s){
     const p=s.hall.pose(s.step/s.hall.length,s.x,s);
     if(prev){
      eyeMax=Math.max(eyeMax,prev.distanceTo(p.position));
      const a=w.pan-last;
      turnMax=Math.max(turnMax,Math.abs(Math.atan2(Math.sin(a),Math.cos(a))));
     }
     prev=p.position;last=w.pan;
    }
    time=(i+1)/30;
    if(name==='platform'&&j.a.outside||
     name==='lobby'&&q&&!r&&s.step>s.hall.length-4.8||
     name==='pay'&&r?.d>.985||
     name==='first'&&r?.d>q.first+.3||
     name==='up'&&r?.d>q.travel-6.35||
     name==='exit'&&r?.d>q.travel-.74||
     name==='walk'&&r?.stage==='outside'&&Math.hypot(...r.point)>1.04||
     name.startsWith('stop')&&r?.arrived===arg&&r.wait>=1||
     name==='depart'&&s?.back&&r&&r.stage==='outside'&&r.trail?.length&&time>1.2||
     name==='return'&&s?.back&&r?.stage==='entry'&&r.d<q.travel-3.44||
     name==='down'&&s?.back&&r?.stage==='entry'&&r.d<q.first+1.93||
     name==='back'&&s?.back&&!r&&s.step<s.hall.length-2.23||
     name==='end'&&j.a.outside&&!j.transfers.active){
      hit=true;break;
    }
    if(!j.transfers.active&&j.a.outside&&time>1.9)break;
    if(!s?.auto&&s?.street&&s.street.arrived===-1&&time>2.2)break;
   }
   const logic=performance.now()-start;
   w.render(g.params());g.updateHUD();
   const s=w.passage,u=document.getElementById('transferGuide'),r=s?.street,q=s?.hall?.streetProfile;
   const beforeRead=performance.now()-start;
   const raw=w.renderer.domElement.toDataURL('image/jpeg',.975).split(',')[1];
   return {name,hit,id:q?.def.id,steps:q?.steps,stops:q?.graph.stops.length,d:r?.d,point:r?.point,key:r?.target,arrived:r?.arrived,step:s?.step,
    at:j.a.station?.id,left:j.gone,platform:j.a.outside,mode:j.live?'live':'schedule',elapsed:j.elapsed,time,
    deltaClock:j.scheduleNow-j.elapsed,option:j.transfers.walk?.option?.id,view:w.camera.position.toArray(),pitch:w.tilt,pan:w.pan,
    departure:g.run.clock,eyeMax,turnMax,controls:u?.innerText,auto:s?.auto,back:s?.back,moving:s?.street&&w.audioInfo.street?.moving,
    scroll:u?.scrollWidth,client:u?.clientWidth,triangles:w.renderer.info.render.triangles,
    calls:w.renderer.info.render.calls,gl:w.renderer.getContext().getError(),raw,logic,beforeRead,ms:performance.now()-start};
  },[name,arg,limit]);
  const {raw,...state}=o;samples.push(state);
  writeFileSync(dest+'/'+name+'-view.jpg',Buffer.from(raw||'','base64'));
  writeFileSync(dest+'/measurements.json',JSON.stringify(samples,null,2));
  console.log(key,name,o.hit?'+':'FAILED',o.id,o.at,'t',o.elapsed.toFixed(1),o.controls?.replace(/\n/g,' / '),o.triangles,Math.round(o.ms)+'ms',o.eyeMax.toFixed(4));
  if(!o.hit)console.log(state);
  await page.screenshot({path:dest+'/'+name+'.jpg',quality:91,timeout:200000});
  assert.equal(o.gl,0);assert.equal(o.mode,'schedule');assert(o.platform);
  assert(Math.abs(o.deltaClock-scenicServiceTime(tour.hour))<.02,'Clock discontinuity');
  assert(o.hit,name+' not reached');
  if(name!=='end'&&name!=='platform'){assert.equal(o.id,key);assert(o.scroll<=o.client+1)}
  assert(o.eyeMax<.105,'Eye discontinuity '+o.eyeMax);
  return state;
 };
 async function souvenir(){
  if(touch)await click('#hud [data-do=photo]');else await page.keyboard.press('o');
  assert(await page.locator('#streetGlass').isVisible());
  for(const mm of [35,50,85,24]){
   await click('#streetGlass [data-do=glass'+mm+']');
   assert.equal(await page.locator('#streetGlass [aria-pressed=true]').innerText(),String(mm));
  }
  const proof=await page.evaluate(()=>{
   const {game:g}=window.__railTest,j=g.journey,w=g.world,r=w.passage.street;
   const before={time:j.scheduleNow,point:r.point,arrival:r.arrived};
   for(let i=0;i<30*8;i++)j.advance(1/30);
   w.render(g.params());g.photo.frame();g.updateHUD();
   const b=document.getElementById('viewfinder').getBoundingClientRect();
   const controls=['photoTools','streetGlass'].map(id=>document.getElementById(id).getBoundingClientRect());
   return {steady:g.journey===j&&r.arrived===before.arrival&&Math.hypot(r.point[0]-before.point[0],r.point[1]-before.point[1])<.01,
    fits:[b,...controls].every(q=>q.left>=-.02&&q.right<=innerWidth+.02&&q.top>=0&&q.bottom<=innerHeight+.02),
    dt:j.scheduleNow-before.time,target:w.frameSize(true),fov:w.camera.fov,aspect:w.camera.aspect};
  });
  console.log('Camera held',proof);assert(proof.steady);assert(proof.fits);assert(Math.abs(proof.dt-8)<.01);
  assert(Math.abs(proof.fov-2*Math.atan(.5/Math.min(1,proof.aspect))*180/Math.PI)<.02);
  await page.screenshot({path:dest+'/lens.jpg',quality:94});
  const ready=page.waitForEvent('download');ready.catch(()=>{});
  await click('#shutter');
  await page.evaluate(()=>{
   const {game:g}=window.__railTest;
   if(!g.photo.pending)throw Error('No pending photo');
   g.photo.beforeDraw();g.world.render(g.params());g.photo.frame();
  });
  const photo=await ready;
  assert.match(photo.suggestedFilename(),/-24mm-.*\.png$/);
  console.log('Photo',photo.suggestedFilename());
  await photo.saveAs(dest+'/postcard.png');
  const raw=readFileSync(dest+'/postcard.png');
  assert.equal(raw.readUInt32BE(16),proof.target.width);assert.equal(raw.readUInt32BE(20),proof.target.height);
  assert(raw.length>32000);
  await click('#closePhoto');
  await page.evaluate(()=>window.__railTest.game.photo.beforeDraw());
 }
 if(!quick)await trial('platform');
 const start=await trial('lobby');
 if(!quick){
  await trial('pay');
  if(start.steps){await trial('first');await trial('up')}
  await trial('exit');
 }
 await trial('walk');
 if(args.includes('--manual')){
  // Interrupt the guide, step on foot, and make it find the way from
  // the new position. The passenger never leaves this street graph.
  const pose=()=>page.evaluate(n=>{
   const {game:g}=window.__railTest,j=g.journey;
   for(let i=0;i<n;i++)j.advance(1/30);
   const s=j.w.passage;return {auto:s.auto,p:s.street.point};
  },23);
  const prev=await pose();
  await page.keyboard.down('w');const walk=await pose();await page.keyboard.up('w');
  assert(!walk.auto);assert(Math.hypot(walk.p[0]-prev.p[0],walk.p[1]-prev.p[1])>.2,'No response to W');
  await page.keyboard.press('e');
  assert((await pose()).auto);
 }
 for(let i=0;i<start.stops;i++){
  await trial('stop'+(i+1),i);
  if(args.includes('--photo')&&i===(key==='copley'?1:start.stops-1))await souvenir();
  if(args.includes('--manual')&&i<start.stops-1){
   await page.evaluate(()=>{for(let n=0;n<14;n++)window.__railTest.game.journey.advance(1/30)});
   assert.equal(await page.evaluate(()=>window.__railTest.game.world.passage.auto),false);
   await page.keyboard.press('e');
  }
 }
 if(touch)await click('#transferGuide [data-do=transferCancel]');
 else await page.keyboard.press('t');
 if(!quick){await trial('depart');await trial('return');if(start.steps)await trial('down')}
 await trial('back');const end=await trial('end');
 assert.equal(start.at,end.at);assert(end.left);
 if(args.includes('--board')){
  const arrival=await page.evaluate(()=>{
   const {game:g}=window.__railTest,j=g.journey;
   const start=j.elapsed;
   let approach=0;
   for(let n=0;n<30*1700;n++){
    if(j.boardable&&j.a.frameState?.source==='incoming'&&j.a.frameState.remainingDwell>=8)break;
    const service=j.current;
    if(service?.visible&&service.speed>.08)approach++;
    j.advance(1/30);
   }
   window.__railTest.priorTrain=g.run;
   j.w.render(g.params());g.updateHUD();
   const f=j.a.frameState;
   return {seconds:j.elapsed-start,approach,valid:j.boardable&&f?.source==='incoming',
    doorDistance:j.a.closest?.distance,route:g.run.path.id,dwell:f?.remainingDwell,
    line:j.current?.path?.id,phase:j.current?.phase,door:f?.door,stop:j.a.station?.id};
  });
  console.log(key,'waiting on return',arrival);
  assert(arrival.valid);assert(arrival.doorDistance<24);
  await page.screenshot({path:dest+'/later-train.jpg',quality:91,timeout:200000});
  if(touch)await click('#useDoor');else await page.keyboard.press('e');
  const later=await page.evaluate(()=>{
   const {game:g,priorTrain}=window.__railTest,j=g.journey;
   for(let i=0;i<30*29&&j.outside;i++)j.advance(1/30);
   j.w.render(g.params());g.updateHUD();
   return {boarded:!j.outside&&g.run!==priorTrain,station:g.run.stop?.id,route:g.run.path.id,
    clock:j.scheduleNow-j.elapsed,elapsed:j.elapsed,remaining:g.run.dwell};
  });
  console.log(key,'boarded',later);assert(later.boarded);
  assert(Math.abs(later.clock-scenicServiceTime(tour.hour))<.025);
  writeFileSync(dest+'/later.json',JSON.stringify({arrival,later},null,2));
  await page.screenshot({path:dest+'/aboard.jpg',quality:91,timeout:200000});
 }
 assert.deepEqual(errors,[]);
 console.log('Verified '+start.at+' → '+tour.name+' → '+end.at+', '+end.elapsed.toFixed(1)+' simulated seconds');
}finally{await browser.close()}
