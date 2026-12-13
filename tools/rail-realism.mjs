// Public checkout: node tools/rail-realism.mjs
// Tests only: RAIL_COMPARE=1 RAIL_BASELINE_REF=<commit>, RAIL_CASES=key,…
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {materialAssets} from './material-assets.mjs';
import {packSky} from './pack-sky.mjs';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const stage=process.env.FILM_STAGE||'rail6';
if(!/^[a-z0-9-]{1,40}$/.test(stage))throw Error('Use a unique staging name');
const dir=resolve('qa','film',stage,'rail-reference-qa');
const assets=resolve(process.env.FILM_BUILD||'qa/app','assets');
const compare=process.env.RAIL_COMPARE==='1';
let ref=null;
if(compare){
  let fallback='HEAD~1';
  try{execFileSync('git',['diff','--quiet','HEAD','--','src/railworks.js','src/gravel.js']);}
  catch(e){if(e.status===1)fallback='HEAD';else throw e}
  const requested=process.env.RAIL_BASELINE_REF||fallback;
  try{ref=execFileSync('git',['rev-parse','--verify','--end-of-options',requested+'^{commit}'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}
  catch{throw Error('Baseline revision not in this checkout. Set RAIL_BASELINE_REF to a local parent revision, or omit RAIL_COMPARE.')}
}
const present=id=>join(assets,id+'.bin');
const packed={ground:'assets/city/ground.pack',people:'assets/people/people.pack','city-world':'data/city-world.json'};
const bytesFor=file=>existsSync(present(file))?readFileSync(present(file)):
  gzipSync(file==='sky'?packSky():readFileSync(packed[file]),{level:5});
const pick=(id,file)=>'<script type="text/plain" id="'+id+'">'+bytesFor(file).toString('base64')+'</script>';
const preload=pick('city','city-world')+pick('hdr','sky')+
  ['ground','people'].filter(n=>existsSync(present(n))||existsSync(packed[n])).map(n=>pick(n,n)).join('');
const shots=[
  {key:'longfellow-exterior',id:'Red-3-0',d:8439,view:'exterior',hour:15.3,speed:12,
    cam:{orbitYaw:-.75,orbitPitch:.16,orbitRadius:13,orbitTargetY:1.74}},
  {key:'longfellow-fasteners',id:'Red-3-0',d:8330,view:'exterior',hour:15.3,speed:12,
    macro:{ahead:67.0,x:1.52,y:.89,look:6.7,lookX:.52,lookY:.22,fov:59}},
  {key:'red-slab-cab',id:'Red-3-0',d:9202,view:'cab',hour:16.1,speed:11,cam:{pan:-.16,tilt:-.105,zoom:.92}},
  {key:'red-slab-ground',id:'Red-3-0',d:9202,view:'exterior',hour:16.1,speed:11,
    macro:{ahead:69.5,x:-1.27,y:.87,look:7.2,lookX:-.89,lookY:.27,fov:62}},
  {key:'red-kendall-portal',id:'Red-3-0',d:7824,view:'cab',hour:15.24,speed:14,weather:'rain',
    cam:{pan:-.07,tilt:-.065,zoom:.94}},
  {key:'green-ballast-cab',id:'Green-D-855-0',d:11127,view:'cab',hour:17.1,speed:10,
    cam:{pan:.058,tilt:-.131,zoom:.89}},
  {key:'green-tunnel-ground',id:'Green-C-832-0',d:1102,view:'exterior',hour:15.1,speed:10,fleet:'type7',
    macro:{ahead:31.0,x:1.14,y:1.49,look:14.0,lookX:.61,lookY:.64,fov:65}},
];
const names=(process.env.RAIL_CASES||'').split(',').filter(Boolean);
const selected=names.length?shots.filter(x=>names.includes(x.key)):shots;
if(!selected.length)throw Error('No requested rail cases were found');
mkdirSync(dir,{recursive:true});
console.log('Rail QA outputs:',dir);
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
  args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
  for(const previous of compare?[true,false]:[false]){
    const variant=previous?'baseline':'r6';
    const bytes=(await build({entryPoints:['tools/film-client.js'],format:'iife',bundle:true,write:false,minify:true,
      define:{MATERIAL_ASSETS:JSON.stringify(materialAssets)},plugins:[{name:'rail-inspection-only',setup(b){
        b.onLoad({filter:/[\\/]tools[\\/]film-client\.js$/},({path})=>{
          let code=readFileSync(path,'utf8');
          const key="world.setView(view);Object.assign(world,shot.cam||{});";
          if(!code.includes(key))throw Error('QA camera hook moved');
          code=code.replace(key,key+`
            if(shot.macro){
              const original=world.cameraPose.bind(world),m=shot.macro;
              world.cameraPose=()=>{
                const pose=original(),eyeD=run.d+m.ahead,c=world.camera,f=run.frame;
                c.position.copy(f.point(eyeD,m.x,m.y));
                c.lookAt(f.point(eyeD+m.look,m.lookX,m.lookY));
                if(c.fov!==m.fov){c.fov=m.fov;c.updateProjectionMatrix()}
                return {...pose,eyeD};
              };
            }
          `);
          const hook='window.loaded=true;';
          code=code.replace(hook,`
            window.railProbeStats=()=>{
              const count={visible:0,rail:0,railDraws:0,railTriangles:0,fastenersNear:0,fastenersFar:0};
              for(const c of world.rail.active){
                if(!c.entity.group.visible)continue;
                count.visible++;
                if(c.kind!=='rail')continue;
                count.rail++;
                for(const m of c.entity.group.children){
                  if(!m.visible||!m.isMesh)continue;
                  const g=m.geometry;
                  count.railDraws++;
                  count.railTriangles+=(g.index?.count??g.attributes.position.count)*(m.count??1)/3;
                  if(g.name.startsWith('Rail fastener '))count[g.name.endsWith('detail')?'fastenersNear':'fastenersFar']+=m.count??1;
                }
              }
              return count;
            }; `+hook);
          return {contents:code};
        });
        if(previous)b.onLoad({filter:/[\\/]src[\\/](railworks|gravel)\.js$/},({path})=>{
          return {contents:execFileSync('git',['show',ref+':src/'+basename(path)],{encoding:'utf8'})};
        });
      }}]})).outputFiles[0].text;
    const file=join(dir,variant+'.html');
    writeFileSync(file,'<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'+preload+
      '<script>'+bytes.replaceAll('</script','<\\/script')+'</script>');
    const page=await browser.newPage({viewport:{width:Number(process.env.W)||1060,height:Number(process.env.H)||648},deviceScaleFactor:1,offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))});
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(()=>window.loaded,null,{timeout:150000});
    for(const shot of selected){
      console.log('Rail QA:',variant,shot.key);
      const trace=await page.evaluate(async x=>{
        window.start({...x,fps:24,frames:1,warm:125,quality:'high',format:'image/png'});
        await window.preparePoster(0);
        const t=performance.now(),result=window.drawFilm(0);
        return {...result,rail:window.railProbeStats(),captureMs:performance.now()-t};
      },shot);
      if(errors.length)throw new Error(errors.join('\n'));
      const rail=trace.rail;
      if(!rail.railDraws||(!previous&&rail.fastenersNear===0&&rail.fastenersFar===0))throw Error('No rail geometry in '+shot.key);
      writeFileSync(join(dir,variant+'-'+shot.key+'.png'),Buffer.from(trace.src,'base64'));
      delete trace.src;
      writeFileSync(join(dir,variant+'-'+shot.key+'.json'),JSON.stringify(trace,null,2));
      console.log(variant,shot.key,trace.state.section,rail.railTriangles+' rail triangles',rail.railDraws+' rail groups',trace.captureMs.toFixed(0)+' ms including capture');
    }
    await page.evaluate(()=>window.releaseFilm());
    await page.close();
  }
}finally{await browser.close()}
