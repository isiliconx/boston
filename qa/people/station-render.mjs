import {build} from 'esbuild';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const dir='qa/people/';
const js=(await build({entryPoints:[dir+'station-view.js'],format:'esm',bundle:true,write:false})).outputFiles[0].text;
const bin=await readFile('assets/people/people.pack');
const host=createServer(async(req,res)=>{
 if(req.url==='/app.js'){res.setHeader('content-type','application/javascript');res.end(js);}
 else if(req.url==='/people.pack')res.end(bin);
 else if(req.url.startsWith('/data/')) res.end(await readFile(req.url.slice(1)));
 else res.end('<!doctype html><html><style>body{margin:0}</style><canvas></canvas><script type="module" src="/app.js"></script>');
});
await new Promise(r=>host.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--js-flags=--max-old-space-size=1024','--single-process']});
const variants={
 forest:{path:'Orange-3-0',name:'Forest Hills',lead:true,atD:-8.5},
 orient:{path:'Blue-6-0',name:'Orient Heights',lead:true,atD:-12.5},
 kendall:{path:'Red-3-0',name:'Kendall/MIT',lead:true,atD:-9.0,qu:'low'},
 charles:{path:'Red-1-0',name:'Charles/MGH',lead:true,atD:-11.0},
 pcc:{path:'Mattapan-_-0',name:'Milton',atD:1.65,variant:{fleet:'pcc'},qu:'medium'},
 t7:{path:'Green-C-832-1',name:'Coolidge Corner',lead:true,atD:1.3,variant:{fleet:'type7'},qu:'high',view:'exterior',other:true},
 glx:{path:'Green-E-886-0',name:'Medford/Tufts',lead:true,atD:-9.0,variant:{fleet:'type9'}},
};
try{
 const p=await browser.newPage({viewport:{width:process.argv.includes('--fast')?670:880,height:process.argv.includes('--fast')?400:524}});
 p.on('pageerror',x=>console.error('page error',x));
 p.on('console',x=>{if(x.type()==='error'||x.type()==='warning')console.error(x.text().slice(0,220));});
 await p.goto('http://127.0.0.1:'+host.address().port);
 await p.waitForFunction(()=>Boolean(window.loaded));await p.evaluate(()=>window.loaded);
 const output={};
 for(const [title,opt] of Object.entries(variants)){
  if(process.argv[2]&&title!==process.argv[2])continue;
  try{
   console.log(title,await p.evaluate(o=>window.stationSetup(o),opt));
   const out=[];
   for(const [i,to] of (process.argv.includes('--frames')?Array.from({length:39},(_,i)=>i*.145+.035):process.argv.includes('--fast')?[.15,2.55,3.46,4.98]:[.35,1.76,2.17,2.54,2.86,3.14,3.49,3.80,4.74,12.1]).entries()){
    const state=await p.evaluate(o=>window.stationAdvance(o),{to});
    console.log(title,to,'exchange',state.transfer,'boarded',state.boarded,'left',state.alighted,'moving',state.moving,'count',state.people);
    out.push(state);
    const encoded=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.91).split(',')[1]);
    await writeFile(dir+title+'-'+String(i).padStart(2,'0')+'.jpg',Buffer.from(encoded,'base64'));
   }
   if(!process.argv.includes('--fast')){
    await p.evaluate(o=>window.stationSetup(o),{...opt,view:'passenger'});
    await p.evaluate(()=>window.stationAdvance({to:3.7}));
    const encoded=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.91).split(',')[1]);
    await writeFile(dir+title+'-inside.jpg',Buffer.from(encoded,'base64'));
   }
   output[title]=out;
   console.log(title,'final stats',out.at(-1));
  }catch(e){console.log(String(e));}
 }
 await writeFile(dir+'station-summary.json',JSON.stringify(output));
}finally{await browser.close();host.close();}
