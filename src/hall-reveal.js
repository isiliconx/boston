// The same doorway has a station-side face and a continuous inner return.
// Keep the mesh aperture clear: the train and its platform are seen here.
export function stationReveal(k,p,c,connection){
 const {box,m,tube,across}=k;
 const mouth=(q,x,y,s,left,right,top)=>{
  const w=q.width/2,h=q.height,jamb=.057;
  for(const side of [-1,1]){
   const out=side<0?left:right;
   const inner=x+w*side;
   const lo=Math.min(out,inner),hi=Math.max(out,inner);
   if(hi-lo>.005){
    across(c.wall,s,lo,hi,y-.09,top);
    box((lo+hi)/2,y+.101,s+.018,hi-lo,.202,.032,c.base);
    box((lo+hi)/2,y+1.76,s+.016,hi-lo,.214,.03,c.accent);
    box((lo+hi)/2,y+.278,s+.015,hi-lo,.021,.035,m.dull);
   }
   box(inner+side*jamb/2,y+h/2,s+.018,jamb,h,.102,m.silver);
   box(inner+side*.008,y+1.04,s+.077,.011,2.08,.014,m.dull);
   for(let i=0;i<5;i++)box(inner+side*.028,y+.22+i*.486,s+.071,.01,.01,.006,m.ink);
   // The silhouette of the descending rail feeds directly into the jamb.
   if(w>.62){
    tube(inner+side*.012,y+.766,s+.047,inner+side*.099,y+.92,s+.159,.02,m.silver);
    tube(inner+side*.099,y+.92,s+.159,out-side*.179,y+.923,s+.189,.02,m.silver);
   }
  }
  across(m.paint,s,x-w-.014,x+w+.014,y+h,top);
  box(x,y+h+.036,s+.058,2*w+.109,.072,.123,m.dull);
  box(x,y+h+.093,s+.121,1.68*w,.039,.029,m.tubeCool);
 };
 const r=p.ramps;
 if(!r){
  const s=p.cutStart??0,y=p.floor(s);
  mouth(connection.start,0,y,s,-p.half,p.half,y+p.ceiling+.03);
  return;
 }
 const cap=r.lanes[0].y+3.19;
 for(const lane of r.lanes){
  const left=lane.upper?r.left:r.divider,right=lane.upper?-r.divider:r.right;
  const q=lane===r.source?connection.start:(connection.end??connection.start);
  const s=lane.a+(q.run?.length??0);
  mouth(q,lane.x,lane.floor(s),s,left,right,cap);
 }
 // Separate the tall common light well from the shorter inbound tunnel.
 const lower=r.lanes[1];
 box(r.divider*.5,cap*.5,lower.a*.5,r.divider,cap,lower.a,m.ivory);
 for(const sign of [-1,1]){
  const x=sign*(r.room+r.right)*.5;
  box(x,1.88,r.hall-.045,r.room-r.right,3.76,.125,m.ivory);
  box(x,1.67,r.hall+.02,r.room-r.right,.272,.04,m.redDark);
  box(x,.11,r.hall+.02,r.room-r.right,.22,.06,m.blackTile);
 }
 box(0,3.71,r.hall-.043,r.right*2,.57,.16,m.paint);
}
