// Off-screen capture harness. Every output frame is a fresh engine draw.
// The trace is consumed by tools/audio/from-trace.mjs.
import {prepareLayers} from '../src/materials.js';
import {World} from '../src/world.js';
import {createMetricFrame,nearestStop,sectionAt} from '../src/geometry.js';
import {Run,scenario} from '../src/service.js';
import network from '../data/network.json';
import rail from '../data/transit-rail.json';
import terrain from '../data/city-terrain.json';

const decode=async id=>{
 const bytes=Uint8Array.from(atob(document.getElementById(id).textContent),s=>s.charCodeAt(0));
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream);
};
const canvas=document.querySelector('canvas');
async function init(){
 const [city,sky]=await Promise.all([decode('city').then(r=>r.json()),decode('hdr').then(r=>r.arrayBuffer()),prepareLayers()]);
 const data={...city,terrain,alignment:rail};
 let world,run,shot,events=[],frameNumber=0;
 window.start=(shotInfo)=>{
  shot=shotInfo;
  const {id,name,d,fleet,speed=0,view='exterior',quality='medium'}=shot;
  const path=network.paths.find(x=>x.id===id),frame=createMetricFrame(path,terrain,rail);
  const stop=name?path.stops.findIndex(s=>s.name===name):0;
  if(stop<0)throw Error('No such station: '+name);
  const v=scenario(path,stop);v.fleet=fleet;
  if(d!==undefined)Object.assign(v,{d,speed,status:'IN_TRANSIT_TO',stationId:null,stopId:null});
  events=[];frameNumber=0;
  run=new Run(path,frame,v,'ride',e=>events.push(e));
  if(world)world.dispose();
  world=new World({canvas,run,network,data,sky,quality});
  world.setView(view);Object.assign(world,shot.cam||{});
  for(let j=0;j<(shot.warm??6);j++){
   world.render({...shot,fleet:[],skipDraw:true});
   if(world.city.stats?.().remaining===0)break;
  }
 };
 window.drawFilm=(f)=>{
  const {fps,frames,cam,end={}}=shot;
  while(frameNumber<f){if(frameNumber<f-1||f-frameNumber>1)events.length=0;run.advance(1/fps);frameNumber++;if(frameNumber<f)events.length=0}
  const ratio=Math.min(1,f/Math.max(1,shot.endAt??(frames-1)));
  if(end)for(const [key,value]of Object.entries(end))world[key]=cam[key]+ratio*(value-cam[key]);
  world.render({...shot,fleet:[]});
  const {path}=run;
  const state={...world.audioInfo,speed:run.speed,acceleration:run.a,curve:run.frame.curve(run.d),door:run.door,
    route:path.route,station:path.stops[nearestStop(path,run.d)].name,section:sectionAt(path,run.d).type,
    view:world.view,time:f/fps,side:run.side,trainId:run.vehicle.id,
    variant:world.train.fleet,doorCommand:run.commandOpen?'open':run.door>0?'close':'',
    d:run.d,events:events.splice(0)};
  const gl=canvas.getContext('webgl2'),w=canvas.width,h=canvas.height;
  // The dawn river used to be occluded sporadically by a regional backdrop.
  // Sample an unoccluded patch of the actual shot to catch that regression.
  if(shot.key==='longfellow'){
   const nx=Math.ceil(w*.075),ny=Math.ceil(h*.089),raw=new Uint8Array(nx*ny*4);
   gl.readPixels(Math.floor(w*.0375),Math.floor(h*.461),nx,ny,gl.RGBA,gl.UNSIGNED_BYTE,raw);
   const mean=[0,0,0];
   for(let i=0;i<raw.length;i+=4){mean[0]+=raw[i];mean[1]+=raw[i+1];mean[2]+=raw[i+2]}
   state.waterRGB=mean.map(x=>Math.round(100*x/nx/ny)/100);
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('GL error in '+shot.key+' at '+f);
  const src=canvas.toDataURL('image/jpeg',.976).split(',')[1];
  return {src,state,report:f===0?world.stats():null};
 };
 window.loaded=true;
}
init().catch(e=>console.error(e));
