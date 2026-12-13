import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPorterSound,porterField} from '../src/porter-sound.js';
import {passageAcoustics} from '../src/passage-acoustics.js';

const span=50.29197, s0=8, ds=span*Math.cos(Math.PI/6), dy=span/2;
const shaft={s0,s1:s0+ds,y0:0,y1:dy,lanes:[{x:-2.79,dir:1},{x:-4.05,dir:1},{x:-5.31,dir:-1}],
 duration:90,pitch:.37,d0:s0,d1:s0+span};
const unit=x=>Math.max(0,Math.min(1,x));
const profile={id:'portr',shaft,
 at:d=>d<shaft.d0?d:d<shaft.d1?s0+(d-s0)*ds/span:shaft.s1+d-shaft.d1,
 floor:s=>unit((s-s0)/ds)*dy};

test('escorted motion has a distinct local bed for each bank and the upper drive head grows physically closer',()=>{
 const start=porterField(profile,s0,0,0);
 const atBottom=porterField(profile,s0,-2.79,0,{stage:'ride',lane:0,dir:1});
 const mid=porterField(profile,s0+span*.5,-2.79,0,{stage:'ride',lane:0,dir:1,elapsed:45});
 const top=porterField(profile,shaft.d1,-2.79,0,{stage:'ride',lane:0,dir:1,elapsed:90});
 assert.equal(start.lanes.length,3);
 assert.deepEqual(start.lanes.map(x=>x.dir),[1,1,-1]);
 assert.ok(start.lanes.every(p=>p.body.pan<0));
 assert.ok(start.lanes[0].body.gain>start.lanes[2].body.gain);
 assert.equal(atBottom.lanes[0].ridden,true);
 assert.equal(mid.lanes[0].ridden,true);
 assert.ok(atBottom.lanes[0].lower.gain>mid.lanes[0].lower.gain*12);
 assert.ok(top.lanes[0].upper.gain>mid.lanes[0].upper.gain*12);
 assert.ok(top.motor.gain>mid.motor.gain*7);
 assert.ok(mid.motor.gain>0); // low residual along the inclined steel truss
 assert.ok(mid.lanes[0].body.gain>mid.lanes[2].body.gain*1.5);
 assert.ok(Math.abs(atBottom.treadHz-span/90/.37)<1e-6);
 for(const src of [atBottom,mid,top])assert.equal(src.treadHz,atBottom.treadHz);
});

test('turning at a landing reverses perspective but not machine power; no sound metadata outside Porter',()=>{
 const {d1}=shaft;
 const approaching=porterField(profile,d1,-5.31,0,{stage:'align',lane:2,dir:-1});
 const leaving=porterField(profile,d1,-5.31,Math.PI,{stage:'ride',lane:2,dir:-1});
 assert.equal(leaving.lanes[2].ridden,true);
 assert.equal(approaching.motor.gain,leaving.motor.gain);
 const visual=porterField({...profile,shaft:{...shaft,period:90/109}},d1,-5.31,Math.PI,null,37.134);
 assert.equal(visual.treadHz,109/90);
 assert.equal(visual.clock,37.134);
 assert.ok(Math.abs(approaching.motor.pan+leaving.motor.pan)<1e-9);
 assert.equal(porterField({...profile,id:'harsq'},10,0,0),null);
 assert.equal(porterField({...profile,shaft:null},10,0,0),null);
 assert.equal(porterField(profile,d1+42,0,0),null);
 const st={passage:{hall:{profile,length:d1+52},step:d1,x:-5.31,flight:{stage:'ride',lane:2,dir:-1}}};
 assert.equal(passageAcoustics(st).porter.lanes[2].ridden,true);
 const elsewhere={...st.passage,hall:{...st.passage.hall,profile:{...profile,id:'harsq'}}};
 assert.equal(passageAcoustics({passage:elsewhere}).porter,undefined);
});

test('the procedural graph is lazy, phase-continuous on the shaft, and releases all nodes on exit and dispose',()=>{
 const calls=[];
 const audioParam=()=>({value:null,setTargetAtTime(value,t,lag){this.value=value;calls.push([value,t,lag])}});
 const node=props=>({connect(){}, disconnect(){this.detached=true},...props});
 const inputs=[],buffers=[];
 const c={currentTime:0,
  createBufferSource(){const n=node({playbackRate:audioParam(),start(t,offset){this.starts=(this.starts??0)+1;this.offset=offset},
   stop(){this.stops=(this.stops??0)+1;}});inputs.push(n);return n},
  createGain:()=>node({gain:audioParam()}),
  createBiquadFilter:()=>node({frequency:audioParam(),Q:audioParam()}),
  createStereoPanner:()=>node({pan:audioParam()}),
  createBuffer(channels,frames,rate){const data=new Float32Array(frames),b={data,duration:frames/rate,channels,
   getChannelData:()=>data};buffers.push(b);return b}};
 const mix=createPorterSound(c,{});
 const field=porterField(profile,s0,-2.79,0,{stage:'ride',lane:0,dir:1});
 mix.update(null);
 mix.update(field,{muted:true});
 assert.equal(buffers.length,0);
 c.currentTime=1;mix.update(field);
 assert.equal(buffers.length,3);assert.equal(inputs.length,10);
 assert.ok(buffers.every(b=>b.channels===1&&b.duration===4&&b.data.every(Number.isFinite)));
 assert.ok(buffers.every(b=>b.data.some(v=>v!==0)));
 assert.ok(inputs.every(n=>n.starts===1&&n.offset>=0&&n.offset<4));
 assert.equal(new Set(inputs.map(x=>x.offset)).size,inputs.length);
 const cData=buffers[2].data,rate=16000,beats=[];
 for(let i=0;i<5;i++){
  const begin=Math.round(i*rate*.8);
  let peak=0,quiet=0;
  for(let n=0;n<rate*.8;n++){
   const v=Math.abs(cData[begin+n]);if(n<rate*.113)peak=Math.max(v,peak);else quiet=Math.max(v,quiet);
  }
  beats.push(peak);assert.ok(peak>.24&&quiet===0);
 }
 assert.ok(Math.max(...beats)/Math.min(...beats)<1.90);
 const point=calls.length;
 mix.update(field);
 assert.equal(calls.length,point,'stationary rider should not enqueue redundant automation');
 c.currentTime+=.5;
 mix.update(porterField(profile,s0+.5,-2.79,0,{stage:'enter',lane:0,dir:1}));
 assert.equal(inputs.length,10);
 mix.update(null);
 assert.equal(inputs.filter(n=>n.stops).length,0,'preserve a short audio decay');
 c.currentTime+=.65;mix.update(null);
 assert.ok(inputs.every(n=>n.stops===1&&n.detached));
 mix.update(field);
 assert.equal(buffers.length,3);assert.equal(inputs.length,20);
 mix.dispose();mix.dispose();
 assert.ok(inputs.every(n=>n.stops===1&&n.detached));
});
