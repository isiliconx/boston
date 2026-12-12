// Run after npm run build. Set CHROME to your Chromium executable if needed.
import {materialAssets} from './material-assets.mjs';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const dir='qa/film/';mkdirSync(dir,{recursive:true});
const bundle=(await build({entryPoints:['tools/film-client.js'],format:'iife',bundle:true,write:false,minify:true,define:{MATERIAL_ASSETS:JSON.stringify(materialAssets)}})).outputFiles[0].text;
const root=existsSync('dist/assets/sky.bin')?'dist/':'qa/app/';
const asset=(id,file)=>'<script type="text/plain" id="'+id+'">'+readFileSync(root+'assets/'+file+'.bin').toString('base64')+'</script>';
writeFileSync(dir+'frame.html','<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'+asset('city','city-world')+asset('hdr','sky')+'<script>'+bundle.replaceAll('</script','<\\/script')+'</script>');
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const shots=[
 {key:'longfellow',id:'Red-3-0',view:'exterior',d:8440,speed:14.8,hour:15.3,warm:113,cam:{orbitYaw:-.81,orbitPitch:.146,orbitRadius:18.8},end:{orbitYaw:-.585,orbitPitch:.096,orbitRadius:16.5},frames:96},
 {key:'rain',id:'Red-3-0',view:'cab',d:8210,speed:16.6,hour:13.95,weather:'rain',warm:110,cam:{pan:-.1,tilt:.022,zoom:.91},end:{pan:.08,tilt:.008,zoom:.99},frames:60},
 {key:'north',id:'Orange-3-0',view:'exterior',name:'North Station',hour:17.65,cam:{orbitYaw:1.11,orbitPitch:.19,orbitRadius:3.23,orbitAlong:-.33,orbitTargetY:2.08},end:{orbitYaw:1.51,orbitPitch:.135,orbitRadius:2.91,orbitAlong:-.54,orbitTargetY:2.11},frames:120},
 {key:'boylston',id:'Green-C-832-0',view:'passenger',d:875,speed:6.4,hour:14,fleet:'type7',cam:{pan:.075,tilt:.03,zoom:.88},end:{pan:.76,tilt:.01,zoom:1},frames:96},
 {key:'aquarium',id:'Blue-6-0',view:'exterior',d:8603,speed:4.7,hour:14,cam:{orbitYaw:.171,orbitPitch:.14,orbitRadius:14.5},end:{orbitYaw:.185,orbitPitch:.145,orbitRadius:12.9},frames:90,endAt:71}
];
const fps=24,selected=(process.env.SCENES||'').split(',').filter(Boolean);
const probe=process.argv.includes('--probe'),bench=process.argv.includes('--bench'),resume=process.argv.includes('--resume');
try{
 const page=await browser.newPage({viewport:{width:+process.env.W||960,height:+process.env.H||540},deviceScaleFactor:1,offline:true});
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
  const begin=Date.now(),trace=[];
  console.log('Start',shot.key);
  await page.evaluate(s=>window.start(s),{...shot,fps});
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
   if(state.waterRGB&&state.waterRGB[2]-state.waterRGB[0]<18)throw Error('River depth regression '+i+' '+state.waterRGB);
   const num=String(first+i).padStart(4,'0');
   writeFileSync(child+num+'.jpg',Buffer.from(src,'base64'));
   writeFileSync(child+num+'.json',JSON.stringify(state));trace.push(state);frames.push(state);
   if(i%12===0||probe||bench)console.log(shot.key,i,Date.now()-t,'ms',Math.round((Date.now()-begin)/1000)+'s elapsed',report?.triangles??'',state.station,'d',Math.round(state.d),'v',state.speed.toFixed(1),'curve',state.curve.toFixed(3),'errors',errors.length);
   if(bench&&i===6)break;
  }
  writeFileSync(child+'trace.json',JSON.stringify({fps,frames:trace}));
  if(errors.length)throw Error('Capture errors');
 }
 if(!probe&&!bench&&!selected.length)writeFileSync(dir+'trace.json',JSON.stringify({fps,frames}));
}finally{await browser.close()}
