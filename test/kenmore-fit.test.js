import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {atMappedX,kenmoreConnectedAtX,KENMORE_SHARED_X} from '../src/kenmore-track.js';
import {KENMORE_RAIL} from '../src/kenmore-fit.js';
const read=n=>JSON.parse(readFileSync(new URL('../data/'+n+'.json',import.meta.url)));
const {paths}=read('network'),terrain=read('city-terrain'),alignment=read('transit-rail');
const fits=paths.filter(p=>/^Green-[BCD]$/.test(p.route)&&p.stops.some(s=>s.parentId==='place-kencl')).map(p=>{
 const f=createMetricFrame(p,terrain,alignment,{fitCopley:true,fitKenmore:true}),b=createMetricFrame(p,terrain,alignment,{fitCopley:true});
 return {native:p,f,b,s:f.path.stops.find(s=>s.parentId==='place-kencl')};
});
function atX(f,x,guess){
 let d=guess;
 for(let i=0;i<15;i++){
  const point=f.point(d),delta=f.point(d+1).x-point.x;
  d+=(x-point.x)/delta;
 }
 return {d,p:f.point(d)};
}
test('every Green B/C/D direction passes the mapped station box with one common rail and usable boarding grade',()=>{
 assert.equal(fits.length,12);
 for(const {native,f,s} of fits){
  assert(f.kenmoreFitted);
  assert.equal(f.path.stops.find(q=>q.id===s.id).side,s.side);
  for(let x=KENMORE_SHARED_X[0]+3;x<KENMORE_SHARED_X[1]-3;x+=2.5){
   const {d,p}=atX(f,x,s.d),q=atMappedX(s.id,x);
   assert(Math.abs(p.x-x)<1e-7,native.id+' chainage');
   assert(Math.abs(p.z-q.z)<.063,native.id+' lateral track '+x+' '+p.z+' vs '+q.z);
   assert(Math.abs(p.y-KENMORE_RAIL)<.014,native.id+' bed height '+p.y+' at '+x);
   for(const off of [[-.7175,.7175]])assert(Math.abs(f.point(d,off[0]).distanceTo(f.point(d,off[1]))-1.435)<1e-8);
  }
 }
});
test('fitting Kenmore never changes a protected surface rail or the Copley reconstruction',()=>{
 for(const {native,f,b,s} of fits){
  for(let d=0;d<native.length;d+=1.31){
   if(sectionAt(native,d).type!=='tunnel'){
    const p=f.point(f.fromNative(d)),q=b.point(b.fromNative(d));
    assert(p.distanceTo(q)<.044,native.id+' protected surface '+d);
   }
  }
  const c=f.path.stops.find(q=>q.parentId==='place-coecl');
  if(c)assert(f.point(c.d).distanceTo(b.point(b.path.stops.find(q=>q.id===c.id).d))<.024);
  for(let d=s.d-310;d<s.d+310;d+=.85){
   if(sectionAt(f.path,d).type!=='tunnel'||sectionAt(f.path,d+1).type!=='tunnel')continue;
   const p=f.point(d),q=f.point(d+1);
   const limit=native.route==='Green-B'&&p.x<KENMORE_SHARED_X[0]?.061:.048;
   assert(Math.abs(p.y-q.y)<limit,native.id+' grade at offset '+(d-s.d).toFixed(2)+' value '+Math.abs(p.y-q.y));
  }
 }
});

test('all coupled Green stock can open its service doors at all four Kenmore stops',async()=>{
 const {kenmoreNav}=await import('../src/kenmore-nav.js'),{doorways}=await import('../src/walking.js'),{FLEET}=await import('../src/trainSpec.js');
 for(const {native,f,s} of fits){
  const nav=kenmoreNav({route:native.route,stop:s,frame:f});
  for(const ids of [['type7','type8'],['type8','type7'],['type9','type9']]){
   const cars=ids.map(id=>({profile:FLEET[id],length:FLEET[id].length})),train={cars,total:cars[0].length+cars[1].length};
   const doors=doorways({train,d:s.d,nav,side:s.side});
   assert.equal(doors.length,ids[0]==='type9'?4:6,native.id+'/'+ids.join('+')+' stop marker '+s.id+' doors '+doors.length);
  }
 }
});
