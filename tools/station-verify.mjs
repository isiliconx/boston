import {existsSync as hasBrowser} from 'node:fs';
import {build} from 'esbuild';
import {materialAssets} from './material-assets.mjs';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const cwd=process.cwd(), output=process.env.STATION_QA_DIR??'qa/station/images';
const control=process.env.STATION_QA_CONTROL;
if(control&&!hasBrowser(resolve(control,'station.js')))throw new Error('STATION_QA_CONTROL must contain a station.js fixture');
const served='qa/station/station.bundle.js';
const target=resolve(output,'station.bundle.js');
const art=control?{
  name:'Station QA matched state',
  setup(build){
    build.onResolve({filter:/station(?:-[a-z-]+)?\.js$/},args=>{
      const from=resolve(control,args.path.split('/').at(-1));
      if(hasBrowser(from))return {path:from};
    });
    build.onResolve({filter:/^\.\/[^/]+\.js$/},args=>{
      if(args.resolveDir===resolve(control))return {path:resolve('src',args.path)};
    });
  }
}:null;
await build({entryPoints:['qa/station/main.js'],bundle:true,format:'esm',outfile:target,
  logLevel:'warning',plugins:art?[art]:[],define:{MATERIAL_ASSETS:JSON.stringify(materialAssets)}});
