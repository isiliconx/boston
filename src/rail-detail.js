import {BufferGeometry,Float32BufferAttribute,Color,Vector3} from 'three';

// Authored visual approximations, not trackwork standards or as-built CAD.
// Dimensions are relative to the simulated rail center and tread at y=0.
const color=hex=>new Color(hex).toArray();
const V=(p)=>new Vector3(...p);
const unitY=new Vector3(0,1,0);
const mix=(a,b,t)=>a+(b-a)*t;
const TAU=2*Math.PI;
class Foundry{
  constructor(){this.vertices=[];this.normals=[];this.col=[];this.uv=[]}
  tri(a,b,c,rgb,ns=null){
    const n=ns?null:V(b).sub(V(a)).cross(V(c).sub(V(a))).normalize().toArray();
    for(const [i,p] of [a,b,c].entries()){
      this.vertices.push(...p);this.col.push(...rgb);this.normals.push(...(ns?ns[i]:n));
      this.uv.push(p[0]+.5,Math.abs(n?.[1]??1)>.5?p[2]+.5:p[1]+.5);
    }
  }
  quad(a,b,c,d,rgb,n=null){
    this.tri(a,b,c,rgb,n&&[n[0],n[1],n[2]]);
    this.tri(a,c,d,rgb,n&&[n[0],n[2],n[3]]);
  }
  block(x,y,z,w,h,l,rgb){
    const u=x-w/2,v=x+w/2,a=y-h/2,b=y+h/2,f=z-l/2,k=z+l/2;
    this.quad([u,b,k],[v,b,k],[v,b,f],[u,b,f],rgb);
    this.quad([u,a,f],[v,a,f],[v,a,k],[u,a,k],rgb);
    this.quad([u,a,k],[u,b,k],[u,b,f],[u,a,f],rgb);
    this.quad([v,a,f],[v,b,f],[v,b,k],[v,a,k],rgb);
    this.quad([u,a,f],[u,b,f],[v,b,f],[v,a,f],rgb);
    this.quad([v,a,k],[v,b,k],[u,b,k],[u,a,k],rgb);
  }
  bar(pts,r,rgb,sides=5){
    const loops=pts.map((p,i)=>{
      const tangent=V(pts[Math.min(i+1,pts.length-1)]).sub(V(pts[Math.max(i-1,0)])).normalize();
      const u=tangent.clone().cross(unitY).normalize(),v=tangent.clone().cross(u).normalize();
      return Array.from({length:sides},(_,j)=>{
        const a=TAU*j/sides,n=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));
        return [V(p).addScaledVector(n,r).toArray(),n.toArray()];
      });
    });
    for(let i=1;i<loops.length;i++)for(let j=0;j<sides;j++){
      const k=(j+1)%sides,q=[loops[i-1][j],loops[i-1][k],loops[i][k],loops[i][j]];
      this.quad(...q.map(m=>m[0]),rgb,q.map(m=>m[1]));
    }
    // Retain a real silhouette on the exposed/low end of each forged toe.
    for(let j=1;j<sides-1;j++){
      this.tri(loops[0][0][0],loops[0][j+1][0],loops[0][j][0],rgb);
      const m=loops.at(-1);this.tri(m[0][0],m[j][0],m[j+1][0],rgb);
    }
  }
  geometry(name,colored=true){
    const g=new BufferGeometry();
    g.name=name;
    g.setAttribute('position',new Float32BufferAttribute(this.vertices,3));
    g.setAttribute('normal',new Float32BufferAttribute(this.normals,3));
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    if(colored)g.setAttribute('color',new Float32BufferAttribute(this.col,3));
    g.computeBoundingBox();g.computeBoundingSphere();
    return g;
  }
}

const rusted=color(0x7d4430),oldMetal=color(0x4c423a),captive=color(0x915b43);
const shoe=color(0x66574a),bolt=color(0x4b4540),rubber=color(0x252624);
const insulator=color(0x9a8872),resilientToe=color(0x484742),olderToe=color(0x665147);

export function makeRailFastener(kind='spring',lod='detail'){
  if(!['spring','resilient','spike'].includes(kind))throw new RangeError('Unknown rail fastening visual family');
  const f=new Foundry(),detailed=lod==='detail';
  const resilient=kind==='resilient';
  f.block(0,-.163,0,resilient?.288:.263,.018,resilient?.228:.208,resilient?rubber:shoe);
  if(resilient&&detailed)f.block(0,-.153,0,.259,.010,.193,shoe);
  for(const side of [-1,1]){
    if(kind==='spike'){
      f.block(side*.089,-.132,side*.024,.051,.042,.061,olderToe);
      if(detailed)f.block(side*.083,-.105,side*.025,.038,.018,.027,bolt);
    }else if(!detailed){
      // The forged silhouette uses two faces at remote distances, not
      // four shadow-casting blocks and a batch for each material.
      f.quad([side*.052,-.135,-.037],[side*.052,-.135,.037],
        [side*.132,-.095,.043],[side*.132,-.095,-.043],resilient?captive:rusted);
      f.quad([side*.132,-.095,.043],[side*.132,-.095,-.043],
        [side*.159,-.15,-.052],[side*.159,-.15,.052],oldMetal);
    }else{
      const flip=resilient?-side:side;
      // Threadless steel: small inner toe, an elevated spring loop and a
      // driven tail in the receiving shoulder. Both sides mirror around steel.
      const pts=[[.050,-.136,.032],[.084,-.130,.049],[.136,-.103,.031],
        [.149,-.101,-.010],[.136,-.109,-.043],[.108,-.129,-.019],
        [.125,-.135,.016]].map(([x,y,z])=>[side*x,y,flip*z]);
      f.bar(pts,.0108,resilient?captive:rusted,4);
      f.block(side*.118,-.137,-flip*.032,.063,.030,.082,oldMetal);
      const a=side*.058,z=flip*.026;
      f.quad([a-.014,-.139,z+.028],[a+.014,-.139,z+.028],[a+.014,-.139,z-.028],[a-.014,-.139,z-.028],resilient?resilientToe:insulator);
      if(resilient){
        const x=side*.115,at=flip*.070;
        f.quad([x-.016,-.124,at+.012],[x+.016,-.124,at+.012],[x+.016,-.124,at-.012],[x-.016,-.124,at-.012],bolt);
      }
    }
  }
  return f.geometry('Rail fastener '+kind+' '+lod);
}

