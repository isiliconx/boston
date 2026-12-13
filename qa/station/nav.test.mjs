import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFrame,sectionAt} from '../../src/geometry.js';
import {platformNavigation,platformHalfLength} from '../../src/station.js';
const network=JSON.parse(readFileSync(new URL('../../data/network.json',import.meta.url)));

test('primary and opposite platform envelopes at every station pattern',()=>{
  let stations=0, points=0, unavailable=0;
  for(const path of network.paths) {
    const frame=createFrame(path);
    for(const stop of path.stops){
      const route=path.route,type=sectionAt(path,stop.d).type;
      const nav=platformNavigation({route,stop,type,frame});
      assert.ok(nav,stop.name);
      assert.equal(nav.end,stop.d+platformHalfLength(route,stop));
      const active=nav.sample(stop.d);
      assert.ok(active?.inBounds,stop.name);
      assert.ok(active.width>.84,stop.name+' valid cross section');
      assert.ok(active.floor>=0&&active.floor<=1.36,stop.name+' step');
      assert.equal(active.edge/Math.abs(active.edge),nav.preferredSide);
      assert.equal(nav.canStand(stop.d,0),false,'never stand on running centerline');
      assert.ok(!nav.sample(nav.end+1).inBounds);
      assert.ok(nav.obstructions.every(q=>q.minX<=q.maxX&&q.minD<=q.maxD));
      const other=nav.sample(stop.d,'opposite');
      if(other){assert.equal(other.side,-1);assert.ok(other.opposite&&other.maxX<-frame.spacing(stop.d));}
      for(const side of nav.sides){
        for(let d=nav.start+.24;d<nav.end-.24;d+=1.28){
          const info=nav.sample(d,side), options={side,radius:.22};
          const a=nav.clamp(d,(info.edge+info.back)*.5,options);
          if(!a){unavailable++;continue;}
          assert.ok(nav.canStand(a.d,a.x,options),`${stop.name} clamp result must permit standing`);
          assert.ok(Math.abs(a.d-d)<2.6);
          assert.equal(a.y,nav.floorAt(a.d,a.x,side));
          points++;
        }
      }
      stations++;
    }
  }
  assert.ok(stations>500);
  assert.ok(unavailable/points<.006,`Too many blocked sections: ${unavailable}/${points}`);
  console.log(JSON.stringify({stations,points,unavailable}));
});

test('Mattapan stepped and accessible platforms distinguish physical floor at x',()=>{
 const route='Mattapan',path=network.paths.find(x=>x.route===route),stop=path.stops.find(s=>s.name==='Ashmont');
 const nav=platformNavigation({route,stop,type:'surface',frame:createFrame(path)});
 const middle=stop.d+nav.length*.23;
 const k=nav.sample(middle);
 assert.ok(Math.abs(nav.floorAt(middle,k.edge+k.side*.42)-.78)<.001);
 assert.ok(Math.abs(nav.floorAt(middle,k.edge+k.side*1.4)-.22)<.001);
 assert.ok(Math.abs(nav.floorAt(middle-2.7,k.edge+k.side*.42)-(.22+.56*(1-.9/2.6)))<.01);
});
