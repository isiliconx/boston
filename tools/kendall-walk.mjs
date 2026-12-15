// Private/documented QA: real keyboard and camera controls, no setPosition
// or UI transfer button. Position reads drive the timing of held keys.
import {chromium} from 'playwright';import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync,existsSync} from'node:fs';import assert from'node:assert/strict';

const QA=process.env.QA||'qa/app/Headway-Boston.html',out=process.env.OUT||'qa/journeys/kendall',photo=!process.argv.includes('--fast');
const quality=process.env.QUALITY||'low',width=Number(process.env.WIDTH||1120),height=Math.round(width*9/16);
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const errors=[],state=[];
try{
 const page=await browser.newPage({viewport:{width,height},offline:true});
 page.on('pageerror',e=>{errors.push(e.stack);console.error('PAGE',e.stack?.slice(0,700))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text());console.error('CONSOLE',m.text().slice(0,350));}});
 page.setDefaultTimeout(220000);
 await page.goto(pathToFileURL(QA).href);
 await page.waitForFunction(()=>!!window.__railTest?.atlas?.data);
 await page.evaluate(async quality=>{
   const {game:g,traffic,paths,settings}=window.__railTest,p=paths.get('Red-3-0'),s=p.stops.find(s=>s.id==='70071');
   g.tick=()=>{};settings.quality=quality;settings.sound=false;settings.hints=false;settings.reduced=true;traffic.jump(16*3600+28*60);
   await g.start({id:'kendall-platform-qa',manual:true,route:p.route,pathId:p.id,headsign:p.headsign,d:s.d,
      stationId:s.parentId,stopId:s.id,status:'STOPPED_AT',speed:0},'ride');
   if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
   const w=g.world,j=g.journey,a=j.a,{sin,cos}=Math,alpha=.104,X=-2150,Z=-715;
   w.resolution=1;w.resize();w.ungraded=quality==='low';w.carIndex=w.train.cars.length-1;
   const local=(x,z)=>{x-=X;z-=Z;return {x:cos(alpha)*x+sin(alpha)*z,z:-sin(alpha)*x+cos(alpha)*z}};
   window.probe=()=>{
     const s=w.siteState,k=w.kendall,c=w.camera,f=w.run.frame,foot=f.point(a.d,a.x,a.y);
     return {p:s?{x:s.x,y:s.y,z:s.z,mode:s.mode,room:s.room,paid:s.paid,gate:s.lastGate,gates:s.gates}:{
      ...local(foot.x,foot.z),y:foot.y,mode:a.location,paid:a.station?.id},
      id:a.station?.id,d:a.d,railX:a.x,pan:w.pan,elapsed:j.elapsed,age:j.current?.age,phase:j.current?.phase,
      vehicle:j.current?.vehicle?.id,city:w.city.stats().tiles,station:w.rail&&[...w.rail.active].find(c=>c.entity?.group.userData.station?.parentId==='place-knncl')?.entity.group.id,
      root:k?.geometry.root.id,menu:document.querySelector('#modal')?.open,hasPortal:!!w.connection,
      camera:c.position.toArray(),quaternion:c.quaternion.toArray(),
      schedule:j.scheduleNow};
   };
   window.turn=(yaw,tilt=-.02)=>{
     const d=yaw-w.pan;w.look(-Math.atan2(Math.sin(d),Math.cos(d))/(.0041*w.zoom),(w.tilt-tilt)/(.0041*w.zoom))
   };
   window.stepN=(n)=>{for(let i=0;i<n;i++)j.advance(1/30);g.updateHUD()};
   window.still=()=>{
     w.render(g.params());return{...probe(),jpg:w.canvas.toDataURL('image/jpeg',.95).split(',')[1]};
   };
   window.lookTo=(x,z)=>{
     const {p}=probe(),angle=Math.atan2(p.x-x,p.z-z);
     window.turn(w.siteState?angle:angle+alpha-w.run.frame.yaw(a.d));
   };
   window.planAlong=at=>{const f=w.run.frame,s=a.nav.sample(at,a.side),p=f.point(at,s.edge+.89,a.y);return local(p.x,p.z)};
   window.rearApproach=()=>{
     const k=w.kendall,g=k.plan.gates.find(q=>q.id==='sm'),f=w.run.frame,s=a.nav.sample(g.railD,a.side);
     const foot=f.point(g.railD,s.edge+.78,a.y);
     return {...local(foot.x,foot.z),d:g.railD,mouthX:g.mouthX,threshold:g.threshold};
   };
   window.keepWalk=(x,z,stopMode=null)=>{
    const max=Math.ceil(Math.hypot(x-probe().p.x,z-probe().p.z)*21.6)+170;
    let moved=0,seam=null,stall=0;
    for(let i=0;i<max;i++){
      const before=probe(),p=before.p,goal=Math.hypot(x-p.x,z-p.z);
      if(goal<.049||stopMode==='deck'&&!w.siteState||stopMode==='room'&&w.siteState)break;
      window.lookTo(x,z);j.advance(1/30);
      const after=probe(),q=after.p,d=Math.hypot(q.x-p.x,q.z-p.z,q.y-p.y);
      moved=Math.max(d,moved);
      if((p.mode==='platform')!==(q.mode==='platform'))seam=d;
      stall=d<.001?stall+1:0;
      if(stall>8)break;

    }
    g.updateHUD();return {...probe(),jump:moved,seam,goal:Math.hypot(x-probe().p.x,z-probe().p.z)};
   };
   stepN(55)
 },quality);
 await page.locator('#quickOff').click();await page.evaluate(()=>stepN(156));
 const mark=async id=>{
   const s=photo?await page.evaluate(()=>still()):await page.evaluate(()=>probe());
   if(s.jpg){writeFileSync(out+'/'+id+'.jpg',Buffer.from(s.jpg,'base64'));delete s.jpg;}
   state.push({id,...s});console.log(id,s.p.mode,s.p.room,s.p.paid,s.p.x.toFixed(3),s.p.z.toFixed(3),s.p.y.toFixed(3));
   assert.equal(s.menu,false);assert.equal(s.hasPortal,false);
   return s;
 };
 const move=async (id,x,z,mode=null,eps=.18)=>{
   await page.keyboard.down('w');
   const q=await page.evaluate(([x,z,mode])=>keepWalk(x,z,mode),[x,z,mode]);
   await page.keyboard.up('w');
   console.log(id,'move',q.p,q.goal,q.seam);
   assert(q.jump<.095,id+' stepped '+q.jump+'m');
   if(mode==='room')assert(q.p.mode!=='platform',id+' door not entered');
   else if(mode==='deck')assert(q.p.mode==='platform',id+' deck not reached');
   else assert(q.goal<eps,id+' remaining '+q.goal);
   return q;
 };
 await page.evaluate(()=>turn(-1.6));const start=await mark('01-original-platform');
 const rear=await page.evaluate(()=>rearApproach());
 const sign=Math.sign(rear.d-start.d);
 for(let n=5;n<Math.abs(rear.d-start.d);n+=5){
   const p=await page.evaluate(d=>planAlong(d),start.d+sign*n);
   await move('along-deck '+n,p.x,p.z);
 }
 await move('along-deck arrival',rear.x,rear.z);
 await move('paid-threshold',rear.mouthX,rear.threshold+.6,'room');
 await mark('02-no-portal-platform-mouth');
 await move('fare-align',.428,7.552);
 await move('first-fare-bank',.428,12.46);
 const south=await mark('03-south-unpaid-lobby');assert(south.p.gate?.id==='knncl-036');
 await move('centre before stairs',2.079,12.46);await move('main flight bottom',2.079,30.06);
 await move('halfway up south',2.079,22.28);await mark('04-south-stairs');
 await move('south street',2.079,14.30);await mark('05-south-entrance');
 await move('right on plaza',2.079,10);
 await move('west curb approach',-8.694,7.343);
 await page.evaluate(()=>lookTo(-8.793,-6.241));await mark('06-cross-main-street');
 await move('walk crosswalk',-8.793,-6.241);await mark('07-north-sidewalk');
 if(process.argv.includes('--plaza')){
  const before=await page.evaluate(()=>probe());
  await move('north pavement past former false wall',11.8,-9.30);
  await move('open plaza near planter',15.65,-13.87);
  await page.evaluate(()=>lookTo(29,-35));
  const plaza=await mark('07A-walkable-kendall-square-plaza');
  assert.equal(plaza.p.mode,'street');assert.equal(plaza.p.gates,before.p.gates);
  await move('plaza interior',15.25,-29.6);
  await page.evaluate(()=>lookTo(28,-18));
  await mark('07B-inside-kendall-square-plaza');
  await move('return from plaza',15.65,-13.87);
  await move('return along public sidewalk',11.8,-9.30);
  await move('rejoin original north approach',-8.793,-6.241);
 }
 await move('north approach bend',-6.2,-11.2);await move('main outbound headhouse',-3.146,-16.95);
 await move('lower roof landing',-3.146,-24.38);await mark('08-north-upper-flight');
 await move('lower stair throat',-5.16,-24.38);await move('bottom north stairs',-5.16,-16.01);
 await move('north hall',-5.16,-10.2);
 await move('ready at green validator',-3.567,-10.2);
 await move('into paid northern vestibule',-3.567,-7.55);
 const fare=await mark('09-north-paid-fare');assert.equal(fare.p.gate?.id,'knncl-039');assert.equal(fare.p.gates,2);
 await move('turned back to rail',-5.631,-7.55);
 const step=await move('delivered to Alewife deck',-5.631,-6.15,'deck');
 assert.equal(step.id,'70072');assert(step.seam<.075);
 const done=await mark('10-opposite-Alewife-deck');
 assert.equal(done.root,start.root);
 assert.equal(done.station,start.station,'physical shell changed');
 assert.deepEqual(errors,[]);
 console.log('PASS paid exit → real marked crossing → new fare → opposite train platform, one geometry scene');
}finally{
 writeFileSync(out+'/telemetry.json',JSON.stringify({state,errors},null,2));
 await browser.close();
}
