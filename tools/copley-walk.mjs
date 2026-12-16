import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {COPLEY_EAST,COPLEY_WEST,COPLEY_YAW,copleyDoors,copleyWorld} from '../src/copley-layout.js';

const from=process.argv.includes('--inbound')?COPLEY_WEST:COPLEY_EAST;
const opponent=from===COPLEY_EAST?COPLEY_WEST:COPLEY_EAST;
const startDoor=from===COPLEY_EAST?'bpl-2':'church-1';
const finishDoor=from===COPLEY_EAST?'church-1':'bpl-2';
const visualShort=process.argv.includes('--visual-only');
const requireTour=process.argv.includes('--tour'),withPictures=!process.argv.includes('--fast'),quality=process.env.QUALITY||'low';
const width=Number(process.env.WIDTH||1040),height=Math.round(width*9/16);
const path=process.env.QA||'qa/app/Headway-Boston.html';
const out=process.env.OUT||'qa/journeys/copley-'+from;
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const errors=[],state=[];
try{
 const page=await browser.newPage({viewport:{width,height},offline:true});
 page.on('pageerror',e=>{errors.push(e.stack);console.error('PAGE',e.stack?.slice(0,900))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text());console.error('CONSOLE',m.text().slice(0,350));}});
 page.setDefaultTimeout(220000);
 await page.goto(pathToFileURL(path).href);
 await page.waitForFunction(()=>!!window.__railTest?.atlas?.data);
 await page.evaluate(async ({quality,from,alpha,origin,requireTour})=>{
   const {game:g,traffic,paths,settings}=window.__railTest;
   const p=[...paths.values()].find(p=>p.primary&&p.route==='Green-B'&&p.stops.some(s=>s.id===from));
   if(!p)throw Error('No B service at '+from);
   const s=p.stops.find(s=>s.id===from);
   g.tick=()=>{};settings.quality=quality;settings.sound=false;settings.hints=false;settings.reduced=true;traffic.jump(13*3600+28*60);
   await g.start({id:requireTour?'copley-tour-player':'copley-physical-qa-'+from,manual:true,route:p.route,pathId:p.id,headsign:p.headsign,d:s.d,
      stationId:s.parentId,stopId:s.id,status:'STOPPED_AT',speed:0},'ride',requireTour?{physicalCopley:true,poster:'CopleySquare',stationStart:true}:{});
   if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent);
   const w=g.world,j=g.journey,a=j.a,{sin,cos}=Math;
   w.resolution=1;w.resize();w.ungraded=quality==='low';w.carIndex=0;
   const local=(x,z)=>{x-=origin.x;z-=origin.z;return {x:cos(alpha)*x-sin(alpha)*z,z:sin(alpha)*x+cos(alpha)*z}};
   window.probe=()=>{
    const s=w.siteState,k=w.copley,f=w.run.frame,foot=f.point(a.d,a.x,a.y);
    return {p:s?{x:s.x,y:s.y,z:s.z,mode:s.mode,cell:s.cell,paid:s.paid,gate:s.lastGate,gates:s.gates}:{
     ...local(foot.x,foot.z),y:foot.y,mode:a.location,paid:a.station?.id},
     id:a.station?.id,d:a.d,railX:a.x,pan:w.pan,elapsed:j.elapsed,age:j.current?.age,phase:j.current?.phase,
     vehicle:j.current?.vehicle?.id,root:k?.geometry.root.id,street:k?.street.group.id,
     streetVisible:k?.street.group.visible,frame:f.copleyPhysical,plan:k?.plan.deck,
     menu:document.querySelector('#modal')?.open,portal:!!w.connection||j.transfers.active,
     camera:w.camera.position.toArray(),train:w.incoming?.train.cars.map(c=>c.group.position.toArray()),
     staged:k?.preview?.incoming?.train.cars.map(c=>c.group.position.toArray()),
     schedule:j.scheduleNow};
   };
   window.turn=(yaw,tilt=-.04)=>{
     const d=yaw-w.pan;w.look(-Math.atan2(Math.sin(d),Math.cos(d))/(.0041*w.zoom),(w.tilt-tilt)/(.0041*w.zoom))
   };
   window.stepN=n=>{for(let i=0;i<n;i++)j.advance(1/30);g.updateHUD()};
   window.still=()=>{
     w.render(g.params());return{...probe(),jpg:w.canvas.toDataURL('image/jpeg',.95).split(',')[1]};
   };
   window.lookTo=(x,z,tilt=-.04)=>{
     const {p}=probe(),angle=Math.atan2(p.x-x,p.z-z);
     window.turn(w.siteState?angle:angle+alpha-w.run.frame.yaw(a.d),tilt);
   };
   window.planAlong=at=>{
    const f=w.run.frame,s=a.nav.sample(at,a.side),p=f.point(at,s.edge+s.side*.36,a.y);
    return local(p.x,p.z);
   };
   window.routeToMouth=()=>{
    const {plan}=w.copley,k=plan.cells.get(plan.deck[a.station.id]),nav=a.nav,frame=w.run.frame;
    const mid=(k.a[0]+k.b[0])*.5,zin=(k.a[1]+k.b[1])*.5;
    let d=0,delta=Infinity;
    for(let q=a.station.d-47;q<a.station.d+47;q+=.02){
     const p=frame.point(q),c=local(p.x,p.z),dist=Math.hypot(c.x-mid,c.z-zin);
     if(dist<delta){d=q;delta=dist}
    }
    return {d,c:k.a,target:k.b};
   };
   window.leg=(below,above)=>{
    const p=w.copley.plan,route=(from,to,seen=new Set())=>{
      if(from===to)return [to];seen.add(from);
      for(const e of p.joins.get(from))if(!seen.has(e.id)){
       const next=route(e.id,to,seen);if(next)return [from,...next];
      }
      return null;
    };
    if(above){const ids=route(p.deck[a.station.id],below);return ids.map(id=>{const c=p.cells.get(id);return {id,kind:c.kind,door:c.door,goal:c.b}})}
    const to=a.station.id===p.cells.get(below).side?a.station.id:Object.keys(p.deck).find(s=>s!==a.station.id);
    const ids=route(below,p.deck[to]);
    return ids.map(id=>{const c=p.cells.get(id);return {id,kind:c.kind,door:c.door,goal:c.a}})
   };
   window.connectedStreet=(door,point)=>{
    const {p}=probe(),k=w.copley.plan.cells.get(door);
    return w.copley.plan.crossStreet([p.x,p.z],[point[0]+k.u*.53,point[1]+k.v*.53]);
   };
   window.keepWalk=(x,z,mode=null)=>{
    const cap=Math.ceil(Math.hypot(x-probe().p.x,z-probe().p.z)*21.6)+210;
    let moved=0,seam=null,stall=0;
    for(let i=0;i<cap;i++){
      const before=probe(),p=before.p,goal=Math.hypot(x-p.x,z-p.z);
      if(goal<.044||mode==='deck'&&!w.siteState||mode==='room'&&w.siteState)break;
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
 },{quality,from,alpha:COPLEY_YAW,origin:copleyWorld(0,0),requireTour});
 if(!requireTour)await page.locator('#quickOff').click();
 await page.evaluate(()=>stepN(168));
 const mark=async id=>{
  const s=withPictures?await page.evaluate(()=>still()):await page.evaluate(()=>probe());
  if(s.jpg){writeFileSync(out+'/'+id+'.jpg',Buffer.from(s.jpg,'base64'));delete s.jpg}
  state.push({id,...s});console.log(id,s.p.mode,s.p.cell,s.p.paid,s.p.x.toFixed(3),s.p.z.toFixed(3),s.p.y.toFixed(3));
  assert.equal(s.menu,false);assert.equal(s.portal,false);return s;
 };
 const move=async (id,x,z,mode=null,eps=.15)=>{
  await page.keyboard.down('w');
  const s=await page.evaluate(([x,z,mode])=>keepWalk(x,z,mode),[x,z,mode]);
  await page.keyboard.up('w');
  console.log(id,'move',s.p,s.goal,s.seam);
  assert(s.jump<.095,id+' stepped '+s.jump+'m');
  if(mode==='room')assert(s.p.mode!=='platform',id+' physical throat was not entered');
  else if(mode==='deck')assert(s.p.mode==='platform',id+' deck not reached');
  else assert(s.goal<eps,id+' remaining '+s.goal);
  return s;
 };
 await page.evaluate(()=>{const w=window.__railTest.game.world;turn(-w.walker.side*Math.PI*.5,-.055)});
 const start=await mark('01-platform');
 assert.equal(start.id,from);assert(start.root);assert(start.frame);
 const rear=await page.evaluate(()=>routeToMouth()),sign=Math.sign(rear.d-start.d);
 console.log('mouth',rear,start);
 for(let n=3;n<Math.abs(rear.d-start.d);n+=3){
   const p=await page.evaluate(d=>planAlong(d),start.d+sign*n);
   await move('along deck '+n,p.x,p.z);
 }
 const p=await page.evaluate(d=>planAlong(d),rear.d);
 await move('align physical mouth',p.x,p.z);
 const step=await move('enter throat',...rear.target,'room');
 assert(step.seam<.075);
 await page.evaluate(([x,z])=>lookTo(x,z),rear.target);await mark('02-physical-throat');
 const up=await page.evaluate(id=>leg(id,true),startDoor);
 for(const {id,kind,door,goal} of up){
  if(kind==='landing'&&!door)continue;
  if(kind==='stairs'){await page.evaluate(([x,z])=>lookTo(x,z,.13),goal);await mark('03-'+id+'-looking-up')}
  await move('out '+id,...goal);
 }
 const street=await mark('04-unpaid-street');
 await move('clear the entry canopy',street.p.x+.63,street.p.z-2.65,null,.19);
 await page.evaluate(({p})=>lookTo(p.x-1.11,p.z+.45,.22),street);
 await mark('04A-historic-from-street');
 if(visualShort){assert.deepEqual(errors,[]);console.log('PASS: physical tour through street with all stair render checkpoints');}else{
 assert.equal(street.p.mode,'street');assert.equal(street.p.gates,1);
 const aim=copleyDoors[from===COPLEY_EAST?'church':'bpl'].point;
 const across=await page.evaluate(({finishDoor,aim})=>connectedStreet(finishDoor,aim),{finishDoor,aim});
 for(const [i,p] of across.entries()){
  await move('street '+i,...p,null,.21);
  if(i%2===0){await page.evaluate(([x,z])=>lookTo(x,z,.025),aim);await mark('05-Boylston-'+i)}
 }
 const down=await page.evaluate(id=>leg(id,false),finishDoor);
 for(const {id,kind,door,goal} of down){
  if(kind==='landing'&&!door)continue;
  if(kind==='deck'){
   const ext=await page.evaluate(id=>{const c=window.__railTest.game.world.copley.plan.cells.get(id);return [c.a[0]-c.u*.51,c.a[1]-c.v*.51]},id);
   const delivered=await move('down '+id,...ext,'deck');assert(delivered.seam<.075);
  }else await move('down '+id,...goal);
  if(id==='west-paid'||id==='east-paid')await mark('06-opposite-fare');
 }
 const end=await mark('07-opposite-platform');
 assert.equal(end.id,opponent);assert.equal(end.root,start.root);assert.equal(end.street,start.street);
 assert.deepEqual(errors,[]);
 console.log('PASS: actual game accepts proper outward fare, marked surface crossing and opposite inward fare, no portal or geometric rebase');
 }
}finally{
 writeFileSync(out+'/telemetry.json',JSON.stringify({state,errors},null,2));
 await browser.close();
}
