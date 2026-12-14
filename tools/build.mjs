import {build} from 'esbuild';
import {packSky} from './pack-sky.mjs';
import {catalog} from './binary-packs.mjs';
import {tours} from '../src/tours.js';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const qa=process.argv.includes('--qa');
const staged=process.argv.includes('--preview');
if(qa&&staged)throw Error('--preview must be built without QA hooks.');
const here=qa?'qa/app':staged?'qa/preview/site':'dist';
const offline=qa?'qa/app':staged?'qa/preview':'release';
const read=p=>readFileSync(p,'utf8');
const preview=Object.fromEntries([...new Set(['Red','Orange','Blue','Green','Mattapan',...tours.map(t=>t.poster)])].filter(n=>existsSync('assets/previews/'+n+'.webp')).map(n=>[n,'data:image/webp;base64,'+readFileSync('assets/previews/'+n+'.webp').toString('base64')]));
const attribution={
 gis:JSON.parse(read('data/city-map.json')).credits,
 licenses:{
 'Three.js · MIT':read('node_modules/three/LICENSE'),
 'MBTA realtime_signs · MIT':read('docs/mbta-signs-MIT.txt'),
 'meshoptimizer 0.22 decoder · MIT':read('docs/meshoptimizer-MIT.txt'),
 'Inter · SIL Open Font License':read('node_modules/@fontsource-variable/inter/LICENSE'),
 'IBM Plex Mono · SIL Open Font License':read('node_modules/@fontsource/ibm-plex-mono/LICENSE')
 }
};
mkdirSync(here+'/assets',{recursive:true});mkdirSync(offline,{recursive:true});
const {packs:deferred,surfaces,plugin}=catalog();
const result=await build({plugins:[plugin],entryPoints:['src/app.js'],bundle:true,write:false,minify:true,legalComments:'none',format:'iife',target:'es2022',
 define:{MATERIAL_ASSETS:JSON.stringify(surfaces),ENABLE_QA:qa?'true':'false',ATTRIBUTION:JSON.stringify(attribution),PREVIEW_ASSETS:JSON.stringify(preview)}});
const script=result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
const fonts={
 INTER_FONT:'@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
 PLEX_FONT:'@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2'
};
let style=read('src/styles.css')+read('src/walk.css')+read('src/transfer-ui.css')+read('src/load-display.css');
for(const [token,file]of Object.entries(fonts))style=style.replace(token,readFileSync('node_modules/'+file).toString('base64'));
const html=read('src/index.html').replace('/*APP_CSS*/',()=>style);
let embeds='';
const hashes=[];
const packs={people:'assets/people/people.pack',ground:'assets/city/ground.pack'};
const optional=Object.keys(packs).filter(k=>existsSync(packs[k]));

for(const name of ['city-map','city-context','city-terrain','city-world','transit-rail','sky',...optional,...Object.keys(deferred)]){
 const bytes=gzipSync(name==='sky'?packSky():deferred[name]??readFileSync(packs[name]||('data/'+name+'.json')),{level:qa?5:9});
 writeFileSync(here+'/assets/'+name+'.bin',bytes);
 embeds+='<script type="text/plain" id="bin-'+name+'">'+bytes.toString('base64')+'</script>\n';
 hashes.push([name,bytes.length,createHash('sha256').update(bytes).digest('hex')]);
}
embeds+='<script type="application/json" id="optional-packs">'+JSON.stringify(optional)+'</script>\n';
const inline=html.replace('<!--ASSETS-->',()=>embeds).replace('/*APP_JS*/',()=>script);
writeFileSync(offline+'/Headway-Boston.html',inline);
writeFileSync(here+'/assets/sim.js',script);
writeFileSync(here+'/index.html',html.replace('<!--ASSETS-->','<script type="application/json" id="optional-packs">'+JSON.stringify(optional)+'</script>').replace('<script>/*APP_JS*/</script>','<script src="./assets/sim.js"></script>'));
console.log('Browser build:',here+'/',(Buffer.byteLength(script)/1048576).toFixed(2)+' MiB JS');
console.log('Offline build:',offline+'/Headway-Boston.html',(Buffer.byteLength(inline)/1048576).toFixed(2)+' MiB');
console.log('Assets:',hashes.map(([name,n])=>name+' '+(n/1048576).toFixed(2)+' MiB').join(', '));
