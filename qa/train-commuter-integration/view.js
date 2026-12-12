import {World} from '../../src/world.js';
import {createCommuters} from "../../src/commuters.js";
import {createFrame} from '../../src/geometry.js';
import {Run,scenario} from '../../src/service.js';
import network from '../../data/network.json';
import rail from '../../data/transit-rail.json';
import terrain from '../../data/city-terrain.json';
const decode=id=>Uint8Array.from(atob(document.getElementById(id).textContent),s=>s.charCodeAt(0));
const sky=decode('hdr').buffer;
let data={terrain};
async function init(){
 if(document.getElementById('city')){
  const stream=new Blob([decode('city')]).stream().pipeThrough(new DecompressionStream('gzip'));
  data={...await new Response(stream).json(),terrain};
 }
 window.launch=(p)=>{
  let {id,name,index,d,offset=0,fleet,speed=0,view='exterior',quality='medium',mode='ride'}=p;
  const path=network.paths.find(x=>x.id===id),frame=createFrame(path,terrain,rail);
  const stop=index??(name?path.stops.findIndex(s=>s.name===name):0);
  const v=scenario(path,stop);v.fleet=fleet;
  const run=new Run(path,frame,v,mode);
  run.d=(d??v.d)+offset;run.speed=speed;run.door=p.door??0;
  window.riders?.dispose();
  if(window.world)window.world.dispose();
  const world=window.world=new World({canvas:document.querySelector('canvas'),run,network,data,sky,quality});
  world.setView(view);
  const riders=window.riders=createCommuters({train:world.train,run,quality});
  window.draw=p=>{
    if(p.view&&p.view!==world.view)world.setView(p.view);
    Object.assign(world,p.cam||{});if(p.d!==undefined)run.d=p.d;
    for(let i=0;i<(p.warm??0);i++)world.render({...p,skipDraw:true});
    riders.update({view:world.view,night:p.hour>20?.9:0,time:run.clock,station:run.stop,door:run.door});
    world.render(p);return world.stats();
  }
  return window.draw(p);
 };
 window.loaded=true;
}
init();
