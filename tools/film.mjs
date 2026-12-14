// Run after npm run build. Set CHROME to your Chromium executable if needed.
import {materialAssets} from './material-assets.mjs';
import {tours} from '../src/tours.js';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const stage=process.env.FILM_STAGE||'';
if(stage&&!/^[a-z0-9-]+$/i.test(stage))throw Error('Expected one staging directory name');
const dir='qa/film/'+(stage?stage+'/':'');mkdirSync(dir,{recursive:true});
const bundle=(await build({entryPoints:['tools/film-client.js'],format:'iife',bundle:true,write:false,minify:true,define:{MATERIAL_ASSETS:JSON.stringify(materialAssets)}})).outputFiles[0].text;
const root=process.env.FILM_BUILD||(existsSync('dist/assets/sky.bin')?'dist/':'qa/app/');
const asset=(id,file)=>'<script type="text/plain" id="'+id+'">'+readFileSync(root+'assets/'+file+'.bin').toString('base64')+'</script>';
writeFileSync(dir+'frame.html','<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'+asset('city','city-world')+asset('hdr','sky')+['ground','people'].map(n=>existsSync(root+'assets/'+n+'.bin')?asset(n,n):'').join('')+'<script>'+bundle.replaceAll('</script','<\\/script')+'</script>');
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const posters=process.argv.includes('--posters'),apply=process.argv.includes('--write');
const stills=[...tours,{id:'Orange-3-0',at:'Assembly',view:'exterior',poster:'Orange',hour:13.9,weather:'clear',
  cam:{orbitYaw:-.77,orbitPitch:.095,orbitRadius:15.7}}];
const shots=posters?stills.map(t=>({...t,name:t.at,key:t.poster,warm:105,frames:1,quality:'high'})):[
 {key:'longfellow',id:'Red-3-0',view:'exterior',d:8440,speed:14.8,hour:15.3,warm:113,cam:{orbitYaw:-.81,orbitPitch:.146,orbitRadius:18.8},end:{orbitYaw:-.585,orbitPitch:.096,orbitRadius:16.5},frames:96},
 {key:'rain',id:'Red-3-0',view:'cab',d:8210,speed:16.6,hour:13.95,weather:'rain',warm:110,cam:{pan:-.1,tilt:.022,zoom:.91},end:{pan:.08,tilt:.008,zoom:.99},frames:60},
 {key:'north',id:'Orange-3-0',view:'exterior',name:'North Station',hour:17.65,cam:{orbitYaw:1.11,orbitPitch:.19,orbitRadius:3.23,orbitAlong:-.33,orbitTargetY:2.08},end:{orbitYaw:1.51,orbitPitch:.135,orbitRadius:2.91,orbitAlong:-.54,orbitTargetY:2.11},frames:120},
 {key:'boylston',id:'Green-C-832-0',view:'passenger',d:875,speed:6.4,hour:14,fleet:'type7',cam:{pan:.075,tilt:.03,zoom:.88},end:{pan:.76,tilt:.01,zoom:1},frames:96},
 {key:'aquarium',id:'Blue-6-0',view:'exterior',d:8603,speed:4.7,hour:14,cam:{orbitYaw:.171,orbitPitch:.14,orbitRadius:14.5},end:{orbitYaw:.185,orbitPitch:.145,orbitRadius:12.9},frames:90,endAt:71}
];
const fps=24,selected=(process.env.SCENES||'').split(',').filter(Boolean);
const probe=process.argv.includes('--probe'),bench=process.argv.includes('--bench'),resume=process.argv.includes('--resume');
try{
 const page=await browser.newPage({viewport:{width:+process.env.W||(posters?1168:960),height:+process.env.H||(posters?626:540)},deviceScaleFactor:1,offline:true});
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.log('ERROR',err.message)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,700))}});
 await page.goto(pathToFileURL(resolve(dir+'frame.html')).href);
 await page.waitForFunction(()=>window.loaded,null,{timeout:180000});
 let ptr=0;const frames=[];
 for(const shot of shots){
  const first=ptr;ptr+=shot.frames;
  const capture=selected.length===0||selected.includes(shot.key);
  const child=dir+(process.env.CAPTURE_PREFIX||'')+(probe?'probe-':bench?'bench-':'')+shot.key+'/';mkdirSync(child,{recursive:true});
  if(!capture)continue;
  if(posters&&first>0){
   await page.evaluate(()=>window.releaseFilm?.());
   await page.reload();
   await page.waitForFunction(()=>window.loaded,null,{timeout:180000});
  }
  const begin=Date.now(),trace=[];
  console.log('Start',shot.key);
  await page.evaluate(s=>window.start(s),{...shot,fps});
  if(posters){
   const f=shot.at?34:0;
   const ready=await page.evaluate(frame=>window.preparePoster(frame),f);
   const {src,poster,report,state}=await page.evaluate(frame=>window.drawFilm(frame),f);
   if(!src||!poster||errors.length)throw Error('Missing or invalid poster for '+shot.key);
   const file=Buffer.from(poster,'base64');
   if(file.subarray(8,12).toString()!=='WEBP')throw Error('No WebP encoder');
   writeFileSync(child+'scene.jpg',Buffer.from(src,'base64'));
   writeFileSync(child+'poster.webp',file);
   writeFileSync(child+'poster.json',JSON.stringify({state,report,ready},null,2));
   if(apply)writeFileSync('assets/previews/'+shot.key+'.webp',file);
   console.log(shot.key,Math.round((Date.now()-begin)/1000)+'s',report.triangles,file.length+' bytes',ready.surveyLoaded);
   continue;
  }
  await page.evaluate(()=>window.preparePoster(0));
  for(let i=0;i<shot.frames;i++){
   if(probe&&i!==0&&i!==Math.floor(shot.frames/2)&&i!==shot.frames-1)continue;
   const prior=child+String(first+i).padStart(4,'0');
   if(resume&&existsSync(prior+'.jpg')&&existsSync(prior+'.json')){
    const item=JSON.parse(readFileSync(prior+'.json','utf8'));trace.push(item);frames.push(item);continue;
   }
   const t=Date.now();
   const {src,state,report}=await page.evaluate(i=>window.drawFilm(i),i);
   state.time=(first+i)/fps;
   if(!src?.length)throw Error('No image');
   if(shot.key==='longfellow'){
    const q=state.waterDepth;
    if(!q||q.occluded||q.surface<q.samples*.009)throw Error('River depth regression '+i+' '+JSON.stringify(q));
    if(i%12===0||probe)console.log('River depth',i,q.surface,'of',q.samples,'samples on water');
   }
   const num=String(first+i).padStart(4,'0');
   writeFileSync(child+num+'.jpg',Buffer.from(src,'base64'));
   writeFileSync(child+num+'.json',JSON.stringify(state));trace.push(state);frames.push(state);
   if(i%12===0||probe||bench)console.log(shot.key,i,Date.now()-t,'ms',Math.round((Date.now()-begin)/1000)+'s elapsed',report?.triangles??'',state.station,'d',Math.round(state.d),'v',state.speed.toFixed(1),'curve',state.curve.toFixed(3),'errors',errors.length);
   if(bench&&i===6)break;
  }
  writeFileSync(child+'trace.json',JSON.stringify({fps,frames:trace}));
  if(errors.length)throw Error('Capture errors');
 }
 if(!posters&&!probe&&!bench&&!selected.length)writeFileSync(dir+'trace.json',JSON.stringify({fps,frames}));
}finally{await browser.close()}
