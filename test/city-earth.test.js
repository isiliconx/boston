import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {groundCover} from '../assets/city/ground-cover.js';
import {canopyCells} from '../assets/city/woodland-data.js';
import {imperviousAt,groundClassification,fillEarthMask,earthPatchTexture,earthClimate,understoryWeight} from '../src/city-earth.js';
import {transferCity} from '../src/city.js';
import {vergeSamples} from '../src/city-verges.js';

const encode=(n)=>Buffer.alloc(1024,n).toString('base64');
const earth=fillEarthMask;
const index=(i,j)=>4*(i+1+(j+1)*66);
const world=(lon,lat)=>{
 const x=(lon+71.06)*82200,z=(42.356-lat)*111100,ix=Math.floor(x/384),iz=Math.floor(z/384);
 return [ix,iz,x-ix*384,z-iz*384];
};
test('mapped hard surfaces do not turn into park turf',()=>{
 const at=(lon,lat)=>groundClassification(groundCover,canopyCells,...world(lon,lat));
 assert.equal(at(-71.0655,42.35513).paved,0,'Boston Common lawn');
 assert.equal(at(-71.06938,42.3562).paved,1,'Charles St west edge of the Common');
 assert.equal(at(-71.10697,42.34992).paved,1,'BU Marsh Plaza still reads as hard');
 assert.equal(at(-71.25318,42.33776).paved,1,'Grove Street');
 const waban=at(-71.22982,42.32633);
 assert.equal(waban.paved,0);
 assert.ok(waban.trees>.7,'Waban wooded side of rail line');
 assert.equal(at(-71.00504,42.38690).paved,1,'Orient Heights paved parcel');
 assert.equal(at(-70.5,43).paved,null,'unknown exterior is not classified');
 assert.ok(Object.keys(groundCover).length>=1550);
 assert.equal(createHash('sha256').update(JSON.stringify(groundCover)).digest('hex'),
  '2547f1e39a8c38f7913f346ae85710e697e9be774d135528a498bdfe10fc96a0');
});
test('east and south texture seams use the adjacent classified sample and identical canopy',()=>{
 const mixed={'0,0':encode(0),'1,0':encode(255),'0,1':encode(170),'1,1':encode(85)};
 const tex=earth(mixed,canopyCells,0,0),east=earth(mixed,canopyCells,1,0),south=earth(mixed,canopyCells,0,1);
 assert.equal(imperviousAt(mixed,0,0,64,55),1);
 assert.equal(imperviousAt(mixed,0,0,16,64),2/3);
 assert.equal(imperviousAt(mixed,0,0,-1,4),null);
 for(let x=-1;x<=64;x++){
  for(let a=-1;a<=0;a++)assert.deepEqual(tex.slice(index(x,64+a),index(x,64+a)+4),south.slice(index(x,a),index(x,a)+4));
  for(let a=-1;a<=0;a++)assert.deepEqual(tex.slice(index(64+a,x),index(64+a,x)+4),east.slice(index(a,x),index(a,x)+4));
 }
 for(const [ix,iz] of [[-37,8],[-4,-11],[-15,7],[-2,24],[1,2]]){
  const mask=earth(groundCover,canopyCells,ix,iz);
  for(let j=-1;j<=64;j++)for(let i=-1;i<=64;i++){
   const {paved,trees}=groundClassification(groundCover,canopyCells,ix,iz,(i+.5)*6,(j+.5)*6);
   const idx=index(i,j);
   assert.equal(mask[idx],Math.round((paved??.73)*255));
   assert.ok(Math.abs(mask[idx+1]-Math.round(trees*255))<=1);
   assert.equal(mask[idx+2],paved===null?0:255);
  }
 }
});
test('the entrance outlook uses the same world-aligned areas as the running ride',()=>{
 const [ix,iz,x,z]=world(-71.22982,42.32633),a=ix*384+x,b=iz*384+z,span=346,dim=32;
 const texture=earthPatchTexture(groundCover,canopyCells,a-span/2,b-span/2,span,dim);
 assert.equal(texture.image.width,dim);
 for(const [i,j] of [[0,0],[5,7],[31,18],[16,15],[31,31]]){
  const u=a-span/2+(i+.5)*span/dim,v=b-span/2+(j+.5)*span/dim,xx=Math.floor(u/384),zz=Math.floor(v/384);
  const {paved,trees}=groundClassification(groundCover,canopyCells,xx,zz,u-xx*384,v-zz*384);
  const k=(i+dim*j)*4;
  assert.equal(texture.image.data[k],Math.round((paved??.73)*255));
  assert.equal(texture.image.data[k+1],Math.round(trees*255));
 }
 texture.dispose();
});
test('the visible verge grows only on land, outside roads, rail clearance and footprint exclusion',()=>{
 const spec={
  ix:-7,iz:4,size:384,quality:'medium',
  classify:(x,z)=>({paved:x<45||z>345?1:0,trees:x>100&&z>150?.69:.13}),
  roomAt:(x,z)=>!(x>128&&x<203&&z>95&&z<154),
  railNear:(x,z)=>Math.abs(z-x-11)<7.30,
  pavementNear:(x,z)=>Math.abs(x-86)<9.0||Math.abs(z-294)<6,
  onLand:(x,z)=>x>54&&z<321&&z>8,
  parkAt:(x,z)=>z>280&&z<315&&x>=109,
  heightAt:(x,z)=>x*.003+z*.002
 };
 const rows=vergeSamples(spec);
 assert.equal(rows.length,166);
 assert.deepEqual(rows,vergeSamples(spec));
 assert.equal(vergeSamples({...spec,quality:'low'}).length,0);
 const high=vergeSamples({...spec,quality:'high'});
 assert.equal(high.length,265);
 assert.deepEqual(high.slice(0,rows.length),rows,'increasing detail only adds plants');
 for(const r of high){
  const {x,z,y}=r;
  assert.equal(spec.classify(x,z).paved,0);
  assert.ok(spec.onLand(x,z)&&spec.roomAt(x,z));
  assert.ok(!spec.railNear(x,z)&&!spec.pavementNear(x,z));
  assert.equal(r.park,spec.parkAt(x,z));
  assert.ok(Math.abs(y-spec.heightAt(x,z)-(r.park?.022:.006))<1e-12);
 }
});

