import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ballSquareCanopy} from '../src/station-specials.js';
import {mattapanCanopy} from '../src/station-trolley.js';
import {profile} from '../src/station-profiles.js';
const mock=()=>({frameAt:()=>({spacing:4.35}),strips:[],plates:[],boxes:[],
 strip(a,z,row,m){this.strips.push([a,z,row.map(v=>typeof v==='function'?v(a,4.35):v),m]);},
 plate(z,path){this.plates.push([z,path]);},box(m,...p){this.boxes.push([m,...p]);},rod(){},cyl(){},orb(){}});
const deck={inside:true,side:1,edge:()=>1.405,back:()=>6.105};
const canvas=t=>{
 const saved=globalThis.document,noop=()=>{};
 const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop}),measureText:()=>({width:135})},{get:(o,k)=>o[k]??noop});
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
 t.after(()=>{if(saved)globalThis.document=saved;else delete globalThis.document;});
};
test('Ball Square uses photo-specific corrugation, plinths and lamp banks in all qualities',t=>{
 canvas(t);
 const p=profile('Green-E',{name:'Ball Square'},'surface',1);
 assert(p.ballSquare);assert(!profile('Green-E',{name:'Gilman Square'},'surface',1).ballSquare);
 for(const [quality,folds,banks] of [['high',33,4],['medium',22,4],['low',7,2]]){
  const b=mock();ballSquareCanopy(b,deck,20,62,p,.34,quality);
  assert.equal(b.strips[0][2].length,4*folds+1);
  const pads=b.boxes.filter(m=>m[5]===.371);
  assert(pads.length>4);
  for(const [_,x,y,z,w,h,l] of pads){assert(Math.abs(x-(1.405+6.105)/2)<1e-10);assert(w<.48&&l<.52);}
  assert.equal(b.boxes.filter(m=>m[0].userData.fixture&&m[3]===20.91).length,banks);
  assert(b.plates.every(([z,p])=>p.length===4&&p.flat().every(Number.isFinite)));
 }
});
test('Mattapan butterfly eaves rise on both sides of the collision-registered support line',t=>{
 canvas(t);
 for(const quality of ['low','medium','high']){
  const b=mock();mattapanCanopy(b,{...deck,inside:false,back:()=>4.62},50,69,.22,quality);
  const [,a]=b.plates[0],[,z]=b.plates[1];
  assert(a[0][1]>a[1][1]+.24);
  assert(z[1][1]>z[0][1]+.13);
  assert(a[1][0]===z[0][0]&&a[1][1]===z[0][1]);
  assert(b.strips.every(([a,z])=>a<z));
 }
});
