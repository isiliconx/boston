// Millimetre-scale relief at oblique track-level views. Ties repeat at a
// fixed rail distance, not per streamed chunk. The same hashed pockets return
// when reversing, even if the local chunk boundary straddles a tie.
export const pitch=.655;
const hash=x=>{const f=Math.sin(x*17.119+31.77)*4731.677;return f-Math.floor(f)};
export function gravelPockets(start,end,reverse,emit) {
 const first=Math.floor(start/pitch),last=Math.ceil(end/pitch);
 for(let i=first;i<last;i++){
  const key=17.71*i+(reverse?46.81:0);
  for(let j=0;j<12;j++){
   const n=key+j*6.197,elm=hash(n);
   const d=(i+.5)*pitch+(elm-.5)*.217;
   if(d<start||d>=end)continue;
   const rt=.022+.031*hash(n+2.136),h=.012+.025*hash(n+.541);
   const x=(j+hash(n*.187)-6)*.199;
   emit(d,x,-.247+.009*hash(n*.76),rt,h,rt*(.67+.39*elm),hash(n+.74)*Math.PI,hash(n-1.125));
  }
 }
}
