import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createStation,createTunnel,stationHalfLength,platformHalfLength,platformNavigation} from '../../src/station.js';
import {createFrame,sectionAt} from '../../src/geometry.js';
import {profile} from '../../src/station-profiles.js';
import {RailScene} from '../../src/railworks.js';
import {createTrain} from '../../src/train.js';
import {prepareLayers} from '../../src/materials.js';
await prepareLayers();

const network=await fetch('../../data/network.json').then(r=>r.json());
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(window.innerWidth,window.innerHeight,false);
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.17;
renderer.outputColorSpace=T.SRGBColorSpace;
document.body.prepend(renderer.domElement);
const pmr=new T.PMREMGenerator(renderer), env=pmr.fromScene(new RoomEnvironment(),.028).texture;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(69,innerWidth/innerHeight,.035,510);
let clean=()=>{};
let count=(r)=> Object.values(r).reduce((a,b)=>a+b,0);
function rail(frame,from,to,offset){
  const geo=new T.BufferGeometry();
  const points=[],flat=[];
  const dxs=[-.718,.718];
  for(const off of dxs){
    const fs=d=>{const v=frame(d), x=offset?(v.spacing??4.35)*offset:0;return [v.position,v.quaternion,x]};
    for(let j=from;j<to; j+=.61) {
      const [base,q,k]=fs(j),[next,q2,k2]=fs(Math.min(j+.61,to));
      for(const h of [.074,-.074]){
        const p0=new T.Vector3(k+off+h,0,0).applyQuaternion(q).add(base),p1=new T.Vector3(k+off-h,0,0).applyQuaternion(q).add(base);
        const p2=new T.Vector3(k2+off+h,0,0).applyQuaternion(q2).add(next),p3=new T.Vector3(k2+off-h,0,0).applyQuaternion(q2).add(next);
        points.push(p0,p1,p2,p3,p2,p1);
      }
    }
  }
  for(const p of points)flat.push(p.x,p.y,p.z);
  geo.setAttribute('position',new T.Float32BufferAttribute(flat,3));geo.computeVertexNormals();
  const ob=new T.Mesh(geo,new T.MeshStandardMaterial({color:'#8f8982',metalness:.75,roughness:.17,emissive:'#66514a',emissiveIntensity:.2,side:T.DoubleSide}));
  scene.add(ob);return ob;
}
const normalize=s=>s.toLowerCase().replace(/[^a-z\d]/g,'');
export function show({route='Red',name='Kendall/MIT',dir=0,view='cab',night=0,quality='high',pathId,integrated=false,cleanPlate=false,lightProxy=true,atFraction,patchLook=0}={}){
   clean(); scene.clear();
   const path=network.paths.find(p=>p.id===pathId&&p.stops.some(s=>normalize(s.name)===normalize(name))) ??
     network.paths.find(p=>p.route===route&&p.direction===dir&&p.stops.some(s=>normalize(s.name)===normalize(name)));
   if(!path)throw new Error('No stop in QA: '+[route,name,dir]);
   const stop=path.stops.find(s=>normalize(s.name)===normalize(name)),frame=createFrame(path);
   const d=stop.d,type=sectionAt(path,d).type,inside=type==='tunnel';
   const out=createStation({route,stop,type,frame,direction:path.direction,headsign:path.headsign,quality});
   out.update({night});
   const half=stationHalfLength(route,stop),hl=platformHalfLength(route,stop);
   if(!integrated)scene.add(out.group);
   const bg=inside?'#151717':night?'#0c1730':'#a9cede';
   scene.background=new T.Color(bg);scene.fog=new T.Fog(bg,inside?56:95,inside?230:435);
   scene.environment=env;
   scene.environmentIntensity=inside?.1:night?.17:.77;
   const amb=new T.HemisphereLight(inside?'#b9d1dd':night?'#6487ce':'#e6f2fd',inside?'#756558':night?'#33292a':'#a4ad94',inside?.76:night?.40:2.15);
   scene.add(amb);
   if(!inside){
      const ground=new T.Mesh(new T.PlaneGeometry(540,490),new T.MeshStandardMaterial({color:night?'#31413f':'#626952',roughness:.89}));
      ground.position.copy(frame(d).position);ground.position.y=-.63;ground.rotation.x=-Math.PI*.5;scene.add(ground);
      const sun=new T.DirectionalLight(night?'#89b7ee':'#fff4de',night?.28:3.0);
      sun.position.copy(frame(d).position).add(new T.Vector3(1,9,2));scene.add(sun);
   }
   const nearby=[];
   if(inside&&!integrated){
     nearby.push(createTunnel({route,start:d-half-75,end:d-half,frame}),createTunnel({route,start:d+half,end:d+half+75,frame}));
     for(const t of nearby)scene.add(t.group);
   }
   const rr=integrated?[]:[rail(frame,d-half-80,d+half+80,0),rail(frame,d-half-80,d+half+80,-1)];
   const at=(offset,along,height)=>{
     const f=frame(d+along);
     return new T.Vector3(offset,height,0).applyQuaternion(f.quaternion).add(f.position);
   };
   let side=stop.side<0?-1:1;
   const isLight=route.startsWith('Green')||route==='Mattapan';
   let eyeHeight=isLight?1.88:2.46;
   if(view==='walk'||view==='wall'){
     const nav=platformNavigation({route,stop,type,frame});
     const going=Number.isFinite(atFraction)?hl*atFraction:view==='walk'?-hl*.24:hl*.047;
     const q=nav.sample(d+going,side);
     const aim=view==='wall'?q.back:q.edge+side*.37;
     const x0=nav.clamp(d+going,q.edge+side*(view==='wall'?1.33:.79),{side,radius:.22});
     camera.position.copy(at(x0.x,x0.d-d,x0.y+1.67));
     camera.lookAt(at(aim+side*patchLook,going+(view==='wall'?1.4:24),x0.y+(view==='wall'?1.56:1.39)));
   }else if(view==='collar'){
     camera.position.copy(at(side*3.33,-hl+1.09,2.97));
     camera.lookAt(at(-1.15,-hl+16.1,3.28));
   }else if(view==='stairs'){
     const a=hl*.299;
     const nav=platformNavigation({route,stop,type,frame});
     const q=nav.sample(stop.d+a,side);
     camera.position.copy(at(q.edge+side*(q.width*.54),a-5.1,q.y+1.66));
     camera.lookAt(at(q.edge+side*(q.width*.58),a+3.4,q.y+2.35));
   }else if(view==='approach'){
     camera.position.copy(at(.52,-half-8.0,eyeHeight));
     camera.lookAt(at(0,-half+13.,eyeHeight-.09));
   }else if(view==='platform'){
     camera.position.copy(at(side*2.32,-hl*.47,eyeHeight+.24));
     camera.lookAt(at(side*.55,hl*.34,eyeHeight-.18));
   }else if(view==='window'){
     camera.position.copy(at(side*.93,-hl*.25,eyeHeight));
     camera.lookAt(at(side*4.3,hl*.27,eyeHeight-.31));
   }else if(view==='hero'){
     if(inside){
      camera.position.copy(at(side*.78,-hl*.54,eyeHeight+.11));
      camera.lookAt(at(side*2.5,hl*.34,eyeHeight+.07));
     }else{
      camera.position.copy(at(side*13.4,-hl*.70,eyeHeight+2.64));
      camera.lookAt(at(side*1.7,hl*.195,eyeHeight+.55));
     }
   }else if(view==='tunnel'){
     camera.position.copy(at(0,-half-65,eyeHeight));
     camera.lookAt(at(0,-half-30.,eyeHeight+.2));
   }else{
     camera.position.copy(at(.31,-hl*.68,eyeHeight));
     camera.lookAt(at(.10,hl*.77,eyeHeight-.29));
   }
   if(inside&&lightProxy&&(view==='cab'||view==='approach'||view==='tunnel')){
     const head=new T.SpotLight('#ffeecf',92,44,Math.PI/5,.79,1.1);
     head.position.copy(camera.position);head.target.position.copy(at(0,-hl*.30,1.1));scene.add(head,head.target);
   }
   let simulation=null,stock=null;
   if(integrated){
     simulation=new RailScene(scene,path,frame,quality);
     simulation.update(d,night,view==='wet'?.85:0,0,true);
     stock=createTrain({route,headsign:path.headsign,variant:{cars:route==='Mattapan'?1:2,detail:quality==='low'?'low':'high'}});
     stock.cars.forEach((car,i)=>{
       const f=frame(d-3.4-(i-1)*car.length);
       car.group.position.copy(f.position);car.group.quaternion.copy(f.quaternion);
       const art=car.articulationLength?frame.curve(d)*(car.length*.43):0;
       if(i===0)stock.update({door:1,side,speed:0,articulation:art,night,overhead:true});
       scene.add(car.group);
     });
     if(view==='hero'){
       camera.position.copy(at(side*(inside?(isLight?1.99:2.14):6.74),stock.cars[0].length+9.7,eyeHeight+(inside?.10:1.7)));
       camera.lookAt(at(.25,stock.cars[0].length*.39,1.98));
       if(stop.name==='Park Street'){
         camera.position.copy(at(1.08,stock.cars[0].length+22.1,2.09));
         camera.lookAt(at(1.68,stock.cars[0].length*.58,1.92));
       }
     }
   }
   const t=performance.now();
   renderer.render(scene,camera);
   const n=performance.now()-t;
   clean=()=>{
      out?.dispose(); simulation?.dispose();stock?.dispose();nearby.forEach(v=>v.dispose()); 
      for(const a of rr){a.geometry.dispose();a.material.dispose();}
   };
   const summary={route,stop:stop.name,id:stop.id,model:profile(route,stop,type,path.direction,path.headsign).kind,type,view,integrated,...renderer.info.render,ms:Math.round(n),materials: count(renderer.info.memory)};
   document.getElementById('caption').hidden=cleanPlate;
   document.getElementById('caption').textContent=JSON.stringify(summary,null,1);window.qa=summary;return summary;
}
window.show=show;
window.showTunnel=({route,from,to,dir=0,progress=.38,quality='low',wet=.6,offset=.56}={})=>{
 clean();scene.clear();
 const path=network.paths.find(p=>p.route===route&&p.direction===dir&&p.stops.some(s=>s.name===from)&&p.stops.some(s=>s.name===to));
 if(!path)throw new Error('Missing tunnel fixture '+[route,from,to,dir]);
 const f=createFrame(path);
 const stops=[path.stops.find(s=>s.name===from),path.stops.find(s=>s.name===to)].sort((a,b)=>a.d-b.d),[a,b]=stops;
 const d=T.MathUtils.lerp(a.d,b.d,progress);
 if(sectionAt(path,d).type!=='tunnel')throw new Error('Fixture is not underground '+[route,from,to,d]);
 const p=(t,x,y)=>{const at=f(t);return new T.Vector3(x,y,0).applyQuaternion(at.quaternion).add(at.position)};
 const eye=route.startsWith('Green')?2.39:2.69;
 scene.background=new T.Color('#141719');scene.fog=new T.Fog('#141719',26,190);
 scene.environment=env;scene.environmentIntensity=.088;
 const hemi=new T.HemisphereLight('#bbb8b0','#5c5f61',.245);
 const head=new T.SpotLight('#ffe2c2',893,126,.46,.61,1.29);
 head.position.copy(p(d+.9,0,1.65));head.target.position.copy(p(d+45,0,.36));
 scene.add(hemi,head,head.target);
 const railSet=new RailScene(scene,path,f,quality);
 railSet.update(d,.78,wet,2,true);
 camera.fov=53;camera.updateProjectionMatrix();
 camera.position.copy(p(d,offset,eye));camera.lookAt(p(d+28,.15,eye-.39));
 renderer.render(scene,camera);
 const summary={route,stops:stops.map(s=>s.name),d:+d.toFixed(1),view:'tunnel driver',segments:[...railSet.active].filter(c=>c.kind==='tunnel').map(c=>c.entity.group.userData.tunnel),render:{...renderer.info.render}};
 document.getElementById('caption').hidden=true;
 clean=()=>{document.getElementById('caption').hidden=false;railSet.dispose();};
 return summary;
};

