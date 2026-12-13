import {test,after} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {preparePeople} from '../src/people-assets.js';
import {eyeClosure,riderFocus} from '../src/rider-gaze.js';

// Geometry-only Node audit. Do not fetch images or require a GL context.
const saved={self:globalThis.self,image:globalThis.createImageBitmap};
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1});
after(()=>{globalThis.self=saved.self;globalThis.createImageBitmap=saved.image;});

test('Eyelid motion is continuous, staggered and independent of the render rate',()=>{
 const patterns=new Set();
 for(const seed of [0,.234,1.356,3.454,4.854,5.213,9.227,12.634]){
  const shuts=[];let last=eyeClosure(0,seed);
  for(let i=1;i<=60*240;i++){
   const v=eyeClosure(i/240,seed);
   assert.ok(Number.isFinite(v)&&v>=0&&v<=1);
   if(v>.94&&last<=.94)shuts.push(i);
   assert.ok(Math.abs(v-last)<.10);last=v;
  }
  assert.ok(shuts.length>=9&&shuts.length<=25);
  patterns.add(shuts.join(':'));
 }
 assert.equal(patterns.size,8);
});

// Orthographic z-buffer in the local plane of both eyes. Test against
// actual decoded triangles, not just the presence of a blink controller.
function measure(scene){
 const collect={};
 scene.traverse(o=>{
  if(o.morphTargetDictionary?.blink!==0)return;
  const {geometry:g,skeleton:s}=o;
  const tr=s.boneInverses[s.bones.findIndex(b=>b.name==='head')].clone().multiply(o.bindMatrix);
  const raw=g.attributes.position,m=g.morphAttributes.position[0];
  const coords=[],ix=g.index.array;
  const vv=new Vector3();
  let biggest=0,moved=0;
  for(let i=0;i<raw.count;i++){
   const a=new Vector3().fromBufferAttribute(raw,i),b=a.clone().add(vv.fromBufferAttribute(m,i));
   a.applyMatrix4(tr).multiplyScalar(1000);b.applyMatrix4(tr).multiplyScalar(1000);
   const d=a.distanceTo(b);biggest=Math.max(biggest,d);
   if(d>.001){
    moved++;
    assert.ok(Math.abs(a.x)<50&&Math.abs(a.x)>8&&a.y>10&&a.y<58&&a.z>55,
     'non-facial coordinate moved');
   }
   coords.push([a,b]);
  }
  const tris=[];
  for(let j=0;j<ix.length;j+=3)if([0,1,2].some(k=>{
   const p=coords[ix[j+k]][0];return p.z>57&&Math.abs(p.x)>8&&Math.abs(p.x)<50&&p.y>10&&p.y<58;
  }))tris.push([coords[ix[j]],coords[ix[j+1]],coords[ix[j+2]]]);
  assert.ok(moved>28&&biggest<=8.4,'local movement: '+moved+', '+biggest.toFixed(3)+' mm');
  collect[o.material.name.split('.').at(-1)]=tris;
 });
 assert.equal(Object.keys(collect).length,3);
 const eyes=collect['low-poly'].flat().map(p=>p[0]);
 function depth(t,face,sign,ox,oy){
  const w=64,h=46,d=new Float32Array(w*h).fill(-1e3);
  for(const tri of collect[face]){
   const [a,b,c]=tri.map(v=>v[t]);
   const x=p=>32+2*(p.x*sign-ox),y=p=>23+2*(p.y-oy);
   const x1=x(a),y1=y(a),x2=x(b),y2=y(b),x3=x(c),y3=y(c);
   const det=(y2-y3)*(x1-x3)+(x3-x2)*(y1-y3);if(Math.abs(det)<1e-5)continue;
   const l=Math.max(0,Math.floor(Math.min(x1,x2,x3))),r=Math.min(w-1,Math.ceil(Math.max(x1,x2,x3)));
   const top=Math.max(0,Math.floor(Math.min(y1,y2,y3))),bot=Math.min(h-1,Math.ceil(Math.max(y1,y2,y3)));
   for(let j=top;j<=bot;j++)for(let i=l;i<=r;i++){
    const u=((y2-y3)*(i-x3)+(x3-x2)*(j-y3))/det;
    const v=((y3-y1)*(i-x3)+(x1-x3)*(j-y3))/det;
    if(u>=0&&v>=0&&u+v<=1)d[j*w+i]=Math.max(d[j*w+i],a.z*u+b.z*v+c.z*(1-u-v));
   }
  }
  return d;
 }
 return [-1,1].map(sign=>{
   const pts=eyes.filter(p=>p.x*sign>0),center=axis=>.5*(Math.max(...pts.map(p=>p[axis]))+Math.min(...pts.map(p=>p[axis])));
   return [0,1].map(t=>{
    const z=face=>depth(t,face,sign,center('x')*sign,center('y'));
    const a=z('body'),b=z('low-poly');
    return b.reduce((n,v,i)=>n+Number(v>a[i]+.001&&v>0),0);
   });
 });
}

