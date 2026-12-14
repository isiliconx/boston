import {build} from 'esbuild';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const dir='qa/people/';
const js=(await build({entryPoints:[dir+'rig-view.js'],format:'esm',bundle:true,write:false})).outputFiles[0].text;
const bin=await readFile('assets/people/people.pack');
const host=createServer((req,res)=>{
 if(req.url==='/app.js'){res.setHeader('content-type','application/javascript');res.end(js);}
 else if(req.url==='/people.pack')res.end(bin);
 else res.end('<!doctype html><html><style>body{margin:0}</style><canvas></canvas><script type="module" src="/app.js"></script>');
});
await new Promise(r=>host.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 const p=await browser.newPage({viewport:{width:675,height:500}});
 p.on('pageerror',x=>console.error('page error',x));
 p.on('console',x=>{if(x.type()==='error')console.error(x.text().slice(0,300));});
 await p.goto('http://127.0.0.1:'+host.address().port);
 await p.waitForFunction(()=>Boolean(window.loaded));await p.evaluate(()=>window.loaded);
 const results=[],traces={};
 for(const [style,pace] of [[3,.97],[4,1.11],[5,1.22],[10,1.35]]){
  assert.ok(await p.evaluate(o=>window.startWalk(o),{style,pace}));
  traces[style]=[];
  let last=null,samples=0,hMin=Infinity,hMax=0,planted=0,rightSteps=0,leftSteps=0;
  for(let i=0;i<80;i++){
   const render=i%9===0&&!process.argv.includes('--trace');
   const q=await p.evaluate(({time,render})=>window.walkFrame(time,render),{time:i/24,render});
   traces[style].push(q);
   if(render)await p.screenshot({type:'jpeg',quality:88,path:dir+'walk-'+style+'-'+String(i).padStart(2,'0')+'.jpg'});
   if(q.time>=.73){
    const dx=j=>Math.hypot(...q.bones[j].map((v,i)=>v-last.bones[j][i]));
    planted+=Number(dx(1)<.003||dx(2)<.003);
    rightSteps+=Number(q.bones[2][1]>.11);leftSteps+=Number(q.bones[1][1]>.11);
    hMin=Math.min(q.bones[0][1],hMin);hMax=Math.max(q.bones[0][1],hMax);
    samples++;
   }
   last=q;
  }
  assert.ok(planted/samples>.96&&hMax-hMin<.088&&leftSteps>9&&rightSteps>9,`walk style ${style} slipped or failed to lift both feet: ${JSON.stringify({planted,samples,leftSteps,rightSteps,hMin,hMax})}`);
  results.push({style,pace,planted,samples,hMin,hMax,leftSteps,rightSteps});console.log(results.at(-1));
 }
 const focus=await p.evaluate(()=>window.focusFade());
 assert.ok(focus.every(f=>!f.depthChanges),'the near-camera effect may not change depth writes');
 assert.ok([0,1,5].every(i=>focus[i].visible&&!focus[i].masked),'normal distances preserve the authored material');
 assert.ok([2,3].every(i=>focus[i].visible&&focus[i].masked>0&&focus[i].masked===focus[i].coated),'partial coverage at the body boundary');
 assert.equal(focus[4].visible,false,'avoid eye/camera intersections');
 console.log('PASS personal-space coverage',focus);
 await writeFile(dir+'walk-summary.json',JSON.stringify(results,null,2));
 await writeFile(dir+'walk-trace.json',JSON.stringify(traces));
}finally{await browser.close();host.close();}
