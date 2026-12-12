import {prepareLayers} from '../../src/materials.js';
import {World} from '../../src/world.js';
import {createMetricFrame} from '../../src/geometry.js';
import {Run,scenario} from '../../src/service.js';
import network from '../../data/network.json';
import rail from '../../data/transit-rail.json';
import terrain from '../../data/city-terrain.json';
const decode=id=>Uint8Array.from(atob(document.getElementById(id).textContent),s=>s.charCodeAt(0));
const sky=decode('hdr').buffer;
let data={terrain};
async function init(){
 await prepareLayers();
 if(document.getElementById('city')){
  const stream=new Blob([decode('city')]).stream().pipeThrough(new DecompressionStream('gzip'));
  data={...await new Response(stream).json(),terrain};
 }
 window.launch=(p)=>{
  let {id,name,index,d,offset=0,fleet,speed=0,view='exterior',quality='medium',mode='ride'}=p;
  const path=network.paths.find(x=>x.id===id),frame=createMetricFrame(path,terrain,rail);
  const stop=index??(name?path.stops.findIndex(s=>s.name===name):0);
  const v=scenario(path,stop);v.fleet=fleet;
  const run=new Run(path,frame,v,mode);
  run.d=frame.fromNative(d??v.d)+offset;run.speed=speed;run.door=p.door??0;
  if(window.world)window.world.dispose();
  const world=window.world=new World({canvas:document.querySelector('canvas'),run,network,data,sky,quality});
  world.setView(view);
  window.draw=p=>{
    if(p.view&&p.view!==world.view)world.setView(p.view);
    Object.assign(world,p.cam||{});if(p.d!==undefined)run.d=frame.fromNative(p.d);
    for(let i=0;i<(p.warm??0);i++)world.render({...p,fleet:[],skipDraw:true});
    world.render({...p,fleet:[]});return world.stats();
  }
  return window.draw(p);
 };
 window.loaded=true;
}
init();
