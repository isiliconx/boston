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
      assert.ok(!nav.sample(nav.walkEnd+1).inBounds);
      assert.equal(nav.sample(nav.end+1).inBounds,!!nav.mini);
      assert.equal(nav.walkEnd>nav.end,route==='Mattapan'&&!['Ashmont','Valley Road'].includes(stop.name));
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

test('PCC boarding rises beyond six stops, not in front of the doors or at the Ashmont lift',()=>{
 let ramps=0,carts=0,low=0;
 for(const path of network.paths.filter(p=>p.route==='Mattapan')){
  const frame=createFrame(path);
  for(const stop of path.stops){
   const nav=platformNavigation({route:path.route,stop,type:sectionAt(path,stop.d).type,frame});
   const middle=stop.d+nav.length*.23,k=nav.sample(middle);
   for(const dx of [.42,1.4])assert.equal(nav.floorAt(middle,k.edge+k.side*dx),.22);
   const cart=nav.obstructions.find(o=>o.kind==='boarding lift');
   assert.equal(!!cart,stop.name==='Ashmont');
   if(cart){
    carts++;
    assert.ok(!nav.canStand((cart.minD+cart.maxD)/2,(cart.minX+cart.maxX)/2));
    assert.equal(nav.mini,null);
   }else if(stop.name==='Valley Road'){
    low++;
    assert.equal(nav.mini,null);
   }else{
    ramps++;
    const mini=nav.mini;
    for(const [d,y]of [[nav.end,.22],[(mini.toe+mini.high)/2,.50],[(mini.high+mini.tip)/2,.78]]){
     const q=nav.sample(d);
     assert.ok(Math.abs(nav.floorAt(d,q.edge+q.side*.42)-y)<.0001,stop.id);
     assert.equal(nav.canStand(d,q.edge+q.side*.58),true);
    }
    assert.equal(nav.canStand(mini.high,nav.sample(mini.high).back+.12),false);
   }
  }
 }
 assert.deepEqual([ramps,carts,low],[12,2,2]);
});
