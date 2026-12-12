// Move MP3s and WebP source maps out of the map's JavaScript parse path.
// HA has two targets: external game assets over HTTP, the identical binary
// payloads as inert data tags when playing the single-file edition.
import {foley,voices} from '../src/audio-assets.js';
import {materialAssets} from './material-assets.mjs';

export function catalog(){
 const packs={};
 function assemble(name,items){
  let offset=0;
  const data=[];
  const refs=Object.entries(items).map(([key,source])=>{
   const bytes=Buffer.from(source.split(',').at(-1),'base64');
   const ref=[name,offset,bytes.length];data.push(bytes);offset+=bytes.length;
   return [key,ref];
  });
  packs[name]=Buffer.concat(data);
  return Object.fromEntries(refs);
 }
 const surfaces=assemble('surfaces',materialAssets);
 const effects=assemble('audio-effects',foley);
 const pa=Object.fromEntries(Object.entries(voices).map(([n,v])=>[n,{
   cues:v.cues,chunks:Object.values(assemble('audio-'+n,v.chunks))
 }]));
 const audioModule='export const foley='+JSON.stringify(effects)+';export const voices='+JSON.stringify(pa)+';';
 const plugin={name:'route-audio',setup(build){
  build.onLoad({filter:/[/\\]audio-assets\.js$/},()=>({contents:audioModule,loader:'js'}));
 }};
 return {packs,surfaces,effects,pa,plugin};
}
