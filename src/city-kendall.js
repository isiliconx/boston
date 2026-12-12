import * as T from 'three';
import {building,addBox} from './city-geometry.js';

// The municipal base polygons here describe former roofs, terraces, or
// low parts of developments. Preserve those podiums and draw approximate
// upper masses from MIT/architect drawings and CTBUH roof heights.
const sites=[
 {name:'E37 Graduate Tower',a:[-71.085489,42.361915],angle:.412,base:8.45,h:91.7,roof:101.8,w:32.9,d:21.0,style:15,id:91018212,cap:[17.8,13.2],color:0x8e8065,edge:.35},
 {name:'E28 MIT Museum',a:[-71.086656,42.362105],angle:.392,base:10.4,h:80.6,roof:85.2,w:51.3,d:39.0,style:16,id:91015491,cap:[35.2,25.7],color:0x778089,edge:1.85},
 {name:'One65 Main',a:[-71.082770,42.362650],angle:-1.113,base:10.2,h:82.0,roof:83.8,w:59.5,d:23.4,style:17,id:91017470,cap:[45.5,15.5],color:0xb7b6a9,edge:.84},
];
const C=n=>new T.Color(n);
function upperOutline(w,d,edge){
 const a=w*.5,b=d*.5,e=edge;
 return [[-a+e,-b],[a-e,-b],[a,-b+e],[a,b-e],[a-e,b],[-a+e,b],[-a,b-e],[-a,-b+e]];
}
export function addKendallTowers(batch,project,terrain){
 for(const s of sites){
  const {x,z}=project(...s.a),base=terrain(x,z),co=Math.cos(s.angle),si=Math.sin(s.angle);
  const world=(u,v)=>[x+u*co-v*si,z+u*si+v*co];
  const poly=upperOutline(s.w,s.d,s.edge).map(p=>world(...p));
  building(batch,[poly],s.h-s.base,s.style,s.id,'far',base+s.base-.35,0,false);
  const shell=C(s.color);
  addBox(batch.trim,x,base+s.h-.18,z,s.cap[0],s.roof-s.h-.18,s.cap[1],shell,s.angle,batch.roof);
  const [capX,capZ]=world(2.1,-.72);addBox(batch.trim,capX,base+s.roof-.46,capZ,s.cap[0]*.86,.50,s.cap[1]*.91,shell.clone().multiplyScalar(.8),s.angle,batch.roof);
  if(s.style===15){
   // Bronzed extruded fins climb the four sides of the slender E37 slab.
   for(const side of [-1,1]){
    for(let i=1;i<14;i++){
     const f=(i/14-.5)*s.w,[u,v]=world(f,side*(s.d*.5-.02));
     addBox(batch.trim,u,base+s.base+.42,v,.10+.026*(i%3),s.h-s.base-.57,.29,shell.clone().multiplyScalar(.73+.16*(i%3)),s.angle);
    }
    for(let j=1;j<9;j++){
     const f=(j/9-.5)*s.d,[u,v]=world(side*(s.w*.5-.02),f);
     addBox(batch.trim,u,base+s.base+.42,v,.29,s.h-s.base-.57,.14,shell.clone().multiplyScalar(.74+.13*(j%3)),s.angle);
    }
   }
  }else if(s.style===17){
   // One65's light grid has an exposed split toward the Broad Canal side.
   for(const side of [-1,1]){
    const [u,v]=world(side*(s.w*.5-.81),0);
    addBox(batch.trim,u,base+s.base,v,1.16,s.h-s.base+1.42,s.d+.03,shell,s.angle,batch.roof);
   }
  }
 }
 return sites.length;
}
