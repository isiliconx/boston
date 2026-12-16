// Reduce the already-stored MassGIS/OpenStreetMap footprint/height package,
// not a new data source. Exact author-built landmarks and playable roads
// are excluded; this is geometric skyline context, not a 3D city survey.
import {writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {project} from '../src/geometry.js';
import {southNode} from '../src/south-pathways.js';
import {southMapToFlight} from '../src/south-terminal-motion.js';
const file=process.argv[2]||'data/city-world.json',output=process.argv[3]||'data/south-dewey-context.json';
const raw=readFileSync(file),a=JSON.parse(raw),S=a.scale,B=a.tileSize,p=project(...southNode('door-sstat-main').geo);
const packed=new Map(),exclude=new Set([27035,27307,27308,27316,27333,27334,27335,27401,27545,27313,27314,27402]);
for(let i=0;i<=2;i++)for(let j=-1;j<=2;j++)
 for(const [h,style,wall,id,parts]of a.tiles[[i,j]]?.b??[]){
  if(exclude.has(id))continue;
  for(const k of parts){
   const points=[];
   for(let n=0;n<k.length;n+=2){
    const q=southMapToFlight(i*B+k[n]/S-p.x,j*B+k[n+1]/S-p.z);
    points.push([q.x,q.z].map(x=>Math.round(x*20)/20));
   }
   const x=points.reduce((a,b)=>a+b[0]/points.length,0),z=points.reduce((a,b)=>a+b[1]/points.length,0);
   if(x<-190||x>285||z<-181||z>294||points.length<3||h/S<14)continue;
   packed.set(id,[id,h/S,style,points]);
  }
 }
const range=[...packed.values()].sort((a,b)=>a[0]-b[0]);
writeFileSync(output,JSON.stringify({sourceSHA256:createHash('sha256').update(raw).digest('hex'),credit:a.credits,range,exact:false})+'\n');
console.log(output,range.length);
