import * as T from 'three';
import {readSlice} from './packs.js';
// Optional photographic layers. Browser-decoded 1K CC0 diffuse scans are used
// as modulation and relief over the modeled asphalt, aggregate and concrete.
const sources=typeof MATERIAL_ASSETS==='undefined'?{}:MATERIAL_ASSETS;
const textures=new Map();
let preparing;
export const photoLayer=id=>textures.get(id);
export function prepareLayers(){
 if(!preparing)preparing=Promise.allSettled(Object.entries(sources).map(async ([id,src])=>{
   const url=Array.isArray(src)?URL.createObjectURL(new Blob([await readSlice(src)],{type:'image/webp'})):null;
   const image=new Image();image.src=url||src;
   try{await image.decode()}finally{if(url)URL.revokeObjectURL(url)}
   const tex=new T.Texture(image);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;
   tex.name=id==='woodland'?'Headway · procedural woodland':'Surface · '+id;tex.needsUpdate=true;
   textures.set(id,tex);
 }));
 return preparing;
}
