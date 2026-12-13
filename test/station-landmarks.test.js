import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {createFrame,sectionAt} from '../src/geometry.js';
import {createStation,platformNavigation} from '../src/station.js';
import {stationIrradiance} from '../src/station-irradiance.js';
import {profile,gaugeEnvelope} from '../src/station-profiles.js';

const network=JSON.parse(fs.readFileSync(new URL('../data/network.json',import.meta.url)));
const noop=()=>{};
const context=()=>new Proxy({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}),
  createLinearGradient:()=>({addColorStop:noop}),
  measureText:()=>({width:120})
},{get:(obj,k)=>obj[k]??noop});

test('station practical field follows actual fixture position, direction and temperature',()=>{
  const {practical,active}=stationIrradiance('kendall');
  const unlit=active(0,1,0);
  practical(0,3.8,0,.72,2.28,{warm:true});
  const lit=active(0,1,0), distant=active(0,1,14.8);
  assert.ok(lit[0]>unlit[0]+.24);
  assert.ok(lit[0]>lit[2]);
  assert.ok(lit[1]>.74);
  assert.ok(distant[0]<lit[0]-.15);
  const a=stationIrradiance('kendall');a.practical(4.3,4.2,2,.21,1.4,{wallSide:1});
  const correct=a.active(4.9,3.75,2,{role:'wall',side:1});
  const reverse=a.active(3.7,3.75,2,{role:'wall',side:-1});
  assert.ok(correct[0]>.15+reverse[0]);
});

test('landmark build variants clear actual cab and platform walking space',t=>{
  const old=globalThis.document;
  globalThis.document={createElement:()=>{const c=context();return {width:0,height:0,getContext:()=>c}}};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
  let n=0,stood=0,cabs=0;
  for(const [route,name] of [['Red','Kendall/MIT'],['Red','Harvard'],['Blue','Aquarium'],['Green-B','Park Street']])for(const dir of [0,1])for(const quality of ['low','medium','high']){
    const path=network.paths.find(x=>x.route===route&&x.direction===dir&&x.stops.some(y=>y.name===name));
    const stop=path.stops.find(s=>s.name===name),frame=createFrame(path),type=sectionAt(path,stop.d).type;
    assert.equal(type,'tunnel',name);
    const o={route,stop,frame,type,quality,direction:dir,headsign:path.headsign};
    const station=createStation(o),nav=platformNavigation(o);
    station.update({d:stop.d+23.25,hour:14.15});
    const {group}=station;group.updateMatrixWorld(true);
    const p=profile(route,stop,type,dir,path.headsign);
    const bounds=new T.Box3().setFromObject(group),drawables=group.children.filter(c=>c.isMesh).length;
    assert.ok([...bounds.min,...bounds.max].every(Number.isFinite)&&drawables<105,name+' station-local geometry budget '+drawables);
    const expected=quality==='low'?0:quality==='medium'?2:3;
    assert.equal(group.children.filter(c=>c.isRectAreaLight).length,expected);
    for(let d=nav.start+.45;d<nav.end-.4;d+=3.164){
      const f=frame(d),at=(x,y)=>new T.Vector3(x,y,0).applyQuaternion(f.quaternion).add(f.position);
      for(const side of nav.sides){
        const a=nav.sample(d,side);
        const walk=nav.clamp(d,a.edge+side*Math.min(a.width*.37,1.35),{side,radius:.19});
        const g=frame(walk.d);
        const origin=new T.Vector3(walk.x,walk.y+.18,0).applyQuaternion(g.quaternion).add(g.position);
        const down=new T.Vector3(0,-1,0).applyQuaternion(g.quaternion);
        const floor=new T.Raycaster(origin,down,.002,.27).intersectObject(group,true)[0];
        assert.ok(floor&&Math.abs(floor.distance-.18)<.032,[name,dir,quality,'walk',walk.d,walk.x].join(' '));
        stood++;
      }
      const H=route.startsWith('Green')?3.62:route==='Blue'?3.90:3.76;
      for(const center of p.single?[0]:[0,-f.spacing])for(const [dy,k] of [[.95,.89],[2.61,.90],[H-.21,.79]])for(const s of [-1,1]){
        const toward=new T.Vector3(s,0,0).applyQuaternion(f.quaternion);
        const R=new T.Raycaster(at(center,dy),toward,.001,gaugeEnvelope(route).edge*k);
        const hit=R.intersectObject(group,true)[0];
        assert.ok(!hit, [name,dir,quality,d-stop.d,center,s,dy,hit?.distance,hit?.object.material.color?.getHexString()].join(' '));
        cabs++;
      }
    }
    station.dispose();n++;
  }
  t.diagnostic([n,'station/track variants,',stood,'walking floor rays,',cabs,'cab-envelope rays'].join(' '));
});
