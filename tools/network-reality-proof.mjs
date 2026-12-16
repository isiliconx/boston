import {chromium} from 'playwright';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import {scenario} from '../src/service.js';
const all=[
 ['central','Red-3-0','Central'],['shawmut','Red-1-0','Shawmut'],
 ['wellington','Orange-3-0','Wellington'],['government-blue','Blue-6-0','Government Center'],
 ['bu-central','Green-B-812-0','Boston University Central'],['coolidge','Green-C-832-0','Coolidge Corner'],
 ['waban','Green-D-855-0','Waban'],['union','Green-D-855-0','Union Square'],
 ['mission-park','Green-E-C1-0','Mission Park'],['northeastern','Green-E-C1-0','Northeastern University'],['ball-square','Green-E-C1-0','Ball Square'],
 ['mattapan','Mattapan-_-1','Mattapan'],
];
const scope=process.argv.slice(2).length?all.filter(([id])=>process.argv.slice(2).includes(id)):all;
assert(scope.length);
const dir=process.env.OUT||'../headway-network-evidence';mkdirSync(dir,{recursive:true});
const out=[],touch=process.env.TOUCH==='1';
for(const [id,route,name] of scope){
 const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
  args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:touch?{width:390,height:744}:{width:840,height:534},deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text().slice(0,1000));});
  await page.route(/^https?:\/\//,route=>route.abort('internetdisconnected'));
  const href=pathToFileURL(process.env.BUILD||'qa/app/Headway-Boston.html').href;
  await page.goto(href+'?parkGreen=1');
  await page.waitForFunction(()=>__railTest?.atlas?.data);
  const path=network.paths.find(x=>x.id===route),n=path.stops.findIndex(s=>s.name===name),vehicle=scenario(path,n);
  console.log('Starting',id,vehicle.stopId);
  await page.evaluate(async({vehicle,quality})=>{
   const {game:g,settings,traffic}=__railTest;
   settings.quality=quality;settings.sound=false;
   g.tick=()=>{};clearTimeout(traffic.timer);
   await g.start(vehicle,'ride');
   if(!g.active)throw Error(document.querySelector('#modal')?.innerText||'Game inactive');
   window.gfoot=(frames)=>{
    for(let i=0;i<frames;i++)g.journey.advance(1/30);
    g.updateHUD();
    return {outside:g.journey.a.outside,d:g.journey.a.d,x:g.journey.a.x,stop:g.journey.a.station?.id,path:g.run.path.id,vehicle:g.run.vehicle.id};
   };
   window.gshot=()=>{
    const w=g.world,gl=w.renderer.getContext(),now=performance.now();
    w.render(g.params());gl.finish();
    const elapsed=performance.now()-now,info=w.renderer.info.render;
    const station=[];w.scene.traverse(x=>{if(x.userData.station?.id===vehicle.stopId)
     station.push([x.userData.station.type,x.userData.lightingModel??'custom',x.userData.station.locationFidelity]);});
    const png=w.renderer.domElement.toDataURL('image/png').split(',')[1];
    return {png,elapsed,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,gl:gl.getError(),calls:info.calls,station};
   };
  },{vehicle,quality:process.env.QUALITY||'low'});
  await page.evaluate(()=>gfoot(50));
  await page.locator('#quickOff').click();
  const off=await page.evaluate(()=>gfoot(125));assert(off.outside,JSON.stringify(off));assert.equal(off.stop,vehicle.stopId);
  assert.equal(off.path,route);
  await page.evaluate(()=>{const {game:g}=__railTest;g.world.pan=0;g.world.tilt=0;});
  if(touch){
   const pad=await page.locator('#movePad').boundingBox();const cdp=await page.context().newCDPSession(page);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pad.x+pad.width*.5,y:pad.y+pad.height*.155}]});
   await page.evaluate(()=>gfoot(16));await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.keyboard.down('w');await page.evaluate(()=>gfoot(16));await page.keyboard.up('w');
  }
  const after=await page.evaluate(()=>gfoot(2));
  assert.equal(after.vehicle,off.vehicle);const distance=Math.hypot(after.d-off.d,after.x-off.x);assert(distance>.08&&distance<1.2,JSON.stringify({off,after}));
  if(process.env.SNAP!=='0'){
   await page.evaluate(()=>{const {game:g}=__railTest;const {world:w}=g;w.pan=.34;w.tilt=-.035;});
   const {png,...capture}=await page.evaluate(()=>gshot());
   assert.equal(capture.gl,0);assert(png?.length>2048);
   writeFileSync(dir+'/'+id+(touch?'-touch':'')+'.png',Buffer.from(png,'base64'));
   Object.assign(after,capture);
  }
  assert.deepEqual(errors,[]);
  out.push({id,quality:process.env.QUALITY||'low',touch,route,name,...after});
  console.log('PASS',out.at(-1));
 } catch(error){console.error(id,error);out.push({id,error:error.message,errors});process.exitCode=1;}
 finally{await browser.close();writeFileSync(dir+'/network-'+scope.map(x=>x[0]).join('_')+(touch?'-touch':'')+'.json',JSON.stringify(out,null,2));}
}
