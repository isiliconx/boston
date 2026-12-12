import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createFrame} from '../src/geometry.js';
import {tunnelSection,tunnelFamily} from '../src/station-tunnel.js';

const network=JSON.parse(await readFile(new URL('../data/network.json',import.meta.url)));
const samples={Red:[1.524,3.753],Orange:[1.4095,3.651],Blue:[1.4095,3.899],Green:[1.308,3.658]};
const pointIn=(poly,x,y)=>{
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [ax,ay]=poly[i],[bx,by]=poly[j];
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
  }
  return inside;
};

test('reference-derived bore families keep both fleet envelopes clear in all mapped tunnels',t=>{
  let checked=0;
  const seen=new Set(),misses=[];
  for(const path of network.paths){
    const frame=createFrame(path),kind=path.route.split('-')[0],sz=samples[kind];
    if(!sz)continue;
    const [w,h]=sz;
    for(const s of path.sections)if(s.type==='tunnel'){
      for(let d=s.start+.04;d<s.end;d+=9.17){
        const p=frame(d), family=tunnelFamily(frame,path.route,d),arcs=tunnelSection(frame,path.route,d);
        seen.add(family);
        assert.ok(arcs.every(a=>a.every(row=>row.every(Number.isFinite))));
        for(const center of [0,-p.spacing]){
          const edges=[[center-w-.026,.48],[center+w+.026,.48],[center-w-.026,h],
            [center+w+.026,h],[center,0],...(kind==='Green'?[[center-.61,4.72],[center+.61,4.72]]:[])];
          for(const [x,y]of edges){
            checked++;
            if(!arcs.some(a=>pointIn(a,x,y)))misses.push({route:path.route,id:path.id,family,d,x,y});
          }
        }
      }
    }
  }
  t.diagnostic(`${checked} structural envelope points across ${seen.size} modeled bore families`);
  assert.ok(checked>150000,checked);
  assert.ok(seen.has('cambridge')&&seen.has('harbor')&&seen.has('tremont')&&seen.has('orangecut'));
  assert.deepEqual(misses.slice(0,10),[]);
});
