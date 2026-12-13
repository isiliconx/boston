import {chromium} from 'playwright';
import {build} from 'esbuild';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {materialAssets} from '../../../tools/material-assets.mjs';
const dir='qa/city/realism/',out=dir+'bridge-'+(process.argv[2]||'now')+'/';mkdirSync(out,{recursive:true});
if(!process.env.REUSE_BUNDLE){
const fixture={
 name:'bridge QA in-place controls',
 setup(build){
  build.onLoad({filter:/film-client\.js$/},({path})=>{
   const base=readFileSync(path,'utf8');
   const controls=`window.retuneBridge=next=>{
     shot=next;run.d=run.frame.fromNative(next.d);run.speed=next.speed;run.clock=0;
     events=[];frameNumber=0;world.setView(next.view||'exterior');
     Object.assign(world,next.cam||{});world.render({...next,fleet:[],skipDraw:true});
   };\n window.loaded=true;`;
   if(!base.includes('window.loaded=true;'))throw Error('Film fixture ready marker missing');
   return {contents:base.replace('window.loaded=true;',controls),loader:'js'};
  });
 }
};
const script=(await build({entryPoints:['tools/film-client.js'],bundle:true,format:'iife',write:false,minify:true,define:{MATERIAL_ASSETS:JSON.stringify(materialAssets)},plugins:[fixture]})).outputFiles[0].text;
const data=(id,path)=>existsSync(path)?'<script type="text/plain" id="'+id+'">'+gzipSync(readFileSync(path),{level:1}).toString('base64')+'</script>':'';
writeFileSync(out+'view.html','<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'+data('city','data/city-world.json')+data('hdr','assets/cloud_layers_2k.hdr')+data('ground','assets/city/ground.pack')+data('people','assets/people/people.pack')+'<script>'+script.replaceAll('</script','<\\/script')+'</script>');
}
const b=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const scenes=[
 {key:'poster',id:'Red-3-0',d:8440,hour:15.3,cam:{orbitYaw:-.68,orbitPitch:.12,orbitRadius:17}},
 {key:'opposite',id:'Red-3-0',d:8440,hour:15.3,cam:{orbitYaw:.68,orbitPitch:.12,orbitRadius:17}},
 {key:'night',id:'Red-3-0',d:8440,hour:22.3,cam:{orbitYaw:-.63,orbitPitch:.141,orbitRadius:17}},
 {key:'rain',id:'Red-3-0',d:8440,hour:16.65,weather:'rain',cam:{orbitYaw:-.76,orbitPitch:.12,orbitRadius:17}},
 {key:'low',id:'Red-3-0',d:8440,hour:15.3,quality:'low',cam:{orbitYaw:-.68,orbitPitch:.12,orbitRadius:17}}
];
const errors=[],report=[];
try{
 let page,lastQuality;
 for(const scene of scenes.filter(x=>!process.env.BRIDGE_SHOTS||process.env.BRIDGE_SHOTS.split(',').includes(x.key))){
 const shot={poster:scene.key,fps:24,frames:48,warm:100,speed:14.8,quality:'high',view:'exterior',...scene};
 const reuse=page&&lastQuality===shot.quality&&!process.env.REUSE_BUNDLE;
 if(!reuse){
 if(page)await page.close();
 page=await b.newPage({viewport:{width:+process.env.W||1168,height:+process.env.H||626},deviceScaleFactor:1,offline:true});
 page.on('pageerror',err=>{errors.push(err.message);console.log(err.stack)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text());}});
 await page.goto(pathToFileURL(out+'view.html').href);
 await page.waitForFunction(()=>window.loaded,null,{timeout:120000});
 }
 await page.evaluate(({spec,reuse})=>reuse?window.retuneBridge(spec):window.start(spec),{spec:shot,reuse:!!reuse});
 await page.evaluate(()=>window.preparePoster());
 lastQuality=shot.quality;
  for(const f of process.env.MOVE&&shot.key==='poster'?[0,1,2,3,4,8,12,16,20,24,38]:[0]){
   const started=performance.now();
   const {src,state,report:stats}=await page.evaluate(n=>window.drawFilm(n),f);
   if(src.length<24000)throw Error('View unexpectedly uniform: '+shot.key+' at '+f);
   writeFileSync(out+shot.key+'-'+f+'.jpg',Buffer.from(src,'base64'));report.push({key:shot.key,f,state,stats,ms:performance.now()-started});
   console.log(shot.key,f,state.d,stats.calls,stats.triangles,errors.length);
  }
 }
}finally{await b.close();writeFileSync(out+'report.json',JSON.stringify({report,errors},null,2));}
if(errors.length)throw Error(errors.join('\n'));
