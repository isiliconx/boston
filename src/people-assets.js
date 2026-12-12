import {fitShoulders} from './rider-knit.js';
import {fitRiderGaze} from './rider-gaze.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const known=new Map();
let current=null;
const subscribers=new Set();
export function readPeoplePack(buffer){
 const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
 if(bytes.byteLength<8||String.fromCharCode(...bytes.subarray(0,4))!=='HPPL')throw new TypeError('Invalid passenger asset header');
 const size=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(4,true), start=8+size;
 if(start>bytes.length||size>200000)throw new RangeError('Invalid passenger asset manifest');
 const meta=JSON.parse(new TextDecoder().decode(bytes.subarray(8,start)));
 if(meta.version!==1||!Array.isArray(meta.people)||meta.people.length>36)throw new TypeError('Unsupported passenger asset version');
 const seen=new Set();
 const members=meta.people.map(e=>{
  if(!/^[a-z0-9-]+$/.test(e.id)||!['near','far'].includes(e.lod)||!Number.isInteger(e.bytes)||!Number.isInteger(e.offset)||
     e.offset<0||e.bytes<20||start+e.offset+e.bytes>bytes.byteLength||seen.has(e.id+'/'+e.lod))throw new RangeError('Invalid passenger asset entry');
  seen.add(e.id+'/'+e.lod);
  const data=bytes.subarray(start+e.offset,start+e.offset+e.bytes);
  return {...e,data};
 });
 return {meta,members};
}
export function peopleModels(){return known;}
export function whenPeopleReady(callback){
 if(known.size){callback(known);return ()=>{};}
 subscribers.add(callback);
 return ()=>subscribers.delete(callback);
}
export async function preparePeople(buffer){
 if(current)return current;
 if(!buffer)return known;
 current=(async()=>{
  const {members}=readPeoplePack(buffer);
  if(!members.length)return known;
  const decoded=[];
  // Limit concurrent decoding for low-memory browser launches, then publish
  // the entire catalog atomically so actors cannot inherit a wrong template.
  async function decode(e){
   const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
   const buffer=e.data.buffer.slice(e.data.byteOffset,e.data.byteOffset+e.data.byteLength);
   const gltf=await loader.parseAsync(buffer,'');
   if(e.lod==='near')fitRiderGaze(gltf.scene,e.id);
   if(e.lod==='near')fitShoulders(gltf.scene,e.id);
   gltf.scene.traverse(o=>{
    if(!o.isMesh)return;
    o.frustumCulled=false;
    o.castShadow=false;o.receiveShadow=true;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
     if(!m)continue;
     for(const k of ['map','normalMap','roughnessMap','alphaMap']){
      if(m[k])m[k].anisotropy=Math.min(m[k].anisotropy||4,8);
     }
    }
   });
   return {...e,data:undefined,scene:gltf.scene,clips:gltf.animations};
  }
  for(let i=0;i<members.length;i+=2)decoded.push(...await Promise.all(members.slice(i,i+2).map(decode)));
  for(const e of decoded)known.set(e.id+'/'+e.lod,e);
  for(const f of [...subscribers])f(known);
  subscribers.clear();
  return known;
 })();
 try{return await current;}
 catch(err){current=null;throw err;}
}
