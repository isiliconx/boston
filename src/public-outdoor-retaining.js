// Generalized low earthwork at the foot of below-grade outdoor stairs.
// Foundation is reconstructed, not asserted to be surveyed concrete. A
// sightline from the lower threshold should meet its own cut bank rather
// than seeing the otherwise clipped underside of a different world.
export function outdoorRetaining(k,p,q){
 const {m,tube,wall,beam,box}=k;
 const a=p.cutStart??q.run?.length??0;
 const lowest=Math.min(0,...p.pieces.map(v=>Math.min(v.y0,v.y1)));
 if(lowest>-.58)return;
 const end=p.rear-.04;
 const coarse=p.id==='eliot'||p.id==='newtn'||p.id==='fenwy';
 const base=coarse?m.step:p.glx?m.cladding:m.concrete,trim=p.glx?m.lead:m.dull;
 for(const side of [-1,1]){
  const narrow=p.half+.34,outer=p.room+.54,d=p.hall+.12;
  const outline=(s,w)=>side*w;
  for(let s=a;s<end-.04;s+=1.14){
   const b=Math.min(end,s+1.14),left=s<d?narrow:outer,right=b<d?narrow:outer;
   const x0=outline(s,left),x1=outline(b,right);
   const floor0=p.floor(s)-.21,floor1=p.floor(b)-.21;
   // Head-level retaining section rises only where the route is actually
   // cut below its source platform level. Flat apron remains open.
   const cap0=Math.max(floor0+.38,Math.min(.31,p.floor(s)+2.15));
   const cap1=Math.max(floor1+.38,Math.min(.31,p.floor(b)+2.15));
   const pane=[[x0,floor0,s],[x1,floor1,b],[x1,cap1,b],[x0,cap0,s]];
   k.quad(base,side===1?pane:pane.slice().reverse(),[[s,0],[b,0],[b,cap1-floor1],[s,cap0-floor0]],[.64,.73,.93,.81]);
   beam(x0,cap0,s,x1,cap1,b,.182,.085,trim);
  }
 }
}
