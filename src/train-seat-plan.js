// The same bay decision is used by the model, NPC placement and sit controls.
// Siemens and modern heavy rail have longitudinal blue/cloth/moulded banks,
// rather than a generic seat turning sideways whenever a bay gets longer.
const banks=new Set(['red','orange','blue','red18','type8','type9']);

export const seatBank=(p,length,center)=>!p.heritage&&(
 banks.has(p.id)||length<2.8||Math.abs(center)<2.2
);

export const baySeatCount=(p,length)=>Math.floor((length+.04)/
 (p.id==='blue'||p.id==='red18'?.482:.47)
);

export const seatPadding=p=>p.id==='red'||p.id==='orange'?.186:.10;

export const mobilityBay=(p,length,center,side)=>side>0&&(p.id==='blue'?
 length>1.45&&center>4.62:
 length>2.3&&(Math.abs(center)<1.01||(p.articulated&&Math.abs(center)<4.9))
);
