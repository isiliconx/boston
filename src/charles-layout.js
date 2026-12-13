// Charles/MGH. Route-relative metres; the same surface envelope locates
// the walking area, the narrowing ends, the intercoms and the waiting bays.
// Dimensions reconstructed from views of the station, not survey plans.
export const CHARLES_HALF=67, CANOPY_HALF=31.5;
const COUNT=12;
export const BAY=CANOPY_HALF*2/COUNT;
export function charlesWidth(delta){
 const t=Math.max(0,Math.min(1,(Math.abs(delta)-CANOPY_HALF)/3.8));
 return 3.58-1.16*t*t*(3-2*t);
}
export function charlesLayout(mid,side){
 const bays=[],fixtures=[],rails=[];
 for(let i=0;i<COUNT;i++){
  const d=mid-CANOPY_HALF+(i+.5)*BAY;
  const exit=i===0?-1:i===COUNT-1?1:0;
  const seat=i===2||i===5||i===9;
  const bin=i===1||i===7||i===10;
  const display=i===3||i===8;
  const ic=d+exit*(BAY*.5-.757);
  bays.push({i,d,exit,ic,seat,bin,display,arrow:Math.sign(exit*side)});
  // Outer edge measured in from the back of the deck. Keep the whole
  // dado, ironwork and returning trim outside the player's walking area.
  fixtures.push(['shelter wall',d,.20,.40,BAY+.02,2.7]);
  if(exit)fixtures.push(['assistance cabinet',ic,.57,.49,.91,1.94]);
  if(seat)fixtures.push(['bench',d,.674,.76,2.47,1.05]);
  if(bin)fixtures.push(['bin',d+.65,.697,.52,.52,.98]);
 }
 for(const end of [-1,1]){
  const turn=mid+end*CANOPY_HALF;
  for(const offset of [5.7,15.65,25.6,34]){
   const d=turn+end*offset;rails.push(d);
   fixtures.push(['platform light',d,.20,.23,.23,3.22]);
  }
 }
 return {bays,rails,fixtures};
}
