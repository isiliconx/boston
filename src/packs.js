const waiting=new Map();
export function optionalAsset(name){
 const catalog=document.getElementById('optional-packs');
 if(!catalog||!JSON.parse(catalog.textContent).includes(name))return Promise.resolve(undefined);
 return loadAsset(name,true).catch(()=>undefined);
}
export const loadAsset=async (name,raw=false)=>{
 if(waiting.has(name))return waiting.get(name);
 const job=(async()=>{
  const tag=document.getElementById('bin-'+name);
  let bytes;
  if(tag){
   if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(tag.textContent);
   else{
    const binary=atob(tag.textContent);bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
   }
   tag.remove();
  }else{
   const response=await fetch('./assets/'+name+'.bin');
   if(!response.ok)throw new Error('Could not load '+name+' (HTTP '+response.status+'). Try reloading this page.');
   bytes=new Uint8Array(await response.arrayBuffer());
  }
  if(raw&&(bytes[0]!==31||bytes[1]!==139))return bytes.buffer;
  if(bytes[0]!==31||bytes[1]!==139)throw new Error('Missing data for '+name+'. Please reload.');
  if(!window.DecompressionStream)throw new Error('A current version of Safari, Chrome, Firefox, or Edge is needed to load the geographic data.');
  const zip=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const response=new Response(zip);
  return raw?response.arrayBuffer():response.json();
 })();
 waiting.set(name,job);
 try{return await job}catch(e){waiting.delete(name);throw e}
};

// Each request returns an owned buffer: decodeAudioData may detach its input.
// The caller keeps only the current sound or texture, not the entire pack.
export async function readSlice([name,start,size]){
 const bytes=await loadAsset(name,true);
 if(start<0||size<1||start+size>bytes.byteLength)throw Error('Invalid '+name+' asset range');
 return bytes.slice(start,start+size);
}
