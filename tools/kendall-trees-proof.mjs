import {chromium} from 'playwright';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {mkdirSync,writeFileSync,createReadStream} from 'node:fs';
const abs=new URL('../',import.meta.url).pathname;
const entry=`
import * as T from 'three';
import {createMetricFrame,sectionAt} from './src/geometry.js';
import {platformNavigation} from './src/station-navigation.js';
import {makeKendallPlan,siteWorld} from './src/kendall-layout.js';
import {makeKendallGeometry} from './src/kendall-geometry.js';
import {prepareLayers} from './src/materials.js';
import {createTrees} from './src/city-trees.js';
import {kendallTreeSlots} from './src/kendall-public-realm.js';
const json=n=>fetch('/data/'+n+'.json').then(r=>r.json());
const [net,terrain,alignment,world]=await Promise.all([json('network'),json('city-terrain'),json('transit-rail'),json('city-world'),prepareLayers()]);
function platform(dir){
 const frame=createMetricFrame(net.paths.find(p=>p.id==='Red-3-'+dir),terrain,alignment);
 const stop=frame.path.stops.find(s=>s.parentId==='place-knncl');
 return {frame,stop,nav:platformNavigation({route:'Red',frame,stop,type:sectionAt(frame.path,stop.d).type})};
}
const plan=makeKendallPlan({...platform(0),...world,target:platform(1),terrain});
const low=new URLSearchParams(location.search).has('low');
const geo=makeKendallGeometry(plan,low?'low':'medium',null);
const urban=geo.root.children.find(x=>x.name.startsWith('Cambridge tree'));
const old=new T.Group(),legacy=createTrees();
geo.root.add(old);
const near=([x,z])=>Math.abs(z)<13||(x>6&&x<24&&z>-26&&z<-13);
const rows=kendallTreeSlots(plan).map(({id,x,z,y,height,radius})=>[x,z,height,+id,y,radius]);
if(low)legacy.add(old,rows,'mid');
else{legacy.add(old,rows.filter(near),'near',true);legacy.add(old,rows.filter(r=>!near(r)),'mid',true)}
const scene=new T.Scene();scene.add(geo.root);scene.background=new T.Color(0xb2c6db);scene.fog=new T.FogExp2(0xb2c6db,.009);
const amb=new T.HemisphereLight(0xe0eaff,0x78716b,1.76);scene.add(amb);
const sun=new T.DirectionalLight(0xffe5c7,2.25);sun.position.set(-9,10,5);scene.add(sun);
const camera=new T.PerspectiveCamera(53,1.6,.09,200),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.98;r.setSize(1136,710);document.body.append(r.domElement);
const view={plaza:[3,-13,21,-22],elm:[-36,-9.2,-20,-8.8],walk:[19,-14.97,19,-24]};
window.draw=({which,day,point})=>{
 const [x,z,a,b]=view[point];
 const at=siteWorld(x,z),to=siteWorld(a,b);
 camera.position.set(at.x,plan.worldY(x,z)+1.65,at.z);
 camera.lookAt(to.x,plan.worldY(a,b)+3.8,to.z);
 urban.visible=which==='new';old.visible=which==='old';legacy.update(day);
 geo.street.update({active:true,calendar:{ordinal:day},solar:{x:-.4,y:1,z:.37},night:0,weather:'clear',time:0});
 r.render(scene,camera);
 const gl=r.getContext();gl.finish();
 const base={...r.info.render};const samples=[];
 for(let i=0;i<3;i++){const start=performance.now();r.render(scene,camera);gl.finish();samples.push(performance.now()-start);}
 urban.visible=false;old.visible=false;r.render(scene,camera);
 const none={...r.info.render};
 urban.visible=which==='new';old.visible=which==='old';r.render(scene,camera);
 return {coords:rows.length,calls:base.calls-none.calls,triangles:base.triangles-none.triangles,pixels:r.domElement.toDataURL('image/jpeg',.94).split(',')[1],ms:samples.sort((a,b)=>a-b)[1]};
}
`;
const names=['bark','bark_normal','broadleaf','sod','sod_normal'].map(s=>['forest_'+s,'/assets/materials/forest_'+s+'.webp']);
const b=await build({stdin:{contents:entry,resolveDir:abs,sourcefile:'tree-fixture.js'},bundle:true,preserveSymlinks:true,write:false,format:'esm',target:'chrome125',define:{MATERIAL_ASSETS:JSON.stringify(Object.fromEntries(names))}});
const server=createServer((q,s)=>{
 if(q.url.startsWith('/?')||q.url==='/'){s.setHeader('content-type','text/html');return s.end('<body style="margin:0"><script type="module" src="/fixture.js"></script>')}
 if(q.url==='/fixture.js'){s.setHeader('content-type','application/javascript');return s.end(b.outputFiles[0].contents)}
 const r=createReadStream(abs+q.url.slice(1));r.on('error',()=>{s.statusCode=404;s.end()});r.pipe(s);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:process.env.CHROME??'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
 const results=[];
 mkdirSync(abs+'qa/trees',{recursive:true});
 for(const quality of ['medium','low']){
  const page=await browser.newPage({viewport:{width:1136,height:710}}),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('THREE')){errors.push(m.text());console.log(m.text())}});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?'+(quality==='low'?'low':'medium'));
  await page.waitForFunction(()=>!!window.draw,null,{timeout:45_000});
  for(const [month,day] of [['dec',349],['jul',198]])for(const which of ['old','new'])for(const point of quality==='medium'?['plaza','elm','walk']:['plaza']){
   const {pixels,...data}=await page.evaluate(o=>draw(o),{which,day,point});
   const id=[quality,point,month,which].join('-');results.push({id,...data});console.log(id,data);
   writeFileSync(abs+'qa/trees/'+id+'.jpg',Buffer.from(pixels,'base64'));
  }
  if(errors.length)throw Error(errors.join('\n'));
  await page.close();
 }
 writeFileSync(abs+'qa/trees/metrics.json',JSON.stringify(results,null,2));
}finally{await browser.close();server.close()}
