// Main-eye draw work. Does not confuse synchronous submit time with fps.
// A secondary reflection/shadow may add work beyond these counters.
import {chromium} from 'playwright';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const id=process.env.PATH_ID||'Red-3-0',station=process.env.STOP||'Kendall/MIT',
  quality=process.env.QUALITY||'high',fleet=process.env.FLEET||undefined;
const viewport={width:+process.env.W||864,height:+process.env.H||492};
const dir='qa/budget/'+id+'-'+(fleet||'default')+'-'+quality+'-'+viewport.width+(process.env.SUFFIX||'')+'/',errors=[];
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--enable-precise-memory-info','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport,deviceScaleFactor:1,offline:true});
 page.setDefaultTimeout(220000);
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::')){errors.push(m.text().slice(0,450));console.log('ERROR',errors.at(-1))}});
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message,e.stack?.slice(0,330))});
 await page.goto(process.env.APP_URL||pathToFileURL('qa/app/Headway-Boston.html').href);
 await page.waitForFunction(()=>window.__railTest?.atlas?.data);
 await page.evaluate(async({id,station,quality,fleet})=>{
  const {game:g,paths,settings,traffic}=window.__railTest;
  const path=paths.get(id),stop=path?.stops?.find(s=>s.name===station);
  if(!stop)throw Error('No station: '+station+' on '+id);
  g.tick=()=>{};settings.quality=quality;settings.hints=false;settings.captions=false;settings.sound=false;
  settings.weather='clear';settings.sun='manual';settings.hour=15;
  traffic.jump(16*3600+28*60);
  await g.start({id:'qa-'+id,label:'QA',manual:true,fleet,route:path.route,pathId:path.id,d:stop.d,stationId:stop.parentId,stopId:stop.id,status:'STOPPED_AT',speed:0},'ride');
  if(!g.active)throw Error(document.getElementById('modal')?.textContent||'No game');
  const w=g.world,r=g.run,cam=w.camera;
  w.resolution=1;w.resize();g.action('hud');g.journey.advance(2);
  window.budget=({side=0,view='passenger',door=1,camConfig={},position=null,trainIndex=0,cull='default'})=>{
   g.view(view);w.reduced=true;
   for(const id of ['toast','unhide'])document.getElementById(id).hidden=true;
   if(side){w.side=.29*side;w.pan=-side*1.52;w.tilt=.008;w.zoom=.92}
   Object.assign(w,camConfig);w.carIndex=trainIndex;
   if(position!=null){
    r.d=position;r.next=r.path.stops.findIndex(s=>s.d>=position);
    if(r.next<0)r.next=r.path.stops.length-1;w._rendered=false;
   }
   r.commandOpen=!!door;r.door=door;r.speed=0;
   for(let i=0;i<100;i++){
    w.render({...g.params(),skipDraw:true});if(!w.city.stats().remaining)break;
   }
   const top=new Map(),data={},geometryMap=new Set(),tex=new Set(),back=[];
   const label=(o,name)=>o?.traverse(t=>{top.set(t,name)});
   w.scene.children.forEach(x=>label(x,(x.name||x.type||'misc').split(' / ')[0]));
   w.train.cars.forEach((c,i)=>label(c.group,'car'+i));
   for(const ch of w.rail.active)label(ch.entity.group,ch.kind);
   for(const pp of w.commuters.people||[])label(pp.root,'riders');
   for(const op of w.opposing.active.values())op.train.cars.forEach(c=>label(c.group,'opposing'));
   w.scene.traverse(o=>{
    if(!o.isMesh)return;
    const prev=o.onBeforeRender;
    o.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
     prev.call(this,renderer,scene,camera,geometry,material,group);
     if(camera!==cam)return;
     const k=top.get(o)||'unknown';
     const item=data[k]??={calls:0,triangles:0,geometryMB:0,textures:0,textureMB:0};
     const n=Math.min(group?.count??1e10,geometry.drawRange.count,geometry.index?.count??geometry.attributes.position?.count??0);
     item.calls++;item.triangles+=Math.floor(n/3)*(o.isInstancedMesh?o.count:1);
     if(!geometryMap.has(geometry)){
      geometryMap.add(geometry);
      for(const buf of [geometry.index,...Object.values(geometry.attributes)])item.geometryMB+=(buf?.array?.byteLength||0)/1048576;
     }
     for(const m of Object.values(material)){
      if(!m?.isTexture||tex.has(m))continue;tex.add(m);item.textures++;
      item.textureMB+=(m.image?.width||0)*(m.image?.height||0)*4*(m.generateMipmaps?4/3:1)/1048576;
     }
    };
    back.push(()=>o.onBeforeRender=prev);
   });
   const old=w.commuters.update;
   if(cull!=='default')w.commuters.update=function(opts){
    w.train.cars.forEach((c,i)=>c.group.visible=Math.abs(i-trainIndex)<=Number(cull));
    return old.call(this,opts);
   };
   w.render(g.params());w.commuters.update=old;back.forEach(f=>f());
   for(const o of Object.values(data)){
    o.textureMB=+o.textureMB.toFixed(2);o.geometryMB=+o.geometryMB.toFixed(2);
   }
   const s=w.stats();
   return {error:w.renderer.getContext().getError(),calls:s.calls,triangles:s.triangles,
     textures:s.textures,heap:Math.round(performance.memory.usedJSHeapSize/1048576),
     detail:Object.fromEntries(Object.entries(data).sort((a,b)=>b[1].triangles-a[1].triangles))};
  };
 },{id,station,quality,fleet});
 const report={};
 const shot=async(name,options={})=>{
  const r=await page.evaluate(opt=>window.budget(opt),options);report[name]=r;
  console.log(name,r.calls,r.triangles,r.textures,r.heap,JSON.stringify(Object.entries(r.detail).slice(0,8)));
  assert.equal(r.error,0);
  await page.screenshot({path:dir+name+'.png'});return r;
 };
 await shot('01-aisle');
 await shot('02-side',{side:1,door:0});
 await shot('03-cab',{view:'cab'});
 await shot('04-middle',{trainIndex:2,camConfig:{pan:3.13}});
 if(!process.env.QUICK){
  await shot('05-middle-cull',{trainIndex:2,camConfig:{pan:3.13},cull:'1'});
  await shot('06-middle-solo',{trainIndex:2,camConfig:{pan:3.13},cull:'0'});
  await shot('07-exterior',{view:'exterior'});
  if(id.startsWith('Red-'))await shot('08-bridge',{position:8440,view:'exterior',door:0,camConfig:{orbitPitch:.115,orbitRadius:16.8,orbitYaw:.81}});
 }
 assert.ok(!errors.length);
 writeFileSync(dir+'receipt.json',JSON.stringify(report,null,2));console.log('PASS');
}finally{await browser.close()}