test('ground materials follow the same seasons without a discontinuity in foliage color',()=>{
 assert.deepEqual(earthClimate(181),{dormancy:0,litter:0});
 assert.ok(earthClimate(303).dormancy>.75);
 assert.ok(earthClimate(320).litter>.9);
 assert.ok(earthClimate(42).dormancy>.99);
 assert.ok(earthClimate(110).litter<earthClimate(44).litter);
 assert.deepEqual(earthClimate(365),earthClimate(1));
 for(let day=1;day<366;day++){
  const a=earthClimate(day),b=earthClimate(day+1);
  for(const k of Object.keys(a))assert.ok(a[k]>=0&&a[k]<=1&&Math.abs(a[k]-b[k])<.051,k+': '+day);
 }
});


test('the leaf-litter refinement stays on soft ground under dense crowns',()=>{
 for(const density of [0,.25,.54,.58])assert.equal(understoryWeight(density,0),0);
 for(const hard of [.46,.58,.69,.88,1])assert.equal(understoryWeight(1,hard),0);
 assert.equal(understoryWeight(1,1,0),1,'unknown hardscape must not silence actual mapped canopy');
 assert.equal(understoryWeight(1,0),1);
 assert.ok(understoryWeight(.889,0)>.9,'Riverside porous, dense surveyed verge');
 for(let i=0;i<100;i++){
  assert.ok(understoryWeight(i*.01,.22)<=understoryWeight((i+1)*.01,.22));
  assert.ok(understoryWeight(.86,i*.01)>=understoryWeight(.86,(i+1)*.01));
 }
});

test('deep transfers defer the outside city but build before the aerial prefetch boundary',()=>{
 const path={sections:[{type:'tunnel',start:100,end:4200}]};
 let made=0,disposed=0,draws=0,retired=0;
 const seed={dispose(){disposed++}};
 const build=c=>{
  made++;return {update(){draws++},dispose(){retired++;c.reuseGround?.dispose()},stats(){return {visible:true}}};
 };
 const deep=()=>transferCity({path,reuseGround:seed},1400,build);
 const first=deep();
 first.update({d:1310});assert.equal(made,0);assert(first.stats().deferred);
 const carried=first.takeGround();assert.equal(carried,seed);
 first.dispose();first.dispose();assert.equal(disposed,0);
 const second=transferCity({path,reuseGround:carried},1770,build);
 for(const d of [2000,3610,3670])second.update({d});
 assert.equal(made,0);second.update({d:3680});assert.equal(made,1);assert.equal(draws,1);
 second.update({d:4150});assert.equal(draws,2);assert.equal(made,1);assert(second.stats().visible);
 second.dispose();second.dispose();assert.deepEqual([disposed,retired],[1,1]);
 const shallow=transferCity({path},250,build);
 assert.equal(made,2);shallow.dispose();
 const cancelled=deep();cancelled.dispose();cancelled.dispose();assert.equal(disposed,2);
});
