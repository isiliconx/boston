// Replay an actual archived outbound call after alighting at its origin.
// This is a timetable exercise, not a report of a live yard movement.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const id=process.env.SERVICE||'Red-1-0',hour=Number(process.env.HOUR||16+28/60);
const ramp=process.env.RAMP_STOP;
const out=process.env.OUT||'qa/journeys/terminal-'+id+(ramp?'-'+ramp:'');
const quality=process.env.QUALITY||'low',width=Number(process.env.WIDTH||832);
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({
 executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1,offline:true});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,310))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text().slice(0,420))});
 page.setDefaultTimeout(300000);
 await page.goto(pathToFileURL('qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async({id,quality,hour,ramp})=>{
  const {game:g,traffic,paths,settings}=window.__railTest;
  const path=paths.get(id),stop=ramp?path.stops.find(s=>s.id===ramp):path.stops[0];
  if(!stop)throw Error('Unknown platform for this service: '+ramp);
  g.tick=()=>{};
  Object.assign(settings,{quality,sound:false,hints:false,hour,sun:'normal'});
  traffic.jump(Math.round(hour*3600));
  await g.start({id:'qa-'+path.id,manual:true,route:path.route,pathId:path.id,headsign:path.headsign,
   d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'ride',
   {poster:stop.name,cam:{carIndex:0}});
  if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
  const w=g.world,j=g.journey;
  w.resolution=1;w.resize();
  window.turn=(yaw,tilt=0)=>{
   const a=yaw-w.pan;
   w.look(-Math.atan2(Math.sin(a),Math.cos(a))/(.0041*w.zoom),(w.tilt-tilt)/(.0041*w.zoom));
  };
  for(let t=0;t<20;t++)j.advance(.1);
  g.updateHUD();
 },{id,quality,hour,ramp});
 await page.locator('#quickOff').click();
 if(ramp){
  const {probeTrolleyRamp}=await import('./check-trolley-ramp.mjs');
  await probeTrolleyRamp(page,out);
  assert.deepEqual(errors,[]);
 }else{
 const start=await page.evaluate(()=>{
  const g=window.__railTest.game,j=g.journey,w=g.world,a=j.a;
  for(let i=0;i<85&&!a.outside;i++)j.advance(.1);
  for(let i=0;i<14;i++)j.advance(.1);
  if(!a.outside)throw Error('Not on the platform');
  const side=Math.sign(a.x),reverse=a.station.id==='70504';
  j.buttons.add('w');
  window.turn(-side*Math.PI/2);
  for(let i=0;i<14;i++)j.advance(.1);
  window.turn(0);
  for(let i=0;i<17;i++)j.advance(.1);
  j.buttons.delete('w');
  for(let k=0;k<3600&&!(j.gone&&j.allowSkip&&j.current?.eta>60&&j.current?.shuntLead);k++)j.advance(.1);
  if(!j.allowSkip||!j.current?.shuntLead)throw Error('No verified origin approach found at '+a.station.name);
  j.skip();
  const call=j.current,vehicle=call.vehicle.id,eta=call.eta;
  w.zoom=.925;
  const staged=call.visible&&call.phase==='waiting'&&call.speed===0;
  let train=staged?w.incoming?.train:null,prior=staged?call.d:-1e6,tick=0,
      first=staged?call.d-a.station.d:null,board=false;
  if(staged&&(!train||first> -75))throw Error('Staged car not clear of passenger platform');
  window.watch=(fraction,extra=0)=>{
   const to=Math.ceil((fraction*eta+extra)*30);
   while(tick<to){
    tick++;j.advance(1/30);
    const v=j.current;
    if(v.vehicle?.id!==vehicle||v.mode!=='schedule')throw Error('Service changed at '+tick);
    if(!v.visible){
     if(train)throw Error('Lost train at '+tick);
     continue;
    }
    if(!train){
     train=w.incoming?.train;first=v.d-a.station.d;
     if(!train||(reverse?-first:first)> -55)throw Error('First car too close: '+first);
    }
    if(train!==w.incoming?.train||prior> -1e5&&(Math.abs(v.d-prior)>.47||
      (v.d-prior)*(reverse?-1:1)<-.001))throw Error('Continuity '+tick);
    if(v.emptyStock&&(!train.restoreReverseCab||v.door||w.incoming.people.people.length))
      throw Error('Reverse move must have relief cab and no passengers');
    if(v.door>0&&(v.speed>0||v.d!==a.station.d))throw Error('Door opening before stop');
    prior=v.d;board||=v.canBoard;
   }
   const pan=.31+.84*Math.min(1,Math.max(0,(fraction-.42)/.45));
   window.turn(side*(reverse?pan:Math.PI-pan),-.024);
   w.render(g.params());g.updateHUD();
   return {image:w.canvas.toDataURL('image/jpeg',.94).split(',')[1],state:{
    tick,eta:j.current.eta,phase:j.current.phase,delta:j.current.d-a.station.d,speed:j.current.speed,door:j.current.door,
    visible:j.current.visible,first,board,gl:w.renderer.getContext().getError(),
    reverse:!!w.incoming?.train.restoreReverseCab,stage:j.current.shuntStage,
    passengers:w.incoming?.people.people.length}};
  };
  return {station:a.station.name,vehicle,eta,lead:call.shuntLead,platformSide:side,reverse};
 });
 console.log('Start',start);
 assert.ok(start.eta>=start.lead&&start.eta<=start.lead+2.01);
 const samples=[];
 for(const [index,f] of [0,.20,.43,.59,.74,.90,1].entries()){
  const {image,state}=await page.evaluate(f=>window.watch(f,f===1?2:0),f);
  console.log(index,JSON.stringify(state));
  assert.equal(state.gl,0);samples.push(state);
  writeFileSync(out+'/'+index+'.jpg',Buffer.from(image,'base64'));
 }
 assert(samples.at(-1).board);
 if(start.reverse){
  assert.ok(samples.some(s=>s.stage==='reverse-in'&&s.reverse&&s.speed>2));
  assert.ok(samples.some(s=>s.stage==='cab-change'&&s.reverse&&s.speed===0));
  assert.equal(samples.at(-1).reverse,false);
 }
 assert.deepEqual(errors,[]);
 writeFileSync(out+'/positions.json',JSON.stringify({start,samples}));
 console.log('PASS: one scheduled train, continuous measured motion, boarding at rest.');
 }
}finally{await browser.close()}
