// A named rest posture is chosen once per rider, never per frame or LOD.
// Offsets are small enough for the same navigation clearance as neutral idle.
export const restPoses=[
 {lead:.063,trailing:-.037,spread:.003,shift:.008,lean:.012,twist:.020},
 {lead:.088,trailing:-.024,spread:.012,shift:.026,lean:.042,twist:.057},
 {lead:.047,trailing:-.040,spread:-.009,shift:.013,lean:-.018,twist:.037},
 {lead:.074,trailing:-.007,spread:.019,shift:.021,lean:.027,twist:-.032}
];
export function restPose(style,phase){
 let n=(Math.floor(phase*100003)^Math.imul(style+1,0x9e3779b9))|0;
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);n^=n>>>16;
 return {...restPoses[n&3],hand:(n&16)?1:-1,pocket:(n&48)!==0};
}
const smooth=(t)=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k);};
export function naturalLook(time,phase,{reduced=false,inTrain=false}={}){
 // One glance moves quickly, then the gaze rests before the slower return.
 // The seed offsets both pauses and direction; moving people keep their
 // attention predominantly ahead.
 const t=reduced?0:time, span=10.8+1.7*Math.sin(phase*6.91);
 const local=(t+phase*9.41)%span;
 const b=(smooth((local-2.45)/.60)-smooth((local-5.11)/1.27));
 const side=Math.sin(phase*14.81)>0?1:-1;
 return {yaw:side*(.077+.071*Math.cos(phase*8.73)+(inTrain?.22:.26)*b),pitch:.006+.043*Math.sin(phase*5.41)**2+.038*b};
}
