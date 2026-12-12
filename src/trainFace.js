import {frame,rrect,silk,mix,clamp} from './trainGeo.js';
import {bodyHalf,roofY} from './trainBody.js';
import {carSideX,insideFloor} from './trainSpec.js';

export function frontOffset(p,x,y) {
  const u=clamp(Math.abs(x)/carSideX(p,Math.min(y,p.shoulder)),0,1);
  const cy=p.articulated||p.heritage?.213:p.id==='blue'?.16:.052;
  const rake=clamp((y-p.windowBottom)/(p.shoulder-p.windowBottom));
  return p.nose*(Math.pow(u,p.heritage?2.95:3.6)+cy*rake*(1-u));
}
function skinOutline(p) {
  const shell=[];
  for(const s of [1,-1]) {
    const ys=[p.sill,p.threshold,p.windowBottom,p.windowTop,p.shoulder];
    if(s<0)ys.reverse();
    for(const y of ys)shell.push([s*carSideX(p,y),y]);
    if(s>0)for(let i=1;i<=19;i++){
      const a=1-i*.1;
      shell.push([a*carSideX(p,p.shoulder),roofY(p,a)]);
    }
  }
  return shell;
}
function faceLamp(b,m,p,Z,x,y,r=.096,key='headlight',seg=18) {
  const z=Z(x,y), direction=z<0?-1:1;
  b.rod(m.rubber,[x,y,z-direction*.025],[x,y,z+direction*.043],r*1.22,seg);
  b.rod(m.chrome,[x,y,z+direction*.036],[x,y,z+direction*.065],r*1.10,seg);
  b.rod(m.dial,[x,y,z+direction*.062],[x,y,z+direction*.082],r*.91,seg);
  b.rod(m[key],[x,y,z+direction*.081],[x,y,z+direction*.086],r*.735,seg);
  for(let i=0;i<3;i++){
    const k=(i-1)*r*.32;
    b.rod(m.chrome,[x+k,y-r*.65,z+direction*.088],[x+k,y+r*.65,z+direction*.088],.003,4);
  }
}
function wiper(b,m,p,Z,x,y,w,h,s) {
  const dir=Z(x,y)<0?-1:1;
  const a=[x,y,Z(x,y)+dir*.032];
  const x2=x+s*w*.47,y2=y+h*.52;
  const end=[x2,y2,Z(x2,y2)+dir*.048];
  b.rod(m.rubber,a,end,.017,7);
  b.rod(m.chrome,a,[mix(x,x2,.81),mix(y,y2,.81),mix(a[2],end[2],.81)],.009,6);
  b.rod(m.rubber,[x2+s*.087,y2+h*.35,Z(x2,y2)+dir*.058],[x2-s*.082,y2-h*.13,Z(x2,y2)+dir*.056],.014,6);
}
const rect=(x0,y0,x1,y1,r=.045)=>[x0,y0,x1,y1,r];
export function endFace({b,p,m,atlas,front=true,operating=false,lights='off'}) {
  const sign=front?-1:1, H=bodyHalf(p), hw=p.width*.5, mid=p.threshold;
  const isCRRC=p.id==='red'||p.id==='orange', isBlue=p.id==='blue';
  const isLegacy=p.id==='red18'||p.heavyOld, isPCC=p.heritage, isT7=p.id==='type7', isT8=p.id==='type8', isT9=p.id==='type9';
  const simplified=!operating&&!p.articulated&&!p.heritage;
  const Z=(x,y,off=0)=>sign*(H-frontOffset(p,x,y)+off);
  const pr=offset=>Object.assign((x,y)=>[x,y,Z(x,y,offset)],{resolution:[p.heritage?.155:.229,.590]});
  const pane=(w,off,k,f=.026)=>{
    const [a,c,b0,d,r]=w;
    frame(b,k,a-f,c-f,b0+f,d+f,r+f,f*1.95,pr(off));
    b.shape(m.glass,rrect(a+f*.46,c+f*.46,b0-f*.46,d-f*.46,r),[],pr(off-.020));
  };
  let wins=[];
  if(isPCC){
    const wb=p.windowBottom-.018,wt=p.windowTop-.015;
    wins=front?[rect(-hw*.843,wb+.054,-hw*.584,wt-.082,.053),rect(-hw*.546,wb,-.041,wt,.091),rect(.044,wb,hw*.551,wt,.091),rect(hw*.591,wb+.054,hw*.844,wt-.082,.055)]:
      [rect(-hw*.77,wb+.08,-hw*.325,wt-.06,.062),rect(-hw*.284,wb+.06,hw*.284,wt,.064),rect(hw*.325,wb+.08,hw*.77,wt-.06,.061)];
  } else if(p.articulated) {
    const wb=isT9?1.482:isT8?1.55:1.705,wt=isT9?2.979:isT8?2.856:2.802;
    if(isT7)wins=[rect(-hw*.75,wb,-.03,wt,.103),rect(.029,wb,hw*.75,wt,.103)];
    else if(isT8)wins=[rect(-hw*.775,wb,hw*.775,wt,.143)];
    else wins=[rect(-hw*.804,wb,hw*.804,wt,.153)];
  } else {
    const wb=p.windowBottom-.058,wt=p.windowTop+.017;
    wins=[
      rect(-hw*(isBlue?.826:.842),wb,-hw*.335,wt,isBlue?.04:.081),
      rect(-hw*.242,wb+.036,hw*.242,wt-.038,.081),
      rect(hw*.335,wb,hw*(isBlue?.826:.842),wt,isBlue?.04:.081),
    ];
    if(simplified)wins=[rect(-hw*.225,wb,hw*.225,wt,.054)];
  }
  const hull=skinOutline(p), holes=wins.map(a=>rrect(...a));
  const baseFace=isCRRC?m.paint:isPCC?m.shell:isT7?m.shell:m.face;
  b.shape(baseFace,hull,holes,pr(.004));
  if(operating)b.shape(m.polymer,hull.map(([x,y])=>[x*.998,y]),holes,pr(-.061));
  if(isCRRC||isT8||isT9) {
    const low=isCRRC?p.sill+.128:p.sill+.052;
    const xmax=isCRRC?hw*.888:hw*.91;
    const top=p.shoulder-(isCRRC?.011:.043);
    const xlo=isCRRC?hw*.745:xmax*.91;
    const mask=[[-xlo,low],[xlo,low],[xmax,low+.31],[xmax-.015,top-.18],[xmax-.119,top+.01],
      [xmax*.47,top+(p.H-p.shoulder)*.714],[0,p.H-(isCRRC?.064:.040)],[-xmax*.47,top+(p.H-p.shoulder)*.714],[-xmax+.119,top+.01],[-xmax+.015,top-.18],[-xmax,low+.31]];
    b.shape(isCRRC?m.face:m.rubber,mask,holes,pr(.015));
    if(!isCRRC) {
      const y=isT8?1.46:1.36,d=isT8?.44:.37;
      const horn=[[-hw*.56,y],[-hw*.78,y-d],[-hw*.80,y-d-.20],[hw*.80,y-d-.20],[hw*.78,y-d],[hw*.56,y]];
      b.shape(m.paint,horn,[],pr(.027));
    }
    if(isCRRC){
      // Grained black lower bumper and current clearance ribs.
      for(let i=0;i<4;i++)for(const s of [-1,1]) {
        const y=p.sill+.075+i*.058, x=s*(hw*.27+i*.018),v=s*hw*.635;
        b.rod(i%2?m.wheel:m.primer,[x,y,Z(x,y)+sign*.027],[v,y,Z(v,y)+sign*.028],.025,5);
      }
      if(!simplified){
        b.shape(m.rubber,rrect(-hw*.28,mid+.044,hw*.28,p.windowTop+.052,.071),[rrect(...wins[1])],pr(.023));
        frame(b,m.wheel,-hw*.283,mid+.05,hw*.283,p.windowTop+.058,.066,.021,pr(.034));
        for(const s of [-1,1]){
          const x=s*hw*.33,z=Z(x,mid+.55)+sign*.065;
          b.rod(m.chrome,[x,mid+.14,z],[x,mid+1.40,z],.015,7);
          const w1=s*hw*.56,w2=s*hw*.929;
          for(const y of [mid+.271,mid+.427]){
            b.rod(m.silver,[w1,y,Z(w1,y)+sign*.077],[w2,y,Z(w2,y)+sign*.077],.032,6);
          }
          b.rod(m.chrome,[w2,mid+.23,Z(w2,mid+.23)+sign*.08],[w2,mid+.49,Z(w2,mid+.49)+sign*.08],.014,7);
        }
      }
    }
  }
  if(isBlue||isLegacy) {
    const low=p.heavyOld?p.sill+.084:p.id==='red18'?p.threshold+.115:mid+.071;
    const hi=p.heavyOld?p.windowBottom-.076:p.id==='red18'?p.windowBottom-.216:mid+.53;
    const stripe=[[-carSideX(p,low)*.996,low],[carSideX(p,low)*.996,low],[hw*(p.heavyOld?.967:.884),hi],[-hw*(p.heavyOld?.967:.884),hi]];
    b.shape(m.paint,stripe,[],pr(.014));
    const x=hw*.256;
    frame(b,m.rubber,-x,mid+.038,x,p.windowTop+.052,.068,.024,pr(.028));
    if(!simplified)for(const [a,y] of [[-x-.02,mid+.66],[x+.02,mid+.66]]){
      const z=Z(a,y)+sign*.043;
      b.rod(m.chrome,[a,y-.44,z],[a,y+.44,z],.013,5);
    }
  }
  if(isPCC) {
    const y=p.windowBottom-.15;
    const lower=[[-carSideX(p,p.sill),p.sill],[carSideX(p,p.sill),p.sill],[carSideX(p,mid),mid],[carSideX(p,y),y],[-carSideX(p,y),y],[-carSideX(p,mid),mid]];
    const dense=[];for(let i=0;i<lower.length;i++){
      const L=lower[i],R=lower[(i+1)%lower.length];
      for(let j=0;j<10;j++)dense.push([mix(L[0],R[0],j*.1),mix(L[1],R[1],j*.1)]);
    }
    b.shape(m.paint,dense,[],pr(.026));
    for(let i=0;i<22;i++){
      const a=mix(-hw*.923,hw*.923,i/22),c=mix(-hw*.923,hw*.923,(i+1)/22);
      for(const [y0,r,mat] of [[y+.042,.028,m.rubber],[y+.008,.014,m.silver],[p.sill+.105,.031,m.rubber]])
        b.rod(mat,[a,y0,Z(a,y0)+sign*.026],[c,y0,Z(c,y0)+sign*.030],r,5);
    }
  }
  if(isT7) {
    const y=p.windowBottom-.32;
    b.shape(m.paint,[[-hw*.89,p.sill+.13],[hw*.89,p.sill+.13],[hw*.907,y],[-hw*.907,y]],[],pr(.024));
    b.rod(m.chrome,[-hw*.80,y,Z(-hw*.80,y)+sign*.025],[hw*.8,y,Z(hw*.80,y)+sign*.025],.012,6);
    const badge=-sign*hw*.267;
    silk(b,atlas,'accessible',[badge,y-.348,Z(badge,y-.348)+sign*.054],.145,.145,[sign,0,0]);
  }
  for(const win of wins)pane(win,.041,m.rubber,p.heritage?.019:.024);
  if(!simplified) {
    const textureRight=[sign,0,0];
    const y=p.windowTop+(isT9?.323:isT8?.20:isT7?.215:p.heritage?.17:.241);
    const w=isCRRC?hw*.955:hw*(isT9?1.41:isPCC?1.16:1.20),h=isCRRC?.270:.220;
    if(!isPCC||front){
      b.round(m.rubber,0,y,Z(0,y)+sign*.033,w+.020,h+.018,.069,.020);
      silk(b,atlas,'destination',[0,y,Z(0,y)+sign*.073],w,h,textureRight);
    }
    const serialY=isCRRC?mid+.29:isBlue?p.windowTop-.095:isT7?mid+.44:isT8?.96:isT9?1.16:isPCC?1.37:isLegacy?p.windowTop+.139:mid+.64;
    const serialX=isBlue||isLegacy?-sign*hw*.595:0;
    silk(b,atlas,'serial',[serialX,serialY,Z(serialX,serialY)+sign*.075],.322,.126,textureRight);
    if(p.articulated&&wins.length===1) {
      wiper(b,m,p,Z,-hw*.26,wins[0][1]+.06,hw*.46,.79,-1);
      wiper(b,m,p,Z,hw*.53,wins[0][1]+.09,hw*.44,.78,-1);
    } else {
      for(let i=0;i<wins.length;i++){
        const [a,bb,c,d]=wins[i];
        if(i===1&&!p.articulated&&!isPCC)continue;
        wiper(b,m,p,Z,(a+c)*.49,bb+.035,c-a,d-bb,i%2?1:-1);
      }
    }
  }
  if(isPCC) {
    faceLamp(b,m,p,Z,0,front?1.176:1.44,front?.103:.074,front?(lights==='lead'?'headlight':'dial'):'taillight');
    if(front)faceLamp(b,m,p,Z,0,p.H-.122,.062,lights==='lead'?'headlight':'dial');
  } else {
    for(const s of [-1,1]){
      const x=s*hw*(isCRRC?.678:isT9?.66:isT8?.791:.66);
      const y=isCRRC?mid+.196:isBlue?mid+.295:isT7?mid+.221:isT8?1.08:1.162;
      if(isCRRC) {
        faceLamp(b,m,p,Z,x*.88,y,.101,lights==='lead'?'headlight':'dial');
        for(const Y of [y+.250,p.windowTop+.247]) {
          const X=x*1.105,z=Z(X,Y)+sign*.044;
          const lit=lights==='tail'?m.taillight:lights==='lead'?m.dial:m.rubber;
          b.round(m.rubber,X,Y,z,.172,.191,.057,.021);
          for(let j=-1;j<=1;j++)b.box(lit,X+j*.044,Y,z+sign*.033,.022,.117,.015);
        }
      } else {
        faceLamp(b,m,p,Z,x,y,.086,lights==='lead'?'headlight':'dial');
        faceLamp(b,m,p,Z,x*(isLegacy?.70:.91),isBlue||isLegacy?p.windowTop+.241:isT9?y+.236:y+.217,.051,lights==='tail'?'taillight':'dial',12);
        if(isLegacy){
          faceLamp(b,m,p,Z,x*.61,y+.033,.046,lights==='tail'?'taillight':'dial',12);
          if(operating){
            for(const Y of [mid+.082,mid+.58])b.rod(m.silver,[x*.875,Y,Z(x*.875,Y)+sign*.072],[x*1.34,Y,Z(x*1.34,Y)+sign*.047],.019,6);
            b.rod(m.chrome,[x*1.337,mid+.077,Z(x*1.34,mid+.077)+sign*.050],[x*1.337,mid+.68,Z(x*1.34,mid+.68)+sign*.048],.023,7);
          }
        }
        if(isT9)faceLamp(b,m,p,Z,x*1.13,p.H-.260,.031,lights==='lead'?'headlight':'dial',10);
      }
    }
    if(isCRRC && lights!=='off') {
      const Y=p.H-.137;b.round(m.amber,0,Y,Z(0,Y)+sign*.039,.135,.047,.032,.012);
    }
  }
  if(!p.heritage) {
    b.round(m.primer,0,p.articulated?.43:mid-.43,sign*(H+.064),p.articulated?.48:.62,.158,.414,.038);
    b.round(m.wheel,0,p.articulated?.425:mid-.422,sign*(H+.26),.278,.182,.151,.034);
    b.box(m.rubber,-.03,p.articulated?.425:mid-.423,sign*(H+.336),.17,.104,.012);
    for(const s of [-1,1]){
      b.rod(m.wheel,[s*.172,p.articulated?.42:mid-.402,sign*(H-.193)],[s*.175,p.articulated?.39:mid-.416,sign*(H+.11)],.059,6);
      const hoses=p.articulated?[[s*.23,.62,sign*(H-.15)],[s*.43,.46,sign*(H-.06)],[s*.35,.26,sign*(H+.055)],[s*.29,.36,sign*(H+.234)]]:
        [[s*.23,mid-.26,sign*(H-.15)],[s*.43,mid-.41,sign*(H-.06)],[s*.35,mid-.57,sign*(H+.055)],[s*.29,mid-.53,sign*(H+.234)]];
      b.tube(m.rubber,hoses,.027,6);
    }
  }
}
