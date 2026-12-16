import {chromium} from 'playwright';
import {build} from 'esbuild';
import {writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const dir=resolve(process.argv[2]??'qa/state-plaza/output-gates');mkdirSync(dir,{recursive:true});
const r=await build({bundle:true,entryPoints:['qa/state-plaza/gates-view.js'],format:'iife',write:false,target:'es2022'});
const file=dir+'/preview.html';writeFileSync(file,'<body style="margin:0"><canvas></canvas><script>'+r.outputFiles[0].text+'</script>');
const b=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const p=await b.newPage({viewport:{width:1248,height:810},offline:true});const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 for(const [id,flags]of [['day-oblique','view=left'],['night-barred','closed=1&view=head'],['day-threshold','view=open'],['day-return','view=below'],['day-side','view=side'],['cityhall-closed','cityhall=1&closed=1&view=face'],['cityhall-off-axis','cityhall=1&closed=1&view=booth'],['cityhall-open-test','cityhall=1&open=1&view=inside']]){
  await p.goto(pathToFileURL(file).href+'?'+flags);await p.waitForFunction(()=>window.ready,null,{timeout:45000});
  const [metrics,url]=await p.evaluate(()=>[window.ready,document.querySelector('canvas').toDataURL('image/jpeg',.94)]);
  writeFileSync(dir+'/'+id+'.jpg',Buffer.from(url.split(',')[1],'base64'));console.log(id,JSON.stringify(metrics));
 }
 if(errors.length)throw Error(errors.join('\n'));
}finally{await b.close();}