export function makeSleeper(concrete=false){
  const f=new Foundry(),white=[1,1,1],bevel=concrete?.07:.055;
  const loop=(yy,x,z)=>[[-x,yy,-z],[x,yy,-z],[x,yy,z],[-x,yy,z]];
  const rings=[loop(-.5,.47,.46),loop(-.42,.5,.5),loop(.32,.496,.49),loop(.5,.5-bevel,.5-bevel)];
  for(let j=1;j<rings.length;j++)for(let i=0;i<4;i++){
    const k=(i+1)%4;
    f.quad(rings[j-1][i],rings[j][i],rings[j][k],rings[j-1][k],white);
  }
  const [a,b,c,d]=rings.at(-1);
  f.quad(d,c,b,a,white);
  const [a0,b0,c0,d0]=rings[0];f.quad(a0,b0,c0,d0,white);
  return f.geometry(concrete?'Beveled precast sleeper':'Worn timber crosstie',false);
}

export function makeDrainCover(){
  const f=new Foundry(),cast=color(0x363430),patina=color(0x595347);
  f.block(-.079,0,0,.024,.016,.59,cast);f.block(.079,0,0,.024,.016,.59,cast);
  for(const d of [-.282,.282])f.block(0,0,d,.182,.018,.025,cast);
  for(let j=-3;j<=3;j++)f.block(0,.002,j*.071,.149,.014,.023,patina);
  return f.geometry('Open-slot cast drain cover');
}
export function makeInsulator(atDistance=false){
  const f=new Foundry(),core=color(0xb0a28c),rib=color(0xc4b59d),cap=color(0x514940);
  f.block(0,-.146,0,.156,.028,.108,cap);
  if(atDistance){
    f.block(0,-.044,0,.095,.171,.077,core);
    f.block(0,-.03,0,.144,.025,.104,rib);
    return f.geometry('Molded third rail insulator far');
  }
  f.block(0,-.121,0,.125,.028,.100,cap);
  const levels=[[-.110,.058],[-.096,.064],[-.090,.077],[-.082,.068],[-.071,.053],
    [-.052,.053],[-.045,.071],[-.035,.077],[-.028,.061],[-.018,.052],
    [.004,.052],[.011,.071],[.019,.077],[.027,.061],[.038,.052],[.056,.054]];
  for(let k=1;k<levels.length;k++)for(let j=0;j<6;j++){
    const p=([y,x],j)=>{const a=j*TAU/6;return [Math.cos(a)*x,y,Math.sin(a)*x*.74]};
    f.quad(p(levels[k-1],j+1),p(levels[k-1],j),p(levels[k],j),p(levels[k],j+1),
      levels[k][1]>.066?rib:core);
  }
  f.block(0,.066,0,.146,.031,.081,cap);
  return f.geometry('Molded third rail insulator detail');
}

export const railHardwareFamilies={
  spring:{detail:makeRailFastener('spring'),far:makeRailFastener('spring','far')},
  resilient:{detail:makeRailFastener('resilient'),far:makeRailFastener('resilient','far')},
  spike:{detail:makeRailFastener('spike'),far:makeRailFastener('spike','far')},
};
export const sleeperForms={wood:makeSleeper(),concrete:makeSleeper(true)};
export const drainCover=makeDrainCover();
export const contactInsulator={detail:makeInsulator(),far:makeInsulator(true)};

// A damp shoulder is a continuous change across a portal, not a chunk seam.
export function portalBlend(d,start,end){
  const x=Math.max(0,Math.min(1,Math.min(d-start,end-d)/38));
  return 1-x*x*(3-2*x);
}

export const runningRailGaugeCenter=.75;
export function sleeperAppearance(key,d,{tunnel=false,poured=false,bridge=false,orange=false,light=false}={}){
  const group=Math.floor(d/(light?34:47));
  const noise=(n)=>{const x=Math.sin(n*12.617+13.113)*31739.193;return x-Math.floor(x)};
  const a=noise(key+21.79),patch=noise(group-67.41);
  const concrete=poured||orange||(!tunnel&&light&&!bridge&&patch>.77);
  const replacement=patch>.82?(a>.17):a>.93;
  const age=bridge?(replacement?.90:.73):(mix(.63,.85,a)+(replacement?.16:0));
  return {concrete,kind:poured?'resilient':!concrete&&!replacement&&patch<.23?'spike':'spring',
    replacement,age,tint:a};
}
