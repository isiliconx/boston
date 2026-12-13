import * as T from 'three';
import {addBox,building,boundsOf,unpack} from './city-geometry.js';
import {hash} from './city-materials.js';

// MassGIS roofprint 27414559 groups the Miscela block with part of the
// station canopy and its two crossings. The compound polygon crosses the
// rail clearance and was being dropped in its entirety by the city.
export const ASSEMBLY_ROOFS=new Set([27414559,27414380,27414422,27410690]);
const C=n=>new T.Color(n);
const railPoints=[
 // Authority/route names and alignment checked against OpenStreetMap ways
 // 1425093880, 50524763 and 81275280 and the MassGIS spring 2025 orthophoto.
 [[-71.077055,42.391835],[-71.077086,42.392156],[-71.077130,42.392586],[-71.077178,42.393091],[-71.077216,42.393522],[-71.077227,42.393873]],
 [[-71.076931,42.391141],[-71.076963,42.391554],[-71.077003,42.391992],[-71.077037,42.392335],[-71.077073,42.392706],[-71.077115,42.393166],[-71.07715,42.393516],[-71.077167,42.39387]],
 [[-71.076887,42.391265],[-71.076926,42.391749],[-71.076972,42.392207],[-71.077008,42.392547],[-71.077047,42.392757],[-71.077074,42.392894],[-71.077102,42.393037]]
];
// Clip back from the track as it swings north, retaining the building west
// of Great River Road; no part of the station roof is used as a city wall.
function clipRoof(ring){
 const clearance=([x,z])=>x-(-1442.1+.075*(z+4040));
 const out=[];
 for(let j=0;j<ring.length;j++){
  const a=ring[j],b=ring[(j+1)%ring.length],u=clearance(a),v=clearance(b);
  if(u<=0)out.push(a);
  if((u<0&&v>0)||(u>0&&v<0)){
   const m=u/(u-v);out.push([a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m]);
  }
 }
 // The small southern spur belongs to the station bridge, not the block.
 // Keeping it would join two components by overlapping closing edges.
 return out.filter(([,z])=>z<=-4029.6);
}
export function assemblyRoofs(bat,data,terrain){
 const candidates=[
  ['-4,-11',27414559,23.6,13], // Miscela's approximately seven-storey streetwall
  ['-4,-11',27414380,19.8,2], // Montaje's existing low podium facing Foley
  ['-4,-11',27414422,44.5,8], // 13-storey Gensler MGB campus
  ['-4,-10',27410690,21.0,5], // connected parking garage, not an office tower
 ];
 const authored=[];
 for(const [key,id,h,style] of candidates){
  const rec=data.tiles[key]?.b?.find(r=>r[3]===id);
  if(!rec)continue;
  const [ix,iz]=key.split(',').map(v=>Number(v)*data.tileSize);
  let poly=unpack(rec[4],data.scale).map(r=>r.map(([x,z])=>[x+ix,z+iz]));
  if(id===27414559)poly=poly.map(clipRoof).filter(r=>r.length>=3);
  if(!poly.length)continue;
  const [u,v,x,z]=boundsOf(poly[0]),y=terrain((u+x)*.50,(v+z)*.50)-.108;
  building(bat,poly,h,style,id,'near',y,0,true,false,null);
  authored.push(id);
 }
 // Slimmer built tower envelopes preserve the courtyard openings. Their
 // feet extend to the ground, not across the top of a neighboring podium.
 // Checked against OpenStreetMap building parts 1279211166/1279211169.
 for(const [x,z,w,d,yaw,p,top,style,id] of [
  [-1461.8,-4112.7,14.6,27.7,-.204,[[-1458.8,-4142.01],[-1476.32,-4138.61],[-1463.91,-4075.68],[-1446.30,-4078.97],[-1451.78,-4099.18],[-1449.73,-4100.15]],74.4,17,27414559],
  [-1496.6,-4235.8,42,14.8,-.203,[[-1482.66,-4249.16],[-1540.83,-4237.75],[-1540.33,-4216.94],[-1493.78,-4226.64],[-1448.04,-4235.67],[-1448.09,-4256.62]],72.3,17,27414380]
 ]){
  if(!authored.includes(id))continue;
  const y=terrain(x,z)-.08;
  building(bat,[p],top,style,id+290000000,'far',y,0,false);
  addBox(bat.trim,x,y+top-.06,z,w*.78,1.08,d*.63,C(0xa7a7a0),yaw,bat.roof);
  addBox(bat.trim,x+5.4,y+top+.81,z,w*.42,.64,d*.37,C(0x757d7d),yaw,bat.roof);
 }
 return authored.length;
}
export function addAssemblyCorridor(bat,project,terrain){
 const up=[0,1,0],rust=C(0x695348),head=C(0xb5afa3),gravel=C(0x85786c),plate=C(0x58554e),
 wood=C(0x4c453a),concrete=C(0x8c8980),iron=C(0x333a3a),pin=C(0x4f5752);
 const uv=[[0,0],[1,0],[1,1],[0,1]];
 const to=rows=>rows.map(([lon,lat])=>{const {x,z}=project(lon,lat);return [x,z]});
 function sample(points,step,f){
  let traveled=0;
  for(let j=1;j<points.length;j++){
   const a=points[j-1],b=points[j],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
   if(l<.02)continue;
   const p=(d,w=0)=>{
    const x=a[0]+dx*d/l-dz/l*w,z=a[1]+dz*d/l+dx/l*w;
    return [x,terrain(x,z),z];
   };
   const n=Math.max(1,Math.ceil(l/step)),yaw=Math.atan2(dz,dx);
   for(let k=0;k<n;k++)f(p,k*l/n,(k+1)*l/n,yaw,traveled+k*l/n,[-dz/l,0,dx/l]);
   traveled+=l;
  }
 }
 const lift=(p,h)=>[p[0],p[1]+h,p[2]];
 // A broad shoulder of finer stone connects neighboring ridges instead
 // of leaving pale, flat turf between the sidings and the main line.
 sample(to(railPoints[1]),3.2,(p,a,b)=>{
  const base=[p(a,-5.4),p(a,7.1),p(b,7.1),p(b,-5.4)];
  bat.trackBallast.quad(...base.map(q=>lift(q,.041)),up,base.map(q=>[q[0]*.45,q[2]*.45]),C(0x786d63));
 });
 for(let r=0;r<railPoints.length;r++){
  const points=to(railPoints[r]);
  sample(points,2.8,(p,a,b,yaw,at,normal)=>{
   const across=(r===1?1.73:1.60),crown=1.23,ridge=.143;
   const shoulder=gravel.clone().multiplyScalar(.88+.09*hash(Math.floor(at),r+61));
   const highs=[[-across,.024],[-crown,.115],[-.68,ridge],[.68,ridge],[crown,.115],[across,.024]];
   for(let i=1;i<highs.length;i++){
    const [[lo,lh],[hi,hh]]=[highs[i-1],highs[i]],s=[p(a,lo),p(a,hi),p(b,hi),p(b,lo)];
    const slope=(hh-lh)/(hi-lo),n=new T.Vector3(-normal[0]*slope,1,-normal[2]*slope).normalize().toArray();
    bat.trackBallast.quad(lift(s[0],lh),lift(s[1],hh),lift(s[2],hh),lift(s[3],lh),n,
     s.map(q=>[q[0]*.59,q[2]*.59]),i===1||i===5?shoulder:gravel);
   }
   const surf=(lo,hi,z,mat,color)=>{
    const s=[p(a,lo),p(a,hi),p(b,hi),p(b,lo)];
    mat.quad(...s.map(q=>lift(q,z)),up,s.map(q=>[q[0]*.38,q[2]*.38]),color);
   };
   for(const sign of [-1,1]){
    const w=sign*.7175;
    surf(w-.070,w+.070,.197,bat.trim,rust);
    surf(w-.031,w+.031,.286,bat.trim,head);
    const q=[p(a,w),p(b,w)];
    bat.trim.quad(lift(q[0],.188),lift(q[1],.188),lift(q[1],.283),lift(q[0],.283),normal,uv,rust);
    bat.trim.quad(lift(q[0],.188),lift(q[1],.188),lift(q[1],.283),lift(q[0],.283),normal.map(v=>-v),uv,rust);
   }
   const n=Math.max(1,Math.round((b-a)/.655));
   for(let k=0;k<n;k++){
    const step=a+(k+.5)*(b-a)/n,[x,y,z]=p(step);
    const c=wood.clone().multiplyScalar(.83+.27*hash(Math.floor(at*7+k),r*217));
    addBox(bat.trim,x,y+.083,z,.199,.110,2.39,c,yaw);
    for(const side of [-1,1]){
     const w=side*.7175,corners=[p(step-.102,w-.122),p(step-.102,w+.122),p(step+.102,w+.122),p(step+.102,w-.122)];
     bat.trim.quad(...corners.map(v=>lift(v,.198)),up,uv,plate);
    }
   }
  });
 }
 // Great River Road's dark fence on a low wall plus the separate park-side
 // boundary beyond the auxiliary tracks. Avoid gating the public walkways.
 const fences=[
  [to([[-71.077421,42.391796],[-71.077479,42.39242],[-71.077548,42.393062],[-71.07756,42.393259]]),true],
  [to([[-71.076871,42.391883],[-71.076944,42.392511],[-71.077009,42.393144],[-71.077038,42.393409]]),false],
 ];
 for(const [points,wall] of fences)sample(points,2.81,(p,a,b,yaw,_at,n)=>{
  const L=p(a),R=p(b),M=p((a+b)*.5),H=wall?.43:.065,top=wall?1.58:1.75;
  const sheet=(aa,bb,up,down,c)=>{
   bat.trim.quad(lift(aa,down),lift(bb,down),lift(bb,up),lift(aa,up),n,uv,c);
   bat.trim.quad(lift(aa,down),lift(bb,down),lift(bb,up),lift(aa,up),n.map(q=>-q),uv,c);
  };
  if(wall){
   const A=p(a,.108),B=p(b,.108),U=p(a,-.108),V=p(b,-.108);
   sheet(A,B,H,0,concrete);sheet(U,V,H,0,concrete);
   bat.trim.quad(lift(A,H),lift(B,H),lift(V,H),lift(U,H),up,uv,concrete);
  }
  sheet(L,R,top,top-.067,iron);sheet(L,R,H+.106,H+.045,iron);
  const count=Math.max(1,Math.ceil((b-a)/(wall?.146:.22)));
  for(let k=0;k<count;k++){
   const s=a+(k+.5)*(b-a)/count;
   sheet(p(s-.019),p(s+.019),top+.021,H+.07,k%3===0?pin:iron);
  }
  addBox(bat.trim,M[0],M[1]+H,M[2],.059,top-H+.035,.065,iron,yaw);
 });
}
