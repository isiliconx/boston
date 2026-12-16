import {chromium} from 'playwright';
import {build} from 'esbuild';
import {materialAssets} from './material-assets.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]??'qa/state-plaza/output');mkdirSync(root,{recursive:true});
const textures=Object.fromEntries(Object.entries(materialAssets).filter(([x])=>/^street_meetinghouse(?:_|$)/.test(x)));
const b=await build({bundle:true,write:false,entryPoints:['qa/state-plaza/preview.js'],format:'iife',target:'es2022',define:{MATERIAL_ASSETS:JSON.stringify(textures)}});
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>State Street · Headway Boston architecture preview</title><style>*{box-sizing:border-box}body{margin:0;background:#26343d;color:#f2f4f3;font-family:system-ui,sans-serif}canvas{display:block;touch-action:none}aside{position:fixed;left:18px;bottom:17px;background:#111e25e6;border:1px solid #e4ead445;padding:10px 13px;border-radius:9px;box-shadow:0 3px 29px #12181b4d;font-size:13px}b{margin-right:6px}nav{margin-top:8px;display:flex;gap:5px}button{color:inherit;background:#344954;border:1px solid #a9a9a956;border-radius:5px;padding:5px 8px}button:focus-visible{outline:2px solid white}aside small{color:#d9e2de}</style><canvas aria-label="Old State House and fare lobby WebGL view"></canvas><aside><b>State Street</b><small data-hint></small><nav><button data-view="northWide">North door</button><button data-view="southWide">South door</button><button data-view="canyon">Plaza</button></nav><div>WASD to walk · Drag to look</div><small>Architecture study only. No train access.</small></aside><script>'+b.outputFiles[0].text+'</script>';
const file=resolve(root,'StateStreet-PrivateStudy.html');writeFileSync(file,html);
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:1320,height:848},offline:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 const direct=pathToFileURL(file).href;
 await page.goto(direct);
 await page.waitForFunction(()=>document.documentElement.dataset.sceneReady==='yes',{timeout:70000});
 assert.equal(await page.evaluate(()=>typeof window.__statePlaza),'undefined');
 const before=await page.locator('[data-hint]').textContent();
 await page.getByRole('button',{name:'South door'}).click();
 assert.notEqual(await page.locator('[data-hint]').textContent(),before);
 assert.equal(await page.locator('[data-hint]').textContent(),'Devonshire Street');
 const gate=direct+'?qa=1';const images=[];
 for(const [when,where] of [['day','wide'],['night','other']]){
  await page.goto(gate+'&light='+when);await page.waitForFunction(()=>window.__statePlaza?.geometry().webgl2,{timeout:70000});
  for(const name of (where==='wide'?['northWide','southWide','south','hall','exit','canyon','northCurb']:['north','northWide','south','hall'])){
   const data=await page.evaluate(name=>{window.__statePlaza.useView(name);return {url:document.querySelector('canvas').toDataURL('image/jpeg',.93),geometry:window.__statePlaza.geometry()};},name);
   writeFileSync(resolve(root,when+'-'+name+'.jpg'),Buffer.from(data.url.split(',')[1],'base64'));
   images.push({when,name,...data.geometry});console.log(when,name,data.geometry.calls,data.geometry.triangles);
  }
 }
 const names=[['northOutside','southOutside'],['southOutside','northOutside'],['northInside','southInside']];
 const walks=[];
 for(const [a,b]of names){
  await page.evaluate(a=>window.__statePlaza.useView(a==='northOutside'?'north':a==='southOutside'?'south':'hall'),a);
  const target=await page.evaluate(b=>window.__statePlaza.targets[b],b),steps=[];
  const route=await page.evaluate(t=>window.__statePlaza.route(t),target);assert(route.length,JSON.stringify({a,b}));
  await page.keyboard.down('w');
  for(const goal of route){
   for(let i=0;i<100;i++){
    const start=await page.evaluate(()=>window.__statePlaza.traceStart());
    const d=Math.hypot(start.point[0]-goal[0],start.point[1]-goal[1]);
    if(d<.049)break;
    const batch=await page.evaluate(([q,steps])=>{const w=window.__statePlaza;w.lookAt(q);return w.step(steps)},[goal,Math.max(1,Math.min(26,Math.floor(d/.052)))]);
    steps.push(...batch);
   }
  }
  await page.keyboard.up('w');
  const end=await page.evaluate(()=>window.__statePlaza.traceStart());
  const gap=Math.hypot(end.point[0]-target[0],end.point[1]-target[1]),max=Math.max(...steps.map(s=>s.delta));
  assert(gap<.071,JSON.stringify({a,b,end,target,gap,max}));
  assert(max<.061,JSON.stringify({a,b,gap,max}));
  const [lo,hi]=[Math.min(...steps.map(s=>s.height)),Math.max(...steps.map(s=>s.height))];
  walks.push({a,b,steps:steps.length,max,gap,range:[lo,hi]});console.log('REAL_KEYBOARD',walks.at(-1));
 }
 assert.deepEqual(errors,[]);
 writeFileSync(resolve(root,'proof.json'),JSON.stringify({images,walks},null,2));
}finally{await browser.close();}