window.validateStationCoverage=(start=0, count=5,seenBefore=[])=>{
 const seen=new Set(seenBefore), recap={tested:0,failures:[],classes:{},largest:{name:'',drawables:0}};
 for(const path of network.paths.slice(start,start+count)){
  const frame=createFrame(path);
  for(const stop of path.stops){
   const type=sectionAt(path,stop.d).type,key=[path.route,stop.name,stop.id,type,stop.side].join('|');
   if(seen.has(key))continue;
   seen.add(key);
   const s=createStation({route:path.route,stop,type,frame,direction:path.direction,headsign:path.headsign,quality:'low'});
   const {kind,platformHalfLength:hl,half}=s.group.userData.station;
   recap.tested++;
   recap.classes[kind]=(recap.classes[kind]??0)+1;
   s.group.updateMatrixWorld(true);
   const bounds=new T.Box3().setFromObject(s.group),drawables=s.group.children.length;
   if(drawables>recap.largest.drawables)recap.largest={name:stop.name,drawables};
   if(!Object.values(bounds.min).every(Number.isFinite)||!Object.values(bounds.max).every(Number.isFinite)||drawables<4||half<=hl)
     recap.failures.push(key);
   const nav=platformNavigation({route:path.route,stop,type,frame});
   for(const side of nav.sides){
     const deck=nav.sample(stop.d,side);
     const walk=nav.clamp(stop.d,deck.edge+side*Math.min(.95,deck.width*.40),{side,radius:.22});
     if(!walk){recap.failures.push({key,error:'No valid station walk point',side});continue;}
     const f=frame(walk.d),origin=new T.Vector3(walk.x,walk.y+.12,0).applyQuaternion(f.quaternion).add(f.position);
     const down=new T.Vector3(0,-1,0).applyQuaternion(f.quaternion);
     const standing=new T.Raycaster(origin,down,.001,.203).intersectObject(s.group,true).at(0);
     if(!standing||Math.abs(standing.distance-.12)>.037)recap.failures.push({key,error:'Navigation floor differs from geometry',side,hit:standing?.distance});
   }
   for(const at of [-4.,0,4.])for(const h of [.64,1.58,3.05]){
    const F=frame(stop.d+at),q=F.quaternion;
    const start=new T.Vector3(0,h,0).applyQuaternion(q).add(F.position);
    for(const side of [-1,1]){
     const end=new T.Vector3(side,0,0).applyQuaternion(q).normalize();
     const R=new T.Raycaster(start,end,.015,path.route==='Red'?1.47:1.25);
     const hit=R.intersectObject(s.group,true).at(0);
     if(hit)recap.failures.push({key,at,h,side,d:hit.distance});
    }
   }
   s.dispose();
  }
 }
 return {...recap,seen:[...seen],total:network.paths.length};
};
const p=new URLSearchParams(location.search);
show({route:p.get('route')??'Red',name:p.get('name')??'Kendall/MIT',view:p.get('view')??'cab',dir:Number(p.get('dir')??0),night:Number(p.get('night')??0)});
