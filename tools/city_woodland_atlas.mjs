// Offline pre-bake of the same original drawing used as a fallback when
// the material pack is late. No generator or canvas is needed at build time.
import {chromium} from 'playwright';
import {build} from 'esbuild';
import {existsSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const source=(await build({stdin:{resolveDir:process.cwd(),contents:
 "import {woodlandAtlas} from './src/city-woodland.js'; window.sheet=woodlandAtlas;"},
 bundle:true,write:false,platform:'browser'})).outputFiles[0].text;
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),
 args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({offline:true});
 await page.addScriptTag({content:source});
 const result=await page.evaluate(()=>{
  const c=window.sheet(),ctx=c.getContext('2d');
  let fractions=[];
  for(let row=0;row<2;row++)for(let i=0;i<4;i++){
   let count=0;
   const array=ctx.getImageData(i*256,row*256,256,256).data;
   for(let i=3;i<array.length;i+=4)if(array[i]>127)count++;
   fractions.push(count/65536);
  }
  return {fractions,data:c.toDataURL('image/webp',.86).split(',')[1]};
 });
 const bytes=Buffer.from(result.data,'base64');
 assert.ok(bytes.length>10000&&bytes.length<380000);
 assert.equal(bytes.toString('ascii',8,12),'WEBP');
 for(let i=0;i<4;i++){
  const summer=result.fractions[i],winter=result.fractions[i+4];
  assert.ok(summer>.16&&summer<.71);
  assert.ok(winter>.045&&(i===3||winter<summer*.6));
 }
 writeFileSync('assets/materials/woodland.webp',bytes);
 console.log(result.fractions.map(x=>x.toFixed(3)).join(' '),bytes.length,createHash('sha256').update(bytes).digest('hex'));
}finally{await browser.close()}
