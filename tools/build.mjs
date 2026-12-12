import {build} from 'esbuild';
import {packSky} from './pack-sky.mjs';
import {materialAssets} from './material-assets.mjs';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const qa=process.argv.includes('--qa');
const here=qa?'qa/app':'dist',offline=qa?'qa/app':'release';
const read=p=>readFileSync(p,'utf8');
const preview=Object.fromEntries(['Red','Orange','Blue','Green','Mattapan'].map(n=>[n,'data:image/webp;base64,'+readFileSync('assets/previews/'+n+'.webp').toString('base64')]));
const attribution={
 gis:JSON.parse(read('data/city-map.json')).credits,
 licenses:{
 'Three.js · MIT':read('node_modules/three/LICENSE'),
 'Inter · SIL Open Font License':read('node_modules/@fontsource-variable/inter/LICENSE'),
 'IBM Plex Mono · SIL Open Font License':read('node_modules/@fontsource/ibm-plex-mono/LICENSE')
 }
};
mkdirSync(here+'/assets',{recursive:true});mkdirSync(offline,{recursive:true});
const result=await build({entryPoints:['src/app.js'],bundle:true,write:false,minify:true,legalComments:'none',format:'iife',target:'es2022',
 define:{MATERIAL_ASSETS:JSON.stringify(materialAssets),ENABLE_QA:qa?'true':'false',ATTRIBUTION:JSON.stringify(attribution),PREVIEW_ASSETS:JSON.stringify(preview)}});
const script=result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
const fonts={
 INTER_FONT:'@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
 PLEX_FONT:'@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2'
};
let style=read('src/styles.css');
for(const [token,file]of Object.entries(fonts))style=style.replace(token,readFileSync('node_modules/'+file).toString('base64'));
const html=read('src/index.html').replace('/*APP_CSS*/',()=>style);
let embeds='';
const hashes=[];
for(const name of ['city-map','city-context','city-terrain','city-world','transit-rail','sky']){
 const bytes=gzipSync(name==='sky'?packSky():readFileSync('data/'+name+'.json'),{level:qa?5:9});
 writeFileSync(here+'/assets/'+name+'.bin',bytes);
 embeds+='<script type="text/plain" id="bin-'+name+'">'+bytes.toString('base64')+'</script>\n';
 hashes.push([name,bytes.length,createHash('sha256').update(bytes).digest('hex')]);
}
const inline=html.replace('<!--ASSETS-->',()=>embeds).replace('/*APP_JS*/',()=>script);
writeFileSync(offline+'/Headway-Boston.html',inline);
writeFileSync(here+'/assets/sim.js',script);
writeFileSync(here+'/index.html',html.replace('<!--ASSETS-->','').replace('<script>/*APP_JS*/</script>','<script src="./assets/sim.js"></script>'));
console.log('Browser build:',here+'/',(Buffer.byteLength(script)/1048576).toFixed(2)+' MiB JS');
console.log('Offline build:',offline+'/Headway-Boston.html',(Buffer.byteLength(inline)/1048576).toFixed(2)+' MiB');
console.log('Assets:',hashes.map(([name,n])=>name+' '+(n/1048576).toFixed(2)+' MiB').join(', '));
