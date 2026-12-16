import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=process.env.OUT||'qa/journeys/kenmore';mkdirSync(out,{recursive:true});
const quality=process.env.QUALITY||'low',from=process.env.FROM||'71150',to=from==='71150'?'71151':'71150';
const QA=process.env.QA||'qa/app/Headway-Boston.html';
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const errors=[],poses=[];
try{
 const page=await browser.newPage({viewport:{width:1120,height:735},offline:true});
 page.on('pageerror',e=>{errors.push(e.stack);console.error('PAGE',e.stack?.slice(0,900))});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text());console.error('CONSOLE',m.text().slice(0,300))}});
 page.setDefaultTimeout(220000);
 await page.goto(pathToFileURL(QA).href);
 await page.waitForFunction(()=>!!window.__railTest?.atlas?.data);
 const start=await page.evaluate(async ({quality,from})=>{
   const {game:g,traffic,paths,settings}=window.__railTest;
   const p=[...paths.values()].find(p=>p.primary&&p.route==='Green-B'&&p.stops.some(s=>s.id===from));
   if(!p)throw Error('Missing B pattern for '+from);
   const s=p.stops.find(s=>s.id===from);
   g.tick=()=>{};settings.quality=quality;settings.sound=false;settings.hints=false;settings.reduced=true;settings.sun='manual';settings.hour=13.55;settings.weather='clear';
   traffic.jump(13*3600+32*60);
   await g.start({id:'kenmore-private-play-'+from,manual:true,route:p.route,pathId:p.id,headsign:p.headsign,d:s.d,
     stationId:s.parentId,stopId:s.id,status:'STOPPED_AT',speed:0},'ride',{kenmorePreview:true,stationStart:true});
   if(!g.active)throw Error(document.querySelector('#dialogBody')?.textContent??'Game not active');
   const w=g.world,j=g.journey,a=j.a,F=()=>w.run.frame,K=()=>w.kenmore;
   for(let frame=0;frame<380&&!K();frame++)j.advance(1/30);
   if(!K())throw Error('No physical Kenmore controller entered '+JSON.stringify({frame:F().kenmoreFitted,a:a.active,outside:a.outside,position:a.location,door:w.run.door,stop:w.run.stop?.id}));
   w.resolution=1;w.resize();
   const local=(x,z)=>[x-K().plan.origin.x,z-K().plan.origin.z];
   const desc=()=>{
    const s=w.siteState,foot=F().point(a.d,a.x,a.y),q=local(foot.x,foot.z),p=s?[s.x,s.z,s.y]:[...q,foot.y];
    return {p,stop:a.station.id,kind:s?.mode??a.location,cell:s?.cell??'rail-platform',paid:s?.paid??true,
      gates:s?.gates??0,gate:s?.lastGate,frame:F().kenmoreFitted,root:K().street.root.uuid,site:K().halls.root.uuid,
      live:j.live,camera:w.camera.position.toArray(),legacy:!!w.connection||j.transfers.active,
      incoming:w.incoming?.info?.phase??null,preview:K().preview?.incoming?.info?.phase??null,
      exteriorVisible:K().street.root.visible,rendering:j.outside,programs:w.renderer.info.programs?.length};
   };
   const heading=(x,z,tilt=-.07)=>{
    const {p}=desc(),angle=Math.atan2(p[0]-x,p[1]-z),yaw=wrap(angle-(w.siteState?0:F().yaw(a.d)));
    w.look(-wrap(yaw-w.pan)/(.0041*w.zoom),(w.tilt-tilt)/(.0041*w.zoom));
   };
   const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
   const plan=K().plan;
   window.describe=desc;window.lookAtPlan=heading;
   window.passage=(id,position=1)=>{const c=plan.cells.get(id);if(!c)throw Error('Unknown '+id);
    return [c.a[0]+(c.b[0]-c.a[0])*position,c.a[1]+(c.b[1]-c.a[1])*position]};
   window.stairMouth=(dir)=>plan.mouths.find(q=>q.id===dir+'-stairs');
   window.exteriorDoor=id=>plan.exterior[id];
   window.navigateStreet=(to)=>{const {p:[x,z]}=desc();return plan.street.route([x,z],to);};
   window.takeShot=()=>{w.render(g.params());return {...desc(),jpg:w.canvas.toDataURL('image/jpeg',.95).split(',')[1]};};
   window.moveGoal=(x,z,tol=.062)=>{
    let max=0,stall=0,cell=null,authentic=false,steps=0;const cap=Math.ceil(Math.hypot(x-desc().p[0],z-desc().p[1])*26)+210;
    for(let i=0;i<cap;i++){
     const a=desc(),q=Math.hypot(x-a.p[0],z-a.p[1]);
     if(q<tol)break;
     heading(x,z);if(!j.buttons.has('w'))j.key({key:'w',preventDefault(){}});j.advance(1/30);steps++;
     const b=desc(),d=Math.hypot(...a.p.map((v,j)=>v-b.p[j]));max=Math.max(max,d);
     if(a.kind!==b.kind||a.cell!==b.cell)cell=b.cell;
     authentic|=b.kind==='stairs'||b.kind==='hall'||b.kind==='street';
     if(d<.002)stall++;else stall=0;
     if(stall>18)break;
    }
    g.updateHUD();const r=desc();return {...r,max,stall,steps,delta:Math.hypot(x-r.p[0],z-r.p[1])};
   };
   return desc();
 },{quality,from});
 assert.equal(start.frame,true);assert.equal(start.legacy,false);assert.equal(start.stop,from);console.log('Started',start.p,start.kind,from);
 assert.equal(await page.locator('#transferTrigger').count(),1);assert(await page.locator('#transferTrigger').isHidden());
 await page.keyboard.press('t');assert.equal(await page.locator('#modal').evaluate(x=>x.open),false);
 const expect=async (p,{cell,stop,mode,picture,name,tol=.10}={})=>{
  let r;
  await page.keyboard.down('w');
  try{r=await page.evaluate(([p,t])=>window.moveGoal(...p,t),[p,tol]);}finally{await page.keyboard.up('w');}
  assert(r.delta<tol+.04,name+' movement '+JSON.stringify(r));assert(r.max<.081,name+' jump '+JSON.stringify(r));
  assert.equal(r.legacy,false);assert.equal(r.root,start.root);assert.equal(r.site,start.site);
  if(cell)assert.equal(r.cell,cell,name);if(stop)assert.equal(r.stop,stop,name);if(mode)assert.equal(r.kind,mode,name);
  poses.push({name,...r});console.log(name,r.cell,r.kind,r.p.map(q=>q.toFixed(2)).join('/'),r.max.toFixed(4));
  if(picture){
   const still=await page.evaluate(()=>window.takeShot());writeFileSync(out+'/'+picture+'.jpg',Buffer.from(still.jpg,'base64'));
  }
  return r;
 };
 const point=(id,t)=>page.evaluate(([id,t])=>window.passage(id,t),[id,t]);
 const rotate=async(p,tilt=-.07)=>page.evaluate(([p,t])=>window.lookAtPlan(...p,t),[p,tilt]);
 const photo=async(name)=>{const still=await page.evaluate(()=>window.takeShot());writeFileSync(out+'/'+name+'.jpg',Buffer.from(still.jpg,'base64'));return still;};
 const side=from.endsWith('50')?'inbound':'outbound',other=side==='inbound'?'outbound':'inbound';
 if(start.p[0]>0){
  const sideZ=side==='inbound'?start.p[1]+1.18:-8.43;
  await expect([start.p[0]-1,sideZ],{name:'Step clear of own train edge'});
  const nearEdge=side==='inbound'?5.94:-8.13;
  await expect([19.2,nearEdge],{name:'Go around the mapped elevator shaft'});
  await expect([-7.9,nearEdge],{name:'Walk down the unobstructed platform aisle'});
 }
 const mouth=await page.evaluate(s=>window.stairMouth(s),side),far=await page.evaluate(s=>window.stairMouth(s),other);
 await expect(mouth.approach,{name:'Approach the physical stair'});
 await expect(await point(side+'-stairs',.52),{name:'Halfway up the stair',mode:'stairs',picture:'01-stair'});
 await expect(await point(side+'-stairs',1.16),{name:'Reach the shared paid hall',cell:'paid-lobby',picture:'02-paid-hall'});
 await expect([9.15,far.at[1]],{name:'Cross within the paid lobby'});
 await expect(await point(other+'-stairs',-.15),{name:'Step onto other direction',stop:to,picture:'03-opposite'});
 assert(poses.at(-1).p[2]<-6.9);
 if(!process.argv.includes('--reverse-only')){
  await expect(await point(other+'-stairs',1.15),{name:'Return to paid lobby'});
  await expect([9.05,-5.98],{name:'Align with actual fare gate'});
  await expect([-9.21,-5.98],{name:'Leave through fare gate',cell:'unpaid-lobby'});
  assert.equal(poses.at(-1).gates,1);assert.equal(poses.at(-1).gate,'kencl-065');
  if(process.argv.includes('--hotel-proof')){
   const approach=await point('commonwealth-corridor',.03);
   await expect([-11.65,8.1],{name:'Cross the unpaid hall to Commonwealth'});
   await expect(approach,{name:'Enter the enclosed Hotel corridor'});
   for(const [k,id] of ['commonwealth-corridor','commonwealth-lower-flight','commonwealth-landing','commonwealth-upper-flight'].entries()){
    await expect(await point(id,k===3?1.145:.995),{name:id,mode:k===3?'street':undefined,picture:k===3?'04-onto-hotel-sidewalk':null});
   }
   const sidewalk=await point('commonwealth-upper-flight',1.76);
   await expect(sidewalk,{mode:'street',name:'Keep walking on the Hotel sidewalk'});
   await rotate([.4,31.1],-.075);await photo('05-hotel-entrance-and-lift');
   for(const [k,id] of ['commonwealth-upper-flight','commonwealth-landing','commonwealth-lower-flight','commonwealth-corridor'].entries()){
    await expect(await point(id,k===0?-.024:k===3?-.016:.015),{name:'Re-enter '+id});
   }
   assert.equal(poses.at(-1).gates,1);
   assert.deepEqual(errors,[]);writeFileSync(out+'/trace.json',JSON.stringify({start,poses},null,2));process.exitCode=0;
  }else{
  for(const [i,id] of ['beacon-corridor','beacon-turn','beacon-low-flight','beacon-stairs'].entries()){
   if(i===0)await expect(await point(id,.015),{name:'Enter Beacon Street corridor'});
   await expect(await point(id,i===3?1.142:.995),{name:id,mode:i===3?'street':undefined,picture:i===3?'04-out-of-beacon':null});
  }
  assert.equal(poses.at(-1).gates,1);
  if(process.argv.includes('--street-proof')){
   const step2=await point('beacon-stairs',1.46);
   await expect(step2,{mode:'street',name:'Keep walking along Beacon'});
   await rotate([26.5,-52.2],.01);const street=await photo('05-beacon-looking-ene');
   assert(street.camera[1]>2.55&&street.camera[1]<2.81,JSON.stringify(street.camera));
   assert(await page.locator('#transferTrigger').isHidden());
   await rotate([-29,-31.3],-.12);await photo('06-beacon-looking-west');
   await rotate([4,20],-.02);await photo('07-across-kenmore-square');
   if(process.argv.includes('--west-proof')){
    // Fixed legal sidewalk waypoints avoid invoking an accessibility
    // route planner inside every play-test, and let us assert local grades.
    const walk=async(ps,name)=>{for(const [i,q] of ps.entries())await expect(q,{name:name+' #'+(i+1),mode:'street'});};
    const curb=[[-.3,-46.05],[-8,-41.85],[-17,-39],[-36,-33.4],[-57,-27.03],[-76,-21.4],[-89,-19],[-105,-17.2],[-116.9,-17.61]];
    const north=[[-117.44,-12.7],[-117.55,4.1],[-117.58,5.91]];
    const south=[[-117.61,9.03],[-117.79,16],[-116.8,20]];
    await walk(curb,'Walk the Beacon sidewalk west');
    await rotate([-117.55,12.2],-.04);await photo('08-west-marked-crossing');
    await walk(north,'Cross marked lanes to the real brick refuge');
    await rotate([-113,-23.3],.24);await photo('09-commonwealth-building-from-refuge');
    await walk([[-107,6.4],north[2]],'Walk the protected refuge');
    await rotate([-154,36.25],.05);await photo('10-buckminster-from-refuge');
    await walk(south,'Use the distinct southern marked leg');
    await rotate([-148,21],-.03);await photo('11-west-connection-southwalk');
    await walk([...south.slice(0,-1).reverse(),...north.slice().reverse()],'Return north through both crossings');
    await walk(curb.toReversed().concat([step2]),'Return east through the original street');
   }
   for(const [i,id] of ['beacon-stairs','beacon-low-flight','beacon-turn','beacon-corridor'].entries()){
    const t=i===0?.018:i===3?-.012:.021;
    await expect(await point(id,t),{name:'Re-enter through '+id});
   }
   await expect([-13.65,-9.83],{name:'Return to unpaid hall',mode:'hall'});
   assert.equal(poses.at(-1).gates,1);
  }
  }
 }
 assert.deepEqual(errors,[]);writeFileSync(out+'/trace.json',JSON.stringify({start,poses},null,2));
}finally{await browser.close();}
