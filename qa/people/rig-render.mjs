import {build} from 'esbuild';
import {writeFile,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const dir='qa/people/';
const js=(await build({entryPoints:[dir+'rig-view.js'],format:'esm',bundle:true,write:false})).outputFiles[0].text;
const file=await readFile('assets/people/people.pack');
const host=createServer((req,res)=>{
 if(req.url==='/app.js'){res.setHeader('content-type','application/javascript');res.end(js);}
 else if(req.url==='/people.pack')res.end(file);
 else res.end('<!doctype html><html><style>body{margin:0}</style><canvas></canvas><script type="module" src="/app.js"></script>');
});
await new Promise(r=>host.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 const p=await browser.newPage({viewport:{width:process.argv.includes('--cabin')?680:1450,height:process.argv.includes('--cabin')?510:785}});
 p.on('pageerror',x=>console.error('page error',x));
 p.on('console',x=>{if(x.type()==='error'||x.type()==='warning')console.error(x.text().slice(0,300));});
 await p.goto('http://127.0.0.1:'+host.address().port);
 await p.waitForFunction(()=>Boolean(window.loaded));await p.evaluate(()=>window.loaded);
 if(process.argv.includes('--cabin')){
  for(const cabin of [false,true]){
   await p.evaluate(cabin=>window.capture({styles:[10],angle:'face',cabin,dim:true}),cabin);
   const encoded=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.95).split(',')[1]);
   await writeFile(dir+'saloon-'+(cabin?'warm':'before')+'.jpg',Buffer.from(encoded,'base64'));
  }
 }else{
 await writeFile(dir+"rig-trace.json",JSON.stringify(await p.evaluate(()=>window.poseTrace())));
 for(const [title,opt] of [['rig-front',{}],['rig-rear',{angle:'rear'}],['rig-seated',{pose:'sit',time:.2}],['rig-stride',{pose:'walk',angle:'quarter',time:.63}],['rig-face',{styles:[0],angle:'face'}],['rig-varied',{styles:[3,4,5],pose:'idle',angle:'quarter',time:.7}]]){
  console.log(title,await p.evaluate(x=>window.capture(x),opt));
  await p.screenshot({type:'jpeg',quality:94,path:dir+title+'.jpg'});
 }
 }
}finally{await browser.close();host.close();}
