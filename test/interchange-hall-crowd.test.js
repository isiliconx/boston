import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene,Group,Vector3} from 'three';
import {makeHallProfile} from '../src/interchange-hall-profile.js';
import {makeHallCrowdWalk,hallLanePoint,hallTreadY,createInterchangeCrowd} from '../src/interchange-hall-crowd.js';

const stop={name:'Park Street',parentId:'place-pktrm'};
const side=(route,direction,headsign)=>({path:{route,direction,headsign},stop});
const red=side('Red',0,'Braintree'),green=side('Green-E',0,'Heath Street'),east=side('Green-B',1,'Government Center');

test('each direction has one measured contact per stair tread in Park Street',()=>{
  for(const profile of [makeHallProfile(red,green),makeHallProfile(green,red),makeHallProfile(green,east)]){
    for(const dir of [-1,1]){
      const walker=makeHallCrowdWalk(profile,dir);
      const treads=walker.contacts.filter(c=>c.tread);
      assert.equal(treads.length,profile.n1+profile.n2);
      assert.equal(new Set(treads.map(t=>t.s.toFixed(3))).size,treads.length);
      for(const {p,s} of treads){
        assert.ok(Math.abs(p.y-hallTreadY(profile,s)-.0035)<1e-8);
      }
      assert.ok(walker.length>profile.length+10,'people walk across each end platform, not into a wall');
      for(const x of [.5,walker.length-.5]){
        const q=walker.sample(x,false);
        assert.ok(q.s>=-2.22&&q.s<=profile.limit+2.22,'ends stay behind the tactile strip');
        assert.ok(Math.abs(q.pos.x-profile.axes(q.s).x)>7.4);
      }
    }
  }
});

test('stance stays fixed in world space; swing stays out of risers and does not snap',()=>{
  for(const profile of [makeHallProfile(red,green),makeHallProfile(green,east)]){
    for(const dir of [-1,1]){
      const walker=makeHallCrowdWalk(profile,dir);
      let previous=null,landings=0,stairs=0;
      for(let d=.30;d<walker.length-.30;d+=.01){
        const f=walker.sample(d);
        const ground=f.soleGround[f.support];
        assert.ok(Math.abs(f.feet[f.support].y-ground)<1e-8,'support exactly follows the rendered tread');
        for(let i=0;i<2;i++)assert.ok(f.feet[i].y>=f.soleGround[i]-1e-8,'swing rises before crossing a nose');
        assert.ok(f.feet[1-f.support].y-f.soleGround[1-f.support]<.49);
        if(previous){
          if(previous.support===f.support)assert.ok(previous.feet[f.support].distanceTo(f.feet[f.support])<1e-8,'no support foot skating');
          for(let i=0;i<2;i++)assert.ok(previous.feet[i].distanceTo(f.feet[i])<.056,'no airborne teleports');
        }
        if(f.s>=0&&f.s<=profile.limit){
          const c=hallLanePoint(profile,f.s,0);
          assert.ok(Math.hypot(f.pos.x-c.x,f.pos.z-c.z)>walker.playerMargin+.35,'keeps player eye corridor clear');
          assert.ok(profile.hallWidth(f.s)-Math.abs(walker.lane)>.32,'actor fits between center and wall');
          assert.ok(profile.floor(f.s)+profile.headroom(f.s)-f.pos.y-1.88>.69,'headroom fits a tall rider');
          if(f.stair)stairs++;else landings++;
        }
        previous=f;
      }
      assert.ok(stairs>500&&landings>500);
    }
  }
});

test('hall crowd animates both actors, follows the simulation clock, and makes no actors on low/reduced',()=>{
  const path=makeHallProfile(red,green),scene=new Scene();
  const calls=[];
  const makeActor=()=>({
    root:new Group(),ready:true,animate(dt,opts){calls.push([dt,opts]);},dispose(){this.root.removeFromParent();}
  });
  for(const opts of [{quality:'low'},{quality:'high',reduced:true}]){
    const silent=createInterchangeCrowd({path,scene,makeActor,...opts});
    assert.equal(silent.people.length,0);
    silent.dispose();
  }
  const crowd=createInterchangeCrowd({path,scene,quality:'medium',makeActor});
  assert.equal(crowd.people.length,2);
  const stored=crowd.people.map(p=>p.actor.root.position.clone());
  const eye=new Vector3(0,2,-12);
  for(let i=0;i<20;i++)crowd.update({dt:.05,eye});
  assert.ok(calls.every(([,opts])=>opts.absoluteFeet.length===2));
  for(let i=0;i<2;i++){
    const p=crowd.people[i];
    assert.ok(p.actor.root.position.distanceTo(stored[i])>.40);
    assert.ok((p.actor.root.position.z-stored[i].z)*p.walk.dir<-.40);
  }
  const before=crowd.people.map(p=>p.distance);
  crowd.update({dt:.15,eye,reduced:true});
  assert.deepEqual(crowd.people.map(p=>p.distance),before);
  assert.ok(crowd.people.every(p=>!p.actor.root.visible));
  crowd.dispose();crowd.dispose();
  assert.equal(scene.getObjectByName('Transfer commuters'),undefined);
});
