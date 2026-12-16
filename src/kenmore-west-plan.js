import evidence from '../data/kenmore-west-evidence.json' with {type:'json'};

const p=evidence.mapped;
const freeze=xs=>Object.freeze(xs.map(Object.freeze));
export const KENMORE_WEST_EXTENT=Object.freeze({minX:-130.33,mouthX:-76.0,joinZ:-16.926});
export const KENMORE_WEST_REFUGE=freeze(p.westernRefuge);
export const KENMORE_WEST_NORTH_CROSS=freeze([[-117.40,-15.12],[-117.55,5.15]]);
export const KENMORE_WEST_SOUTH_CROSS=freeze([[-117.52,8.78],[-117.84,17.12]]);
const fromX=(key,fallback)=>[...p[key].filter(([x])=>x<-76.0),...fallback];
export const KENMORE_WEST_CURB=freeze(fromX('westWalkBoundary',[[-76,-16.926],[-65,-19.75],[-55,-22.62],[-45,-25.36],[-39,-27.32]]));
export const KENMORE_WEST_APRON=freeze(fromX('westWalkConcrete',[[-76,-21.72],[-64,-24.36],[-51,-27.10],[-39,-32.94]]));
export const KENMORE_WEST_FRONT=freeze(fromX('westBuildingFace',[[-76,-27.15],[-64,-28.22],[-51,-32.78],[-39,-36.10]]));
export const KENMORE_WEST_SOUTH_CURB=freeze([[-130.33,15.746],[-119.31,15.061],[-100.94,14.474],[-76.27,14.279],[-59.0,14.025]]);
export const KENMORE_WEST_SOUTH_APRON=freeze([[-130.33,22.37],[-118,20.56],[-105,19.8],[-88.68,18.92],[-76.21,18.89],[-59,18.05]]);
export function spliceWesternStreet(west,existing,start=-39){
 return [...west,...existing.filter(([x])=>x>start)];
}
export function westRefugeY(x,z){
 const f=Math.max(0,Math.min(1,(x+120)/42));
 // More than one LiDAR ground cell is contaminated by the planter face.
 // Blend between visible apron samples, never terrain through the curb.
 return 2.215-.324*f+.010*(z-6);
}
const lt=(a,b,t)=>a+(b-a)*Math.max(0,Math.min(1,t));
function lookup(chain,x){
 if(x<=chain[0][0])return chain[0][1];
 for(let i=1;i<chain.length;i++)if(x<=chain[i][0]){const [a,h]=chain[i-1],[b,g]=chain[i];return lt(h,g,(x-a)/(b-a));}
 return chain.at(-1)[1];
}
const openRoad=[[-130,1.96],[-120,1.996],[-110,1.975],[-100,1.863],[-90,1.745],[-80,1.66],[-70,1.47],[-65,1.458]];
const curbSouth=[[-130.33,15.746],[-115,14.84],[-76.27,14.279],[-65,14.08]];
const southRoad=[[-130,2.279],[-120,2.152],[-100,2.03],[-80,1.862],[-70,1.801],[-65,1.75]];
export const westNorthY=(x,z)=>lookup(openRoad,x)+.075+Math.min(.041,Math.max(0,lookup(KENMORE_WEST_CURB,x)-z)*.017);
export const westSouthY=(x,z)=>lookup(southRoad,x)+.083+Math.min(.06,Math.max(0,z-lookup(curbSouth,x))*.02);
export function westRoadY(x,z){
 const O=lookup(KENMORE_WEST_CURB,x),N=lookup(openRoad,x),S=lookup(southRoad,x),D=lookup(curbSouth,x),J=6.0;
 if(z<J){const u=Math.min(1,Math.max(0,(z-O)/(J-O)));return lt(N,westRefugeY(x,J)-.08,u)+Math.sin(u*Math.PI)*.043;}
 return lt(westRefugeY(x,J)-.08,S,(z-J)/(D-J));
}
