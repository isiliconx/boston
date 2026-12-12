import test from 'node:test';
import assert from 'node:assert/strict';
import {foley,voices} from '../src/audio-assets.js';
import {materialAssets} from '../tools/material-assets.mjs';
import {catalog} from '../tools/binary-packs.mjs';
import {readSlice} from '../src/packs.js';

test('deferred sound and material packs preserve every MP3, cue and WebP byte',()=>{
 const {packs,surfaces,effects,pa}=catalog();
 const coverage=new Map();
 function check(ref,original){
  const [name,start,length]=ref;
  assert.ok(Object.hasOwn(packs,name));
  assert.equal(start,coverage.get(name)??0);
  coverage.set(name,start+length);
  const bytes=packs[name].subarray(start,start+length);
  assert.ok(bytes.length>100);
  assert.equal(bytes.toString('base64'),original.split(',').at(-1));
 }
 for(const [n,sound] of Object.entries(foley))check(effects[n],sound);
 for(const [n,bank] of Object.entries(voices)){
  assert.deepEqual(pa[n].cues,bank.cues);
  for(const [i,chunk] of bank.chunks.entries())check(pa[n].chunks[i],chunk);
 }
 for(const [id,material] of Object.entries(materialAssets))check(surfaces[id],material);
 for(const [name,bytes] of Object.entries(packs))assert.equal(coverage.get(name),bytes.length);
});

test('concurrent binary requests share one transfer; decoder detach is isolated',async t=>{
 const oldDoc=globalThis.document,oldFetch=globalThis.fetch;
 t.after(()=>{
  if(oldDoc===undefined)delete globalThis.document;else globalThis.document=oldDoc;
  globalThis.fetch=oldFetch;
 });
 globalThis.document={getElementById:()=>null};
 let attempts=0;
 globalThis.fetch=async url=>{
  assert.equal(url,'./assets/test-bank.bin');
  if(++attempts===1)return new Response('failure',{status:503});
  return new Response(Uint8Array.of(65,66,67,68,69,70));
 };
 await assert.rejects(readSlice(['test-bank',0,3]),/503/);
 const [a,b]=await Promise.all([readSlice(['test-bank',0,3]),readSlice(['test-bank',2,4])]);
 assert.deepEqual(Array.from(new Uint8Array(a)),[65,66,67]);
 structuredClone(a,{transfer:[a]});
 assert.deepEqual(Array.from(new Uint8Array(b)),[67,68,69,70]);
 await assert.rejects(readSlice(['test-bank',2,5]),/Invalid/);
 assert.equal(attempts,2);
});
