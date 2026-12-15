import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {createStation,platformHalfLength,platformNavigation} from '../src/station.js';
import {gaugeEnvelope,profile} from '../src/station-profiles.js';
import {annexHeight,annexSill,planArchitecture,solidIntervals,STATION_ARCHITECTURE} from '../src/station-annexes.js';
import {platformSpecs} from '../src/station-navigation.js';
import {maker} from '../src/station-geometry.js';
import {surfaceFrameExtents,surfaceStationFrame,surfaceSurroundings} from '../src/station-surface-frame.js';
import {shelterForDeck,streetPlatformLayout} from '../src/station-street-layout.js';
import {streetDeckFittings,streetRearBarrier,streetStationKit} from '../src/station-street-kit.js';
import {BODY,ROAD_CROSSING_Y,Traveler,doorways,playerCrossingPath} from '../src/walking.js';
import {FLEET} from '../src/trainSpec.js';

const read=k=>JSON.parse(readFileSync(new URL('../data/'+k+'.json',import.meta.url)));
const {paths}=read('network'),terrain=read('city-terrain'),alignment=read('transit-rail');
const ctx=()=>new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),
  measureText:()=>({width:120})},{get:(target,key)=>target[key]??(()=>{})});
const fit=(p,direction)=>p.direction===direction&&p.stops.find(s=>profile(p.route,s,'tunnel',p.direction,p.headsign).architecture);

