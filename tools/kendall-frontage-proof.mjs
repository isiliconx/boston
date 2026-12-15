import {chromium} from 'playwright';
import {writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const sources=[['before',process.env.BEFORE??'.tmp/before.html'],['after',process.env.AFTER??'qa/app/Headway-Boston.html']];
const output=process.env.OUT??'.tmp/fixed-frontage-proof';
mkdirSync(output,{recursive:true});
for(const [name,file] of sources){
 const browser=await chromium.launch({executablePath:process.env.CHROME??'/tmp/chromium',
  args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
 try{
  console.log('boot',name,file);
  const p=await browser.newPage({viewport:{width:1240,height:805},offline:true}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::'))errors.push(m.text());});
  await p.goto(pathToFileURL(file).href);
  console.log('HTML ready',name);
  await p.waitForFunction(()=>!!window.__railTest?.atlas?.data,null,{timeout:120000});
  await p.evaluate(async ()=>{
   const {game:g,traffic,paths,settings}=window.__railTest,p=paths.get('Red-3-0'),s=p.stops.find(s=>s.id==='70071');
   g.tick=()=>{};settings.quality='low';settings.sound=false;settings.hints=false;settings.reduced=true;
   traffic.jump(16*3600+28*60);
   await g.start({id:'kendall-frontage-photo',manual:true,route:p.route,pathId:p.id,headsign:p.headsign,d:s.d,
      stationId:s.parentId,stopId:s.id,status:'STOPPED_AT',speed:0},'ride');
   if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
   const w=g.world,a=g.journey.a;
   w.resolution=1; w.resize();
   w.carIndex=w.train.cars.length-1;
   window.stepFrontage=(n)=>{for(let i=0;i<n;i++)g.journey.advance(1/30);g.updateHUD()};
   stepFrontage(55);
   window.painted=(x,z,tx,tz,weather,height)=>{
      w.kendall.state=w.siteState={x,y:w.kendall.plan.worldY(x,z)+height,z,mode:'street',settled:true,room:'street',berth:'70071',paid:null,since:0,distance:0,speed:0};
      w.pan=Math.atan2(x-tx,z-tz);w.tilt=-.031; w.zoom=.8;
      a.location='platform';a.active=true;a.station=w.run.stop;a.nav=w.stationNav(w.run.stop);a.d=w.run.stop.d;a.x=2.61;a.y=1.22;a.side=1;
      const param={...g.params(),hour:weather==='rain'?19.75:14.10,weather,time:654.51};
      w.render(param);
      return {shot:w.canvas.toDataURL('image/jpeg',.94).split(',')[1],tiles:w.city.stats().tiles,eye:w.camera.position.toArray(),fov:w.camera.fov,calls:w.stats().calls};
   };
  });
  console.log('car ready',name);
  await p.locator('#quickOff').click();
  await p.evaluate(()=>stepFrontage(156));
  await p.waitForFunction(()=>!!window.__railTest.game.world.kendall);
  console.log('street ready',name);
  const cases=[['north',-8.694,7.343,-6,-14.4,'clear',0],['north-angle',-11,-6.2,-24,-14,'rain',0],['south',-8.793,-7.87,-17,16,'clear',0],['welcome',38,-8.2,42,15.70,'clear',0]];
  const stats=[];
  for(const [view,...pose] of cases){
   const {shot,...rest}=await p.evaluate(pose=>painted(...pose),pose);
   writeFileSync(output+'/'+name+'-'+view+'.jpg',Buffer.from(shot,'base64'));
   stats.push({view,...rest});console.log(name,view,rest);
  }
  writeFileSync(output+'/'+name+'.json',JSON.stringify({stats,errors},null,2));
  if(errors.length)throw Error(errors.join('\n').slice(0,2000));
 }finally{await browser.close()}
}
