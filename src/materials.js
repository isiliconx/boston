import * as T from 'three';
// Optional photographic layers. Browser-decoded 1K CC0 diffuse scans are used
// as modulation and relief over the modeled asphalt, aggregate and concrete.
const sources=typeof MATERIAL_ASSETS==='undefined'?{}:MATERIAL_ASSETS;
const textures=new Map();
let preparing;
export const photoLayer=id=>textures.get(id);
export function prepareLayers(){
 if(!preparing)preparing=Promise.allSettled(Object.entries(sources).map(async ([id,src])=>{
   const image=new Image();image.src=src;
   await image.decode();
   const tex=new T.Texture(image);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;
   tex.name='Poly Haven '+id;tex.needsUpdate=true;
   textures.set(id,tex);
 }));
 return preparing;
}