test('retained scenic annexes keep their depth; real passages replace the old faux access',t=>{
  const old=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx()})};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
  const seen=new Set();
  let rays=0,floors=0,plans=0,masked=0,accesses=0;
  for(const key of Object.keys(STATION_ARCHITECTURE))for(const dir of [0,1]){
    const original=paths.find(p=>fit(p,dir)&&p.stops.some(s=>profile(p.route,s,'tunnel',p.direction,p.headsign).architecture===key));
    if(!original)continue;
    const frame=createMetricFrame(original,terrain,alignment),{path}=frame,route=path.route;
    const stop=path.stops.find(s=>profile(route,s,'tunnel',dir,path.headsign).architecture===key);
    const type=sectionAt(path,stop.d).type;
    assert.equal(type,'tunnel',original.id+' '+key);
    const spec=profile(route,stop,type,dir,path.headsign),{edge,height}=gaugeEnvelope(route),y=spec.height??height;
    const roof=Math.max(spec.roof??5.65,5.37);
    const {platforms,walls}=platformSpecs(frame,stop.d,edge,stop.side??1,spec,route);
    const half=platformHalfLength(route,stop),args=[key,stop.d-half,stop.d+half,platforms,walls,frame.spacing,dir];
    const ctx={route,stop,frame,type,direction:dir,headsign:path.headsign,quality:'medium'};
    const station=createStation(ctx),nav=platformNavigation(ctx),mesh=station.group;
    const baseline=planArchitecture(...args),plan=planArchitecture(...args,nav.portals);
    for(const a of baseline.bays){
      const still=plan.bays.some(x=>x.center===a.center&&x.kind===a.kind);
      if(still)continue;
      const portals=(nav.portals??[]).filter(q=>q.side===a.side);
      assert.ok(portals.some(q=>q.face===0&&Math.abs(q.d-a.center)<(a.end-a.start+q.width)*.5+.57)||
        ['stairs','escalators','porter'].includes(a.kind)&&portals.some(q=>['steps','ramp'].includes(q.kind))||
        ['lobby','cambridge'].includes(a.kind)&&portals.some(q=>q.key.startsWith('gate/')),'only a real threshold masks scenery');
      masked++;
    }
    for(const portal of nav.portals??[]){
      if(portal.face!==0)continue;
      assert.ok(!plan.bays.some(a=>a.side===portal.side&&Math.abs(portal.d-a.center)<.5*(a.end-a.start+portal.width)),
        'no scenic window behind the walkable rear threshold');
      accesses++;
    }
    mesh.updateMatrixWorld(true);
    const bounds=new Box3().setFromObject(mesh),count=mesh.children.filter(x=>x.isMesh).length;
    assert.ok([...bounds.min,...bounds.max].every(Number.isFinite)&&count<120,`${key} drawable budget ${count}`);
    assert.equal(mesh.userData.architecture.key,key);
    assert.equal(mesh.userData.architecture.bays.length,plan.bays.length);
    assert.equal(mesh.children.filter(x=>x.isRectAreaLight).length,2,'no new real-time lights');
    seen.add(key);plans++;
    for(const a of plan.bays){
      const d=a.center,s=frame.spacing(d),wx=a.wallAt(d,s);
      const wall=walls(d,s)[a.side===1?1:0];
      assert.ok(Math.abs(Math.abs(wx-wall)-.04)<1e-9,'annex only starts beyond the shell boundary');
      assert.ok(a.depth>=4&&a.width>=5);
      assert.ok(a.viewOnly?a.kind!=='heritage':true);
      const sill=annexSill(a,y),h=annexHeight(y,roof);
      assert.ok(h-sill>1.35);
      const sample=(d,x,y)=>new Vector3(x,y,0).applyQuaternion(frame(d).quaternion).add(frame(d).position);
      let seenGlass=false,seenSpace=false;
      for(const j of [-a.width*.27,-a.width*.16,-.17,.24,a.width*.28]){
        const at=d+j,xx=a.wallAt(at,frame.spacing(at));
        const dir=new Vector3(a.side,0,0).applyQuaternion(frame(at).quaternion);
        const from=sample(at,xx-a.side*.22,sill+(h-sill)*.60);
        const hits=new Raycaster(from,dir,.002,a.depth+.37).intersectObject(mesh,true);
        seenGlass ||= hits.some(hit=>hit.distance<.58&&hit.object.material?.transparent);
        seenSpace ||= hits.some(hit=>hit.distance>1.6&&!hit.object.material?.transparent);
        rays++;
      }
      assert.ok(seenGlass&&seenSpace,`${key}/${dir} has a lit depth beyond its visual boundary`);
      for(const side of nav.sides){
        const deck=nav.sample(d,side),x=deck.edge+(deck.back-deck.edge)*.44;
        const q=nav.clamp(d,x,{side,radius:.19});
        const from=sample(q.d,q.x,q.y+.18),down=new Vector3(0,-1,0).applyQuaternion(frame(q.d).quaternion);
        const r=new Raycaster(from,down,.002,.27).intersectObject(mesh,true)[0];
        assert.ok(r&&Math.abs(r.distance-.18)<.031,key+' actual floor unchanged');
        floors++;
      }
    }
    station.dispose();
  }
  assert.equal(seen.size,Object.keys(STATION_ARCHITECTURE).length);
  assert.ok(plans>=41&&rays>=30&&floors>=6&&masked>=15&&accesses>=20);
  t.diagnostic(`${plans} direction variants, ${masked} redundant bays masked, ${accesses} tested real rear thresholds, ${rays} retained bay sightlines and ${floors} walkable-floor rays`);
});

test('solid wall complements are sorted and do not fill the window apertures',()=>{
  assert.deepEqual(solidIntervals(-7,31,[{start:21,end:25},{start:1,end:7},{start:5,end:12}]),[[-7,1],[12,21],[25,31]]);
});

