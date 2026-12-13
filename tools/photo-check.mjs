// A press on the real shutter must download the framebuffer, not the HUD,
// an old pose or a clear buffer. No Playwright screenshot is used for this test.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const mobile=process.argv.includes('--touch');
const quality=process.env.QUALITY||(mobile?'low':'high');
const size=mobile?{width:390,height:844}:{width:+process.env.W||896,height:+process.env.H||532};
const output='qa/viewfinder/'+quality+'-'+size.width+'/';
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:size,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,offline:true,acceptDownloads:true});
 page.setDefaultTimeout(210000);
 const errors=[];
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text().slice(0,550));console.log(errors.at(-1))}});
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});
 await page.goto(process.env.APP_URL||pathToFileURL('qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async quality=>{
  const {game:g,paths,settings,traffic}=window.__railTest;
  const path=paths.get('Red-3-0'),stop=path.stops.find(s=>s.name==='Kendall/MIT');
  // Step the normal RAF callback on demand so the reference and test share one pose.
  window.rafStep=g.tick.bind(g);g.tick=()=>{};settings.quality=quality;settings.hints=false;settings.sound=false;
  settings.weather='clear';settings.sun='manual';settings.hour=15;
  traffic.jump(16*3600+28*60);
  await g.start({id:'qa-Red-3-0',label:'QA',manual:true,fleet:'red',route:path.route,pathId:path.id,d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'ride');
  if(!g.active)throw Error(document.querySelector('#modal')?.textContent||'No active game');
  // Reproduce the lower preview resolution used by the adaptive renderer.
  g.world.resolution=.61;g.world.resize();
  g.journey.advance(1.91);g.world.zoom=.82;g.world.pan=-.23;
 },quality);
 const tap=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
 if(mobile)await tap('#hud [data-do=hud]');
 if(mobile||size.width<1160){
  if(!mobile)await tap('#hud [data-do=hud]');
  await tap('#lensStub');
 }else await tap('#hud [data-do=photo]');
 assert.equal(await page.locator('#viewfinder').isVisible(),true);
 const state=await page.evaluate(()=>{
  const {game:g}=window.__railTest;
  const dt=g.run.clock;
  if(g.paused)throw Error('The camera must not pause the game');
  g.journey.advance(.11);
  if(!(g.run.clock>dt))throw Error('The game no longer advances');
  g.freeze(true);
  const tools=document.querySelector('#photoTools').getBoundingClientRect();
  return {left:tools.left,right:tools.right,top:tools.top,bottom:tools.bottom,quality:g.world.quality,depth:!!g.world.optics,
   preview:[g.world.canvas.width,g.world.canvas.height],target:g.world.frameSize(true)};
 });
 assert.ok(state.left>=0&&state.right<=size.width&&state.bottom<=size.height);
 console.log('controls',state);
 const save=async(name,key=false)=>{
  const ready=page.waitForEvent('download');ready.catch(()=>{});
  if(key)await page.keyboard.press('Enter');else await tap('#shutter');
  await page.evaluate(()=>{
   const g=window.__railTest.game;
   if(!g.photo.pending)throw Error('Shutter not armed');
   window.rafStep(performance.now());
   const gl=g.world.renderer.getContext(),error=gl.getError();
   if(error)throw Error('WebGL '+error);
  });
  const download=await ready;
  assert.match(download.suggestedFilename(),/^Headway-Red-passenger-.*\.png$/);
  const file=output+name+'.png';
  await download.saveAs(file);
  const bytes=readFileSync(file);
  assert.equal(bytes.readUInt32BE(16),state.target.width);assert.equal(bytes.readUInt32BE(20),state.target.height);
  assert.ok(state.target.width>state.preview[0]&&state.target.height>state.preview[1]);
  const restored=await page.evaluate(()=>{
   const {game:g}=window.__railTest;
   if(g.world.canvas.width!==g.world.frameSize(true).width)throw Error('Shutter did not render a full frame');
   const t=g.run.clock;window.rafStep(performance.now());
   if(g.run.clock!==t||g.photo.restore)throw Error('Paused shutter disturbed the simulation or left an outstanding resize');
   return [g.world.canvas.width,g.world.canvas.height];
  });
  assert.deepEqual(restored,state.preview);
  const result=await page.evaluate(async src=>{
   const f=await createImageBitmap(new Blob([Uint8Array.from(atob(src),c=>c.charCodeAt(0))],{type:'image/png'}));
   const c=document.createElement('canvas');c.width=f.width;c.height=f.height;
   const ctx=c.getContext('2d');ctx.drawImage(f,0,0);f.close();
   const {data}=ctx.getImageData(0,0,c.width,c.height);
   let lum=0,edge=0,count=0;
   for(let i=4;i<data.length;i+=4){
    lum+=data[i+1];edge+=Math.abs(data[i+1]-data[i-3]);count++;
   }
   return {lum:lum/count,edge:edge/count};
  },bytes.toString('base64'));
  console.log(name,bytes.length,result);
  assert.ok(result.lum>12&&result.edge>1.4);
  return result;
 };
 const original=await save('01-sharp');
 await tap('#lighter');
 const bright=await save('02-light',!mobile);
 assert.ok(bright.lum>original.lum+2);
 await tap('#darker');
 if(state.depth){
  const x=.475*size.width,y=.467*size.height;
  if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  assert.equal(await page.locator('#meter').isVisible(),true);
  const focus=await save('03-spot');
  assert.ok(focus.edge<original.edge*.998);
  await tap('#focal');assert.equal(await page.locator('#meter').isVisible(),false);
 }
 if(mobile)await tap('#closePhoto');else await page.keyboard.press('Escape');
 assert.equal(await page.locator('#viewfinder').isVisible(),false);
 assert.equal(await page.evaluate(()=>!!window.__railTest.game.world.lens),false);
 if(await page.locator('#unhide').isVisible())await tap('#unhide');
 assert.equal(await page.locator('#hud').isVisible(),true);
 await page.keyboard.press('o');assert.equal(await page.locator('#viewfinder').isVisible(),true);
 const firstSize=await page.locator('#shutter').getAttribute('title');
 await page.setViewportSize({width:size.width+23,height:size.height+15});
 await page.waitForFunction(old=>{
  const g=window.__railTest.game;
  const next=document.querySelector('#shutter').title;
  const {width,height}=g.world.frameSize(true);
  return old!==next&&next.includes(width+' × '+height);
 },firstSize);
 await page.keyboard.press('o');assert.equal(await page.locator('#hud').isVisible(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS');
}finally{await browser.close()}
