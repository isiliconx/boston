import {prepareLayers} from '../../../src/materials.js';
import {World} from '../../../src/world.js';
import {createMetricFrame,project} from '../../../src/geometry.js';
import {getTerrain} from '../../../src/city-terrain.js';
import {Run,scenario} from '../../../src/service.js';
import network from '../../../data/network.json';
import rail from '../../../data/transit-rail.json';
import terrain from '../../../data/city-terrain.json';
const decode=id=>Uint8Array.from(atob(document.getElementById(id).textContent),s=>s.charCodeAt(0));
const sky=decode('hdr').buffer;
let data={terrain};
async function init(){
 await prepareLayers();
 if(document.getElementById('city')){
  const stream=new Blob([decode('city')]).stream().pipeThrough(new DecompressionStream('gzip'));
  data={...await new Response(stream).json(),terrain};
 }
 if(document.getElementById('ortho'))data.ground=decode('ortho').buffer;
 window.launch=(p)=>{
  let {id,name,index,d,offset=0,fleet,speed=0,view='exterior',quality='medium',mode='ride'}=p;
  const path=network.paths.find(x=>x.id===id);
  let frame=createMetricFrame(path,terrain,rail);
  const stop=index??(name?path.stops.findIndex(s=>s.name===name):0);
  const v=scenario(path,stop);v.fleet=fleet;
  let run=new Run(path,frame,v,mode);
  run.d=frame.fromNative(d??v.d)+offset;run.speed=speed;run.door=p.door??0;
  if(window.world)window.world.dispose();
  const world=window.world=new World({canvas:document.querySelector('canvas'),run,network,data,sky,quality});
  world.setView(view);
  window.followFixture=(spec)=>{
   const next=network.paths.find(x=>x.id===spec.followId);
   const j=next.stops.findIndex(s=>s.name===spec.name);
   const nextFrame=createMetricFrame(next,terrain,rail),vehicle=scenario(next,j);
   const nextRun=new Run(next,nextFrame,vehicle,mode);
   nextRun.speed=0;nextRun.door=0;
   world.setIncoming({visible:true,path:nextFrame.path,vehicle,d:nextRun.d,stopIndex:j,speed:0,door:0,side:nextRun.side});
   world.follow(nextRun);
   frame=nextFrame;run=nextRun;
   return next.stops[j].d;
  };
  window.draw=p=>{
    if(p.view&&p.view!==world.view)world.setView(p.view);
    Object.assign(world,p.cam||{});
    if(p.d!==undefined)run.d=frame.fromNative(p.d);
    if(p.t!==undefined)run.clock=p.t;
    if(p.speed!==undefined)run.speed=p.speed;
    const original=world.cameraPose;
    if(p.sightline||p.cameraGeo){
     world.cameraPose=()=>{
      const pose=original.call(world),eyeD=frame.fromNative(p.d??8440);
      if(p.clean)for(const car of world.train.cars)car.group.visible=false;
      let heading,pitch,fov;
      if(p.cameraGeo){
       const [lon,lat,h,a,b,c]=p.cameraGeo,{x,z}=project(lon,lat);
       world.camera.position.set(x,getTerrain(terrain,x,z)+h,z);heading=a;pitch=b;fov=c;
      }else{
       world.camera.position.copy(frame.point(eyeD,p.sightline[0],p.sightline[1]));
       [,,heading,pitch,fov]=p.sightline;
      }
      const target=world.camera.position.clone();
      target.x+=Math.cos(heading)*390;target.z+=Math.sin(heading)*390;
      target.y+=pitch??2;
      world.camera.lookAt(target);world.camera.fov=fov??40;world.camera.updateProjectionMatrix();
      return {...pose,eyeD};
     };
    }
    try{
     for(let i=0;i<(p.warm??0);i++)world.render({...p,fleet:[],skipDraw:true});
     world.render({...p,fleet:[]});return world.stats();
    }finally{world.cameraPose=original}
  }
  return window.draw(p);
 };
 window.capture=async p=>{
   if(p.id)window.launch({...p,warm:0,skipDraw:true});
   if(p.followId){
    const d=window.followFixture(p);
    const result=window.draw({...p,d,warm:0});
    if(p.requireWarmReuse&&!(result.tiles.surveyReused>0))throw Error('First opposite-direction frame did not reuse aerial textures');
    return {result,frame:document.querySelector('canvas').toDataURL('image/jpeg',.965).split(',')[1]};
   }
   const {warm=42,...s}=p;
   window.draw({...s,warm,skipDraw:true});
   for(let i=0;i<9;i++){await new Promise(r=>setTimeout(r,95));window.draw({...s,skipDraw:true});}
   if(p.settled){
    const start=performance.now();let unchanged=0,last='';
    while(performance.now()-start<11000){
     const a=window.draw({...s,skipDraw:true}).tiles;
     const sig=a.surveyVisible+'/'+a.surveyLoaded+'/'+a.remaining;
     const now=performance.now();
     if(sig!==last){last=sig;unchanged=now}
     if(a.remaining===0&&now-unchanged>560)break;
     await new Promise(r=>setTimeout(r,35));
    }
   }
   const result=window.draw(s);
   const canvas=document.querySelector('canvas');
   const frame=canvas.toDataURL('image/jpeg',.965).split(',')[1];
   if(s.cameraGeo){
    // Test the delivered JPEG, not a potentially discarded GL backbuffer.
    // A context loss can look like a successful high-detail draw in the counters.
    const img=new Image(); img.src='data:image/jpeg;base64,'+frame;await img.decode();
    const preview=document.createElement('canvas'); preview.width=96;preview.height=54;
    const ctx=preview.getContext('2d');ctx.drawImage(img,0,0,96,54);
    const pixels=ctx.getImageData(0,0,96,54).data; let lo=255,hi=0;
    for(let i=0;i<pixels.length;i+=4){
     const luma=(54*pixels[i]+183*pixels[i+1]+19*pixels[i+2])/256;
     lo=Math.min(lo,luma);hi=Math.max(hi,luma);
    }
    result.jpegLumaRange=[lo,hi];
   }
   return {result,frame};
 };
 window.loaded=true;
}
init();