test('All eight close-up eyes open and close over the cornea; LODs do not share actor state',async()=>{
 const models=await preparePeople(readFileSync('assets/people/people.pack'));
 assert.equal(models.size,8);
 for(const [key,m] of models){
  if(m.lod==='far'){
   m.scene.traverse(o=>assert.equal(o.morphTargetDictionary?.blink,undefined));continue;
  }
  const pairs=measure(m.scene);
  console.log(key,pairs);
  for(const [open,closed] of pairs){
    assert.ok(open>225,key+' open lid');
    assert.equal(closed,0,key+' closed lid '+closed+'/'+open);
  }
  const a=clone(m.scene),b=clone(m.scene),writer=riderFocus(a,.334);
  const eye=scene=>scene.getObjectByName('low-poly')?.morphTargetInfluences;
  const baseline=eye(b).slice();
  const t=Array.from({length:300},(_,i)=>i*.025).find(x=>eyeClosure(x,.334)>.995);
  writer(t,false,true,.19,.22);
  assert.ok(eye(a)[0]>.995);assert.deepEqual(eye(b),baseline);
  writer(t,true,false,.19,.22);assert.deepEqual(eye(a),baseline);
 }
});

test('Fitted sleeves remain joined as commuters lower, swing and raise their arms',async()=>{
 const {createPedestrian}=await import('../src/people-rig.js');
 await preparePeople(readFileSync('assets/people/people.pack'));
 for(const style of [4,8,10]){
  let peak=0,edges=0;
  for(const pose of ['idle','walk','phone','sit']){
   const actor=createPedestrian({style,lod:'near',bag:false,phase:0,wear:false,initialPose:pose});
   actor.animate(.09,{pose,speed:1.1,lighting:'platform-tunnel',quality:'near'});
   actor.root.updateMatrixWorld(true);
   actor.rig.traverse(o=>{
    if(!o.isSkinnedMesh||!/original (top|tailored)/.test(o.material?.name))return;
    const {geometry:g,skeleton:s}=o,ix=g.index.array,raw=[],live=[];
    const tr=s.boneInverses[s.bones.findIndex(b=>b.name==='spine_03')].clone().multiply(o.bindMatrix);
    for(let i=0;i<g.attributes.position.count;i++){
     const p=new Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(tr).multiplyScalar(1000);
     raw.push(p);live.push(o.getVertexPosition(i,new Vector3()).applyMatrix4(o.matrixWorld).multiplyScalar(1000));
    }
    for(let k=0;k<ix.length;k+=3)for(let j=0;j<3;j++){
     const x=ix[k+j],y=ix[k+(j+1)%3],v=raw[x];
     if(Math.abs(v.x)<130||Math.abs(v.x)>242||v.y<97||v.y>230||v.z>=68)continue;
     const a=raw[x].distanceTo(raw[y]);if(a<.45)continue;
     peak=Math.max(peak,live[x].distanceTo(live[y])/a);edges++;
    }
   });
   actor.dispose();
  }
  assert.ok(edges>180);
  console.log('peak back seam stretch, style',style,peak.toFixed(2));
  assert.ok(peak<3.20,'stretch in style '+style+': '+peak.toFixed(2));
 }
});
