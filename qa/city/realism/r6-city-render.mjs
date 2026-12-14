import {existsSync as hasBrowser} from 'node:fs';
import {materialAssets} from '../../../tools/material-assets.mjs';
import {build} from 'esbuild';import {chromium} from 'playwright';import {existsSync,readFileSync,writeFileSync} from 'node:fs';import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import riverScenes from './r6-city-scenes.mjs';
const dir='qa/city/realism/';
const out='qa/city6/'+(process.env.CITY6_STAGE||'baseline')+'/';
;(await import('node:fs')).mkdirSync(out,{recursive:true});
const before={
 name:'controlled R5 city against current atmosphere',
 setup(build){build.onLoad({filter:/\/src\/(?:city|city-materials|city-reflection|city-landmarks)\.js$/},args=>{
  const src='src/'+args.path.split('/').at(-1);
  let contents=execFileSync('git',['show','HEAD:'+src],{encoding:'utf8'});
  return {contents,loader:'js'};
 });}
};
const bundle=(await build({entryPoints:[dir+'r6-city-view.js'],format:'iife',bundle:true,write:false,minify:true,
 define:{MATERIAL_ASSETS:JSON.stringify(materialAssets)},plugins:process.env.CITY6_AB==='before'?[before]:[]})).outputFiles[0].text;
const geo=existsSync('data/city-world.json')?'<script type="text/plain" id="city">'+gzipSync(readFileSync('data/city-world.json'),{level:1}).toString('base64')+'</script>':'';
const ortho=process.env.GROUND||'assets/city/ground.pack';
const ground=existsSync(ortho)?'<script type="text/plain" id="ortho">'+readFileSync(ortho).toString('base64')+'</script>':'';
writeFileSync(out+'view.html','<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'+geo+ground+'<script type="text/plain" id="hdr">'+readFileSync('assets/cloud_layers_2k.hdr').toString('base64')+'</script><script>'+bundle.replaceAll('</script','<\\/script')+'</script>');
const b=await chromium.launch({executablePath:process.env.CHROME||process.env.CHROMIUM||(hasBrowser('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const issues=[],report=[];
try{
 let page;const newPage=async()=>{
 const tab=await b.newPage({viewport:{width:+process.env.W||1152,height:+process.env.H||680},deviceScaleFactor:1});
 tab.on('pageerror',err=>{issues.push(err.message);console.log('ERROR',err.message,err.stack)});
 tab.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){
  const msg=m.text().slice(0,2400);console.log(msg);
  if(m.type()==='error'||/invalid|not valid|context lost|shader error/i.test(msg))issues.push(msg);
 }});
 await tab.goto(pathToFileURL(out+'view.html').href);
 await tab.waitForFunction(()=>window.loaded,{timeout:120000});
 return tab;
 };
 const target=process.env.CITY6_VIEWS?.split(',');
 const scenes=(process.argv[2]?JSON.parse(process.argv[2]):riverScenes).filter(s=>!target||target.includes(s.tag));
 if(scenes.length&&!scenes[0].id)scenes[0]={id:'Red-3-0',quality:'medium',...scenes[0]};
 for(let s of scenes){
  if(s.id){await page?.close();page=await newPage();}
  const now=Date.now();
  const {result,frame}=await page.evaluate(s=>window.capture(s),s);
  writeFileSync(out+s.tag+'.jpg',Buffer.from(frame,'base64'));
  if(result.jpegLumaRange&&result.jpegLumaRange[1]-result.jpegLumaRange[0]<2)
    issues.push(s.tag+': blank city frame, luma '+result.jpegLumaRange.join(' to '));
  console.log(s.tag,Date.now()-now,result);
  report.push({scenario:s,renderTimeMs:Date.now()-now,...result});
  if(process.env.CITY6_MOTION==='1'&&s.tag.includes('bay-window')){
    const motion=await page.evaluate(spec=>{
      const canvas=document.querySelector('canvas'),ctx=canvas.getContext('webgl2'),out=[];
      for(let i=0;i<10;i++){
        const result=window.draw({...spec,id:undefined,d:spec.d+i*1.02,t:i*.072,warm:0});
        const X=Math.floor(canvas.width*.065),Y=Math.floor(canvas.height*.275),
          W=Math.floor(canvas.width*.112),H=Math.floor(canvas.height*.065),bytes=new Uint8Array(W*H*4);
        ctx.readPixels(X,Y,W,H,ctx.RGBA,ctx.UNSIGNED_BYTE,bytes);
        if(ctx.getError()!==ctx.NO_ERROR)throw Error('Motion capture GL error');
        const rgb=[0,0,0];
        for(let i=0;i<bytes.length;i+=4)for(let k=0;k<3;k++)rgb[k]+=bytes[i+k]/(W*H);
        out.push({rgb,reflections:result.tiles.reflectionRenders});
      }
      return out;
    },s);
    const maxJump=Math.max(...motion.slice(1).map(({rgb},i)=>Math.hypot(...rgb.map((u,k)=>u-motion[i].rgb[k]))));
    report.at(-1).motion={sample:motion,maxJump};
    if(maxJump>23)issues.push('possible water reflection discontinuity: '+maxJump.toFixed(3));
  }
 }
}finally{await b.close()}
if(process.env.CITY_REPORT)writeFileSync(process.env.CITY_REPORT,JSON.stringify({issues,report},null,2)+'\n');
if(process.env.CHECK_GL==='1'&&issues.length)throw new Error(`${issues.length} Chromium/GL error(s) logged`);