test('surface backdrops distinguish canopy sites without intruding into cabs, wire envelope or passenger deck',t=>{
  const old=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx()})};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
  const seen=new Set(),forms=new Set(),canopyMisses=[];
  let checked=0,rays=0;
  for(const native of paths){
    const parts=native.stops.filter(stop=>{
      const type=sectionAt(native,stop.d).type;
      return (type==='surface'||type==='viaduct')&&
        !seen.has((stop.parentId??stop.id)+'/'+native.direction);
    });
    if(!parts.length)continue;
    const frame=createMetricFrame(native,terrain,alignment),{path}=frame,route=path.route;
    for(const s of parts){
      const key=(s.parentId??s.id)+'/'+native.direction;
      if(seen.has(key))continue;
      const stop=path.stops.find(t=>t.id===s.id),type=sectionAt(path,stop.d).type;
      const p=profile(route,stop,type,path.direction,path.headsign),record=surfaceStationFrame(route,stop);
      if(!record){
        if(p.kind==='canopy'&&!p.outdoorPaving)canopyMisses.push(path.id+' '+stop.name);
        continue;
      }
      const {edge,height}=gaugeEnvelope(route),y=p.height??height,
        {platforms}=platformSpecs(frame,stop.d,edge,stop.side??1,p,route);
      const half=platformHalfLength(route,stop),begin=stop.d-half,end=stop.d+half;
      const b=maker(frame,frame(stop.d).position);b.frameAt.curve=frame.curve;
      const receipt=surfaceSurroundings(b,route,p,stop,platforms,begin,end,y,'medium'),a=b.finalize();
      assert.equal(receipt.form,record.form);
      assert.ok(receipt.sceneryOnly&&a.group.children.some(x=>x.material?.userData?.surfaceArchitecture===record.form));
      a.group.updateMatrixWorld(true);forms.add(record.form);seen.add(key);checked++;
      const sample=(d,x,y)=>new Vector3(x,y,0).applyQuaternion(frame(d).quaternion).add(frame(d).position);
      if(p.trolleyTerminal){
       // Two short glazed shelters, not a headhouse punched through by a
       // rectangular passage. Verify the aisle on both operating paths.
       for(const dd of [-1.45,0,1.45]){
        const d=receipt.center+dd,s=frame(d).spacing,x=surfaceFrameExtents(platforms,d,s)[1];
        const toBus=sample(d,x+2.75,y+1.52).sub(sample(d,x,y+1.52)).normalize();
        assert.equal(new Raycaster(sample(d,x,y+1.52),toBus,.002,3.45).intersectObject(a.group,true).length,0);
       }
      }
      for(const offset of [-9,-.26,0,.19,7.4]){
        const d=receipt.center+offset,f=frame(d),s=f.spacing;
        const [min,max]=surfaceFrameExtents(platforms,d,s),up=new Vector3(0,1,0).applyQuaternion(f.quaternion);
        for(const x of [0,-s])for(const dx of [-.38,0,.38]){
          const r=new Raycaster(sample(d,x+dx,.14),up,.003,6.01).intersectObject(a.group,true);
          assert.equal(r.length,0,`${stop.name} must leave running/catenary volume clear`);
          rays++;
        }
        for(const deck of platforms.filter(a=>!a.opposite)){
          const x=(deck.edge(d,s)+deck.back(d,s))*.5,up=new Vector3(0,1,0).applyQuaternion(f.quaternion);
          assert.ok(x>min&&x<max);
          const r=new Raycaster(sample(d,x,y+.13),up,.004,1.96).intersectObject(a.group,true);
          assert.equal(r.length,0,`${stop.name} must leave a pedestrian head-height volume clear`);
          rays++;
        }
      }
      a.dispose();
    }
  }
  assert.deepEqual(canopyMisses,[]);
  assert.ok(checked>=43&&forms.size>=10);
  t.diagnostic(`${checked} directional station views; ${forms.size} exterior forms; ${rays} train/wire/deck rays`);
});

test('street equipment is directionally applied, and Back of the Hill is bare on the sidewalk side',t=>{
 const old=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx()})};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 const seen=new Set();
 for(const n of paths.filter(p=>/^Green-[BCE]$/.test(p.route))){
   const matching=n.stops.filter(s=>sectionAt(n,s.d).type==='street'&&streetStationKit(n.route,s)&&
     !seen.has(n.route+'/'+s.id));
   if(!matching.length)continue;
   const frame=createMetricFrame(n,terrain,alignment),path=frame.path;
   for(const native of matching){
     const stop=path.stops.find(s=>s.id===native.id),spec=profile(path.route,stop,'street',path.direction,path.headsign);
     const opt={route:path.route,stop,type:'street',frame,direction:path.direction,headsign:path.headsign};
     const nav=platformNavigation(opt),station=createStation(opt);
     assert.equal(station.group.userData.streetArchitecture,streetStationKit(path.route,stop).form);
     assert.ok(station.group.children.filter(x=>x.isMesh).length<94);
     if(stop.name==='Back of the Hill'){
       assert.equal(spec.shelter,'none');
       assert.ok(!nav.obstructions.some(o=>o.kind.startsWith('shelter')));
       assert.equal(station.group.children.filter(x=>x.material?.userData?.streetArchitecture==='curbPole').length,1);
       assert.deepEqual(nav.sides,[stop.side]);
       for(const offset of [-12,0,12])for(const side of nav.sides){
         const q=nav.sample(stop.d+offset,side);
         assert.ok(q.street&&Math.abs(q.edge)>=5.15&&q.floor===.104);
       }
       const p=FLEET.type8,train={cars:[{profile:p,length:p.length}],total:p.length};
       assert.ok(doorways({train,d:stop.d,nav,side:stop.side}).length>0);
     }
     seen.add(n.route+'/'+native.id);station.dispose();
   }
 }
 assert.ok(seen.size>=35);
 t.diagnostic(`${seen.size} directional street equipment views`);
});

