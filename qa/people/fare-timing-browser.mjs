import {build} from 'esbuild';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const out=process.argv[2]??'qa/people/fare-timing-output';
await mkdir(out,{recursive:true});
const js=(await build({entryPoints:['qa/people/station-view.js'],format:'esm',bundle:true,write:false})).outputFiles[0].text;
const data={};
for(const n of ['network','city-terrain','transit-rail','transit-schedule'])data['/data/'+n+'.json']=await readFile('data/'+n+'.json');
const people=await readFile('assets/people/people.pack');
const host=createServer((req,res)=>{
 if(req.url==='/app.js'){res.setHeader('content-type','application/javascript');return res.end(js);}
 if(req.url==='/people.pack')return res.end(people);
 if(data[req.url]){res.setHeader('content-type','application/json');return res.end(data[req.url]);}
 res.end('<!doctype html><canvas></canvas><script type="module" src="/app.js"></script>');
});
await new Promise(r=>host.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 const p=await browser.newPage({viewport:{width:768,height:490}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await p.goto('http://127.0.0.1:'+host.address().port);
 await p.waitForFunction(()=>Boolean(window.loaded),undefined,{timeout:65000});await p.evaluate(()=>window.loaded);
 await p.evaluate(async()=>{window.stationTimetable=await (await fetch('/data/transit-schedule.json')).json();});
 const cases={};
 for(const [key,minutes]of [['earlier','15'],['later','45']]){
  const setup=await p.evaluate(async minute=>window.stationSetup({publishedDwell:true,path:'Orange-3-1',name:'State',qu:'medium',lead:true,atD:-5.78,
    crowdTime:Date.parse('2026-12-15T22:'+minute+':00Z')/1000}),minutes);
  for(const to of [1.1,3.2,5.9,10.2,15.5,22.5,28.4]){
   const r=await p.evaluate(to=>window.stationAdvance({to,render:to===5.9}),to);
   if(to===5.9){
    const img=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.89));
    await writeFile(out+'/'+key+'.jpg',Buffer.from(img.split(',')[1],'base64'));
   }
   if(to===28.4)cases[key]={publishedDwell:setup.publishedDwell,flow:r.flow,boarded:r.boarded,alighted:r.alighted,source:r.crowding.source,
    arrival:r.crowding.board,expectedLeaves:r.crowding.alight,leaf:r.door,started:r.started,commandOpen:r.commandOpen,speed:r.speed,
    vehicleLoad:r.crowding.fraction,people:r.people,walking:r.moving,gateCount:r.gates.length,timing:r.crowding.boardingTiming};
  }
 }
 const {earlier,later}=cases;
 assert.deepEqual(errors,[]);
 assert.equal(earlier.source,'history');assert.equal(later.source,'history');
 assert.equal(earlier.expectedLeaves,later.expectedLeaves);assert.equal(earlier.vehicleLoad,later.vehicleLoad);
 assert(earlier.arrival>later.arrival*2);assert(earlier.flow.board>later.flow.board);
 assert(earlier.publishedDwell>14&&later.publishedDwell>14);
 assert(!earlier.commandOpen&&!later.commandOpen);
 assert(earlier.boarded>0&&later.boarded>0);
 await writeFile(out+'/summary.json',JSON.stringify(cases,null,2));console.log(cases);
}finally{await browser.close();host.close();}
