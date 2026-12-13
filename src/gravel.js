// Low outcrops of angular ballast at oblique track-level views. Track grain
// is anchored to rail chainage, not a streamed chunk or a camera frame.
export const pitch=.655;
const hash=x=>{const f=Math.sin(x*17.119+31.77)*4731.677;return f-Math.floor(f)};
export function gravelPockets(start,end,reverse,emit,{tunnel=false,bridge=false,fine=false}={}) {
 const first=Math.floor(start/pitch)-1,last=Math.ceil(end/pitch)+1;
 for(let i=first;i<last;i++){
  const key=17.71*i+(reverse?46.81:0);
  const spread=tunnel?1.23:bridge?1.17:1.18,count=fine?6:tunnel?10:14;
  for(let j=0;j<count;j++){
   const n=key+j*6.197,elm=hash(n),size=hash(n+2.136);
   // Max rotated chip radii plus jitter still leave the 0.150 m
   // no-stone band around the center of each 0.655 m sleeper interval.
   const d=(i+.5)*pitch+(elm-.5)*.192;
   if(d<start||d>=end)continue;
   const x=((j+.15+.70*hash(n*.187))/count*2-1)*spread;
   const coarse=(.021+.042*size**1.85)*(tunnel?.86:1),h=(.009+.029*hash(n+.541))*(tunnel?.8:1);
   const slouch=Math.max(0,Math.abs(x)-1.08)*(tunnel?.32:.083);
   const y=(tunnel?-.302:-.247)-slouch+.012*(hash(n*.76)-.49);
   const oxide=Math.max(0,1-Math.abs(Math.abs(x)-.74)*4);
   const tint=hash(n-1.125);
   emit(d,x,y,coarse,h,coarse*(.64+.57*elm),hash(n+.74)*Math.PI,tint,oxide);
  }
 }
}