test('Commonwealth and Beacon street profiles vary without changing their boarding surfaces',t=>{
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>ctx()})};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  const seen=new Set(),bareBoth=/^(Sutherland Road|Chiswick Road|Chestnut Hill Avenue|South Street)$/;
  const bareOutbound=/^(Blandford Street|Packard's Corner|Griggs Street|Allston Street|Warren Street)$/;
  let rays=0,doors=0;
  for(const original of paths.filter(p=>/^Green-[BC]$/.test(p.route))){
    const matches=original.stops.filter(stop=>streetPlatformLayout(original.route,stop)&&!seen.has(original.route+'/'+stop.id));
    if(!matches.length)continue;
    const frame=createMetricFrame(original,terrain,alignment),{path}=frame,direction=path.direction;
    for(const native of matches){
      const stop=path.stops.find(s=>s.id===native.id),{route}=path,type=sectionAt(path,stop.d).type;
      const p=profile(route,stop,type,direction,path.headsign);
      assert.ok(p.streetLayout,stop.name);
      const nav=platformNavigation({route,stop,type,frame});
      const {edge,height}=gaugeEnvelope(route),{platforms}=platformSpecs(frame,stop.d,edge,stop.side,p,route);
      const baseline=platformSpecs(frame,stop.d,edge,stop.side,{...p,streetLayout:null},route).platforms;
      const b=maker(frame,frame(stop.d).position);
      const half=platformHalfLength(route,stop),begin=stop.d-half;
      for(const deck of platforms){
        const use=shelterForDeck(p,deck,direction),facing=deck.opposite?1-direction:direction;
        if(route==='Green-B'&&bareBoth.test(stop.name))assert.equal(use,'none',stop.name);
        if(route==='Green-B'&&bareOutbound.test(stop.name))assert.equal(use,facing===0?'none':'small',stop.name);
        assert.equal(nav.obstructions.some(o=>o.opposite===!!deck.opposite&&o.side===deck.side&&o.kind==='shelter back'),use==='small');
        if(p.streetLayout.shelterBench===false)assert.ok(!nav.obstructions.some(o=>o.kind==='shelter bench'));
        streetRearBarrier(b,p.streetLayout,deck,begin,stop.d+half,height,direction);
        streetDeckFittings(b,p.streetLayout,deck,begin,stop.d+half,height,direction,'high');
      }
      const r=b.finalize();r.group.updateMatrixWorld(true);
      for(const [i,deck] of platforms.entries())for(let offset=-half+1.1;offset<half-1;offset+=1.37){
        const d=stop.d+offset,f=frame(d),spacing=f.spacing,back=deck.back(d,spacing),front=deck.edge(d,spacing);
        assert.deepEqual([front,back],[baseline[i].edge(d,spacing),baseline[i].back(d,spacing)]);
        const navSide=deck.opposite?'opposite':deck.side;
        assert.equal(nav.sample(d,navSide).floor,height);
        // Mid-walk and close-to-rear skin must remain clear of the fittings.
        const up=new Vector3(0,1,0).applyQuaternion(f.quaternion);
        for(const x of [front+deck.side*.58,(front+back)/2,back-deck.side*.285]){
          const ray=new Raycaster(frame.point(d,x,height+.092),up,.004,1.92);
          assert.equal(ray.intersectObject(r.group,true).length,0,stop.name+' '+offset+' '+x);rays++;
        }
      }
      const car=FLEET.type8,train={cars:[{profile:car,length:car.length}],total:car.length};
      assert.ok(doorways({train,d:stop.d,nav,side:stop.side,door:1,valid:true}).length>0,stop.name);
      doors++;seen.add(route+'/'+stop.id);r.dispose();
    }
  }
  assert.equal(seen.size,38);
  for(const id of ['70144','70145'])assert.ok(seen.has('Green-B/'+id));
  t.diagnostic(`${rays} clearance rays across ${seen.size} direction/stop pairs; ${doors} boards`);
});

