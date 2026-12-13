// North of the Riverside platforms the two Green Line tracks pass OVER
// Grove Street. A coarse bare-earth raster misses the road cutting; deriving
// both the grade cut and deck from one centreline keeps the axes consistent.
// Entrance and final GTFS approach axis, in the simulation's projected metres.
const E=-15825.3906,Z=2082.2362,u=.786877385,v=.617109375;
const local=(x,z)=>[(z-Z)*u-(x-E)*v,(x-E)*u+(z-Z)*v];
export const groveLocal=local;
export const groveWorld=(x,s)=>[E-x*v+s*u,Z+x*u+s*v];
const taper=(a,b,x)=>{
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return 1-t*t*(3-2*t);
};

// Surface road in tile (-42, 5), in metres from door-river-estairs.
// Preserve the bend toward the station entrance. Depth, shoulders and
// abutment dimensions are estimates, not highway clearance information.
export const groveStreet=x=>x<-14.9?68.9+(x+14.9)*27.6/52.3:
 x<3.5?68.9+(x+14.9)*6.3/18.4:75.2+(x-3.5)*6.5/24.2;
export function groveDrop(x,s){
 return 5.21*taper(9,48,Math.abs(x+25.35))*taper(7.65,15.15,Math.abs(s-groveStreet(x)));
}
export const groveCenter=groveWorld(-25.35,groveStreet(-25.35));
export function groveWorldDrop(x,z){
 if(Math.abs(x-groveCenter[0])>64||Math.abs(z-groveCenter[1])>72)return 0;
 return groveDrop(...local(x,z));
}

export function yardSpan(path,frame){
 if(path.route!=='Green-D')return null;
 const stop=path.stops.find(s=>s.parentId==='place-river');
 if(!stop)return null;
 const dir=path.direction===1?1:-1;
 function err(d){
  const q=frame.point(d,-frame.spacing(d)/2),[x,s]=local(q.x,q.z);
  return s-groveStreet(x);
 }
 // Refuse to guess if a future shape changes the approach.
 let a=stop.d+35*dir,b=stop.d+69*dir;
 if(!(err(a)<0&&err(b)>0))return null;
 for(let i=0;i<15;i++){
  const d=(a+b)*.5;
  if(err(d)<0)a=d;else b=d;
 }
 const middle=(a+b)*.5;
 return {middle,start:middle-14.23,end:middle+14.23};
}

export function groveDeck(batch,m,frame,span,from,to){
 const a=Math.max(from,span.start),b=Math.min(to,span.end);
 if(b<=a)return;
 const underside=(d,s)=>[[-s-2.67,-.72],[-s-2.67,-1.398],[2.67,-1.398],[2.67,-.72],[-s-2.67,-.72]];
 batch.ribbon(m.concrete,a,b,underside,3.88,1.56);
 for(const side of [-1,1]){
  const edge=s=>side>0?2.49:-s-2.49;
  batch.ribbon(m.concrete,a,b,(d,s)=>{
   const x=edge(s);
   return [[x-.181,-.722],[x-.181,.157],[x+.181,.157],[x+.181,-.722]];
  },3.62,1.3);
  const beam=(h,width,mat)=>batch.ribbon(mat,a,b,(d,s)=>{
   const x=edge(s)-side*.062;
   return [[x-width,h-width],[x-width,h+width],[x+width,h+width],[x+width,h-width],[x-width,h-width]];
  },2.21,1.42);
  beam(.65,.032,m.iron);beam(1.095,.04,m.bridge);
  for(let d=span.start+.41;d<span.end;d+=2.52){
   if(d<from||d>=to)continue;
   const x=edge(frame.spacing(d))-side*.062;
   batch.box(m.bridge,x,.599,d,.077,1.075,.074);
   batch.box(m.iron,x,.175,d,.168,.041,.23);
  }
 }
 for(const d of [span.start+.66,span.end-.66])if(d>=from&&d<to){
  const s=frame.spacing(d);
  batch.box(m.concrete,-s*.5,-3.35,d,s+5.55,5.55,1.326);
  batch.box(m.iron,-s*.5,-1.425,d,s+5.36,.18,1.352);
 }
}