let faults=[];
const server=createServer(async(req,res)=>{
 const address=req.url.split('?')[0].replace(/^\//,'');
 try{
  if(!['qa/station/index.html','qa/station/station.bundle.js','data/network.json'].includes(address))throw new Error('Unknown fixture');
  const raw=await readFile(address===served?target:resolve(cwd,address));
  const ct=address.endsWith('.js')?'text/javascript':address.endsWith('.html')?'text/html':'application/json';
  res.writeHead(200,{'Content-Type':ct,'Cache-Control':'no-store'});res.end(raw);
 }catch{res.writeHead(404).end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const root='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:process.argv.includes('--mobile')?{width:412,height:860}:{width:1280,height:740}});
page.on('console',m=>{if(m.type()==='warning'||m.type()==='error') console.log('browser',m.type(),m.text())});
page.on('pageerror',e=>{faults.push(String(e)); console.log('PAGEERROR',String(e))});
try{
 await page.goto(root+'/qa/station/index.html');
 await page.waitForFunction(()=>window.qa,{}, {timeout:50000});
 if(process.argv.includes('--coverage')){
   const cdp=await page.context().newCDPSession(page);
   const result={tested:0,failures:[],classes:{},largest:{name:'',drawables:0}};
   let seen=[], total=1;
   for(let start=0;start<total;start+=4){
     const check=await page.evaluate(([start,seen])=>window.validateStationCoverage(start,4,seen),[start,seen]);
     seen=check.seen;total=check.total;
     result.tested+=check.tested;
     result.failures.push(...check.failures);
     if(check.largest.drawables>result.largest.drawables)result.largest=check.largest;
     for(const [key,n] of Object.entries(check.classes))result.classes[key]=(result.classes[key]??0)+n;
     await cdp.send('HeapProfiler.collectGarbage');
     console.log('Checked',Math.min(start+4,total),'/',total,'patterns');
   }
   console.log('Coverage',JSON.stringify(result,null,2));
   if(result.failures.length)process.exitCode=1;
 }
 const walk=process.argv.includes('--walk'), integrated=process.argv.includes('--integrated');
 let tests=[
   ['Red','Kendall/MIT','window'],['Red','Kendall/MIT','approach'],['Red','Harvard','hero'],
   ['Blue','Aquarium','hero'],['Orange','State','platform'],['Green-B','Park Street','hero'],
   ['Green-B','Copley','window'],['Green-E','Government Center','hero'],['Orange','North Station','hero'],
   ['Red','South Station','hero'],['Green-E','Lechmere','hero'],['Green-E','Lechmere','platform'],
   ['Green-D','Union Square','hero'],['Green-E','Medford/Tufts','hero'],
   ['Red','Charles/MGH','hero'],['Red','Charles/MGH','window',1],['Green-B','Boston College','hero'],
   ['Mattapan','Ashmont','hero'],['Mattapan','Mattapan','window'],
   ['Mattapan','Valley Road','platform'],['Red','Kendall/MIT','tunnel'],
 ];
 if(process.argv.includes('--quick'))tests=tests.slice(0,5);
 if(integrated)tests=tests.filter((_,i)=>[2,3,5,10,14,16,17].includes(i));
 if(walk)tests=[
   ['Red','Kendall/MIT','wall',0,0],['Red','Kendall/MIT','walk',0,1],['Red','Harvard','walk',0,1],
   ['Blue','Aquarium','walk',0,1],['Green-B','Park Street','walk',0,0],
   ['Green-B','Copley','walk',0,0],['Red','South Station','walk',0,0],['Orange','North Station','walk',0,1],
   ['Red','Charles/MGH','walk',0,0],['Green-E','Lechmere','walk',0,0],['Mattapan','Ashmont','walk',0,0],
 ];
 const named=process.argv.find(value=>value.startsWith('--name='))?.slice(7);
 if(process.argv.includes('--coverage'))tests=[];
 const plate=process.argv.includes('--plate');
 if(plate)tests=[
   ['Red','Kendall/MIT','wall',0,0],['Red','Kendall/MIT','walk',0,0],
   ['Red','Kendall/MIT','hero',0,1],['Red','Harvard','walk',0,1],
   ['Red','Harvard','walk',0,0],['Red','Harvard','hero',0,1],
   ['Blue','Aquarium','walk',0,1],['Blue','Aquarium','hero',0,1],
   ['Green-B','Park Street','walk',0,0],
 ];
 if(process.argv.includes('--plate-skim'))tests=tests.filter((_,i)=>[0,2,3,4,6,8].includes(i));
 if(plate&&process.argv.includes('--landmarks'))tests=[
   ['Blue','Aquarium','collar',0,1],['Blue','Aquarium','stairs',0,1]
 ];
 if(process.argv.includes('--detail-pass'))tests=[['Green-E','Ball Square','platform',0,0],['Green-E','Ball Square','platform',0,1],['Mattapan','Mattapan','platform',0,1]];
 if(process.argv.includes('--network-pass'))tests=[['Red','Central','platform',0,0],['Red','Shawmut','platform',0,0],['Orange','Wellington','platform',0,0],['Blue','Government Center','platform',0,0],['Green-B','Boston University Central','platform',0,0],['Green-C','Coolidge Corner','platform',0,1],['Green-D','Waban','platform',0,1],['Green-D','Union Square','platform',0,0],['Green-E','Northeastern University','platform',0,1],['Green-E','Ball Square','platform',0,0],['Mattapan','Mattapan','platform',0,1]];
 if(named)tests=tests.filter(([,name])=>name===named);
 if(process.argv.includes('--tunnel')){
   tests=[];
   const bores=[
    ['Red','Kendall/MIT','Central',0,.25],['Red','Kendall/MIT','Central',0,.92],
    ['Red','Alewife','Davis',0,.45],['Blue','Aquarium','Maverick',0,.49],
    ['Orange','State','Downtown Crossing',0,.41],['Green-B','Boylston','Arlington',0,.30]
   ];
   await mkdir('qa/station/tunnel',{recursive:true});
   for(const [route,from,to,dir,progress] of bores){
     const job={route,from,to,dir,progress};
     const q=await page.evaluate(job=>window.showTunnel(job),job);
     console.log(q);
     await page.screenshot({path:'qa/station/tunnel/'+[route,from,to,progress].join('-').replace(/[^a-z0-9.-]/gi,'-')+'.jpg',type:'jpeg',quality:91});
   }
 }
 if(process.argv.includes('--gallery'))tests=tests.filter((_,i)=>[2,3,5,6,7,9,10,14,16,17,20].includes(i));
 await mkdir(output,{recursive:true});
 for(const [route,name,view,night=0,dir=0] of tests){
  const q=await page.evaluate(k=>window.show(k),{route,name,view,night,dir,quality:process.env.STATION_QA_QUALITY??'high',integrated:plate?['hero','collar','stairs'].includes(view):integrated,cleanPlate:plate});
  console.log(q);
  await page.screenshot({path:output+'/'+[name,route,view,night,dir,...(integrated?['integrated']:[])].map(s=>String(s).replace(/[^a-z0-9]/gi,'-')).join('_')+'.jpg',type:'jpeg',quality:87});
 }
 if(faults.length)process.exitCode=1;
}finally{await browser.close();server.close();}