test('Mission Park and Back of the Hill use a real street crossing both ways in every available Green E pattern',t=>{
  const done=(a,kind)=>{
    for(let i=0;i<1800;i++){
      const e=a.go(.025,{}).outcome;
      if(e){assert.equal(e.kind,kind);a.accept(e);return;}
    }
    assert.fail('Doorway movement never completed');
  };
  let cases=0;
  for(const native of paths.filter(p=>p.route==='Green-E'&&p.stops.some(s=>s.name==='Mission Park'))){
    const frame=createMetricFrame(native,terrain,alignment),{path}=frame;
    for(const stop of path.stops.filter(s=>s.name==='Mission Park'||s.name==='Back of the Hill')){
      const type=sectionAt(path,stop.d).type, nav=platformNavigation({route:path.route,stop,frame,type});
      const q=nav.sample(stop.d,stop.side),pavement=profile(path.route,stop,type,path.direction,path.headsign).curbApron;
      assert.ok(Math.abs(q.width-2.7)<1e-7,'waiting pad width unchanged');
      if(stop.name==='Mission Park'){
        assert.equal(pavement,1.23,'rear visual seam only');
        assert.ok(!nav.canStand(stop.d,q.back+stop.side*.56,{side:stop.side,radius:BODY}),'visual apron is not a free walking surface');
      }
      for(const id of ['type7','type8','type9']){
        const p=FLEET[id],cars=Array.from({length:p.cars},()=>({profile:p,length:p.length}));
        const train={cars,total:p.cars*p.length,passenger:{z:1.8}};
        const state={train,stop,d:stop.d,nav,side:stop.side,door:1,valid:true,speed:0,source:'own'};
        const door=doorways(state).find(d=>d.car===0&&d.street);
        assert.ok(door,native.id+' '+stop.name+' '+id);
        const car={train,d:stop.d,x:door.x,z:door.z,car:door.car,place:'car'},land={...door.landing,place:'platform'};
        const trajectory=playerCrossingPath(state,door,car,land);
        const road=trajectory.points.filter(v=>v.surface==='road'),curb=trajectory.points.find(v=>v.surface==='curb');
        assert.equal(road.length,2);
        assert.ok(road.every(v=>Math.abs(v.y-ROAD_CROSSING_Y)<.007));
        assert.ok(Math.abs(road[0].x-road[1].x)>2.7);
        assert.ok(curb.y>.091&&curb.y<.14);
        assert.ok(nav.canStand(land.d,land.x,{side:stop.side,radius:BODY}));
        const a=new Traveler();
        a.stand(train,0,0,door.z0);a.sync(state);
        assert.equal(a.interact(),'crossing');done(a,'alight');
        assert.ok(a.outside&&nav.canStand(a.d,a.x,{side:stop.side,radius:BODY}));
        a.sync({...state,door:0,valid:false});
        for(let i=0;i<48;i++)a.move(-stop.side*.08,0);
        assert.ok(nav.canStand(a.d,a.x,{side:stop.side,radius:BODY}),'closed train does not permit road freewalk');
        a.sync(state);assert.equal(a.interact(),'crossing');done(a,'board');
        assert.equal(a.location,'car');
        cases++;
      }
    }
  }
  assert.equal(cases,30);
  t.diagnostic(`${cases} curb/route/fleet combinations alighted and boarded without free walking into traffic`);
});
