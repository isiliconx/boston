// Rehabilitated Longfellow roadway sections (local rail center-relative metres).
// Shared by its painted deck and the scenic traffic; no roadway drives the rails.
export const BRIDGE_DECK_Y=-.443;
export const BRIDGE_MEDIAN_EDGE=4.21;
export const BRIDGE_LANE_CENTRES=Object.freeze([6.045,9.68,6.045]);
export const BRIDGE_BIKE_EDGE=11.48;
export const BRIDGE_CURB=13.24;
export const BRIDGE_HALF_WIDTH=16;
// The 2025 ortho shows one inbound motor lane west of the climb and a
// gradual opening into two near the first tower, not an all-span second lane.
export const LONGFELLOW_INBOUND_TAPER=Object.freeze([-1326,-1269]);
export function inboundLaneSplit(east){
 const [a,b]=LONGFELLOW_INBOUND_TAPER,t=Math.min(1,Math.max(0,(east-a)/(b-a)));
 return t*t*(3-2*t);
}

// Eastings in Headway's metric grid, read from Massachusetts 2025
// orthophotography; two banks/approaches and nine projected pier or tower axes.
// The location is geographic, not a fixed offset from a particular MBTA trip.
export const LONGFELLOW_PIERS=Object.freeze([
 [-1546,'approach'],[-1502.5,'bank'],[-1459.5,'pier'],[-1414.3,'pier'],
 [-1363.2,'pier'],[-1303,'tower'],[-1230.75,'tower'],[-1170.2,'pier'],
 [-1119,'pier'],[-1073.75,'bank'],[-1027.5,'approach'],
].map(row=>Object.freeze(row)));
export function longfellowPiers(section,frame){
 if(!section||section.end-section.start<325)return [];
 const x=d=>frame.point(d,-frame.spacing(d)*.5).x;
 const x0=x(section.start),x1=x(section.end),ordered=x1>x0;
 const out=[];
 for(const [east,kind] of LONGFELLOW_PIERS){
   if(east<Math.min(x0,x1)||east>Math.max(x0,x1))continue;
   let a=section.start,b=section.end;
   for(let i=0;i<20;i++){
    const m=(a+b)*.5;
    if((x(m)<east)===ordered)a=m;else b=m;
   }
   out.push({d:(a+b)*.5,kind,east});
 }
 return out.sort((a,b)=>a.d-b.d);
}
