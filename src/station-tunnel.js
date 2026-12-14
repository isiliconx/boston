// Reference-studied MBTA tunnel families, not a survey or a copy of infrastructure drawings.
import * as T from 'three';
import {maker,archPoints} from './station-geometry.js';
import {surface,glow,textureSign} from './station-materials.js';
import {turnMargin} from './station-navigation.js';
import {gaugeEnvelope,lineColor} from './station-profiles.js';

const wallR=2.135,baseY=-.56;
const ds={side:T.DoubleSide},vertex={...ds,vertexColors:true};
const hash=x=>{const f=Math.sin(x*35.289+65.67)*43719.28;return f-Math.floor(f)};
const periodic=(d,period)=>d-Math.round(d/period)*period;
const namesFor=(frame,d)=>{
  const stops=frame.path?.stops;
  if(!stops?.length)return [];
  let lo=0,hi=stops.length-1;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(stops[mid].d<=d)lo=mid;else hi=mid}
  return [stops[lo]?.name,stops[hi]?.name];
};
export function tunnelFamily(frame,route,d){
  const near=namesFor(frame,d),is=(...names)=>near.some(n=>names.includes(n));
  if(route==='Blue')return is('Aquarium')&&is('Maverick')?'harbor':is('Maverick')&&is('Airport')?'bluecut':'bluecity';
  if(route==='Orange')return is('Community College')||is('Sullivan Square')?'orangeportal':'orangecut';
  if(route.startsWith('Green'))return is('Boylston','Park Street','Government Center','Copley','Arlington','Hynes Convention Center')?'tremont':'greencut';
  if(route==='Red'){
    if(is('Alewife','Davis','Porter')&&!is('Central','Kendall/MIT'))return 'rednorth';
    if(is('Central','Kendall/MIT','Charles/MGH')&&!is('Park Street'))return 'cambridge';
    if(is('Broadway','Andrew'))return 'redsouth';
    return 'redcity';
  }
  return 'twin';
}
const families={
  cambridge:{kind:'box',skin:'tunnelboard',tone:'#625a4d',arch:5.11,ledges:.52,light:11.3,columns:true},
  rednorth:{kind:'box',skin:'tunnelcast',tone:'#625f53',arch:5.16,ledges:.56,light:12.25,columns:true},
  redcity:{kind:'twin',skin:'tunnelcast',tone:'#574d43',arch:5.19,ledges:.35,light:13.7},
  redsouth:{kind:'vault',skin:'tunnelcast',tone:'#5d5145',arch:5.54,ledges:.41,light:15.2},
  bluecity:{kind:'twin',skin:'tunnelblock',tone:'#645d4f',arch:5.18,ledges:.38,light:15.4},
  bluecut:{kind:'box',skin:'tunnelboard',tone:'#625d53',arch:5.15,ledges:.48,light:13.45,columns:false},
  harbor:{kind:'vault',skin:'tunnelblock',tone:'#675e53',arch:5.89,ledges:.52,light:11.2,cold:true},
  orangecut:{kind:'box',skin:'tunnelboard',tone:'#62584b',arch:5.19,ledges:.53,light:10.5,columns:true},
  orangeportal:{kind:'vault',skin:'tunnelcast',tone:'#5b584b',arch:5.59,ledges:.48,light:13.8},
  tremont:{kind:'box',skin:'tunnelblock',tone:'#5a5044',arch:5.29,ledges:.45,light:12.8,beams:true,columns:true},
  greencut:{kind:'box',skin:'tunnelboard',tone:'#5e554b',arch:5.26,ledges:.44,light:13.0,beams:true},
  twin:{kind:'twin',skin:'tunnelcast',tone:'#56554c',arch:5.24,ledges:.37,light:12}
};
const option=(family)=>families[family]??families.twin;
const wallRipple=d=>.023*Math.sin(d*.19)+.019*Math.cos(d*.092+.8);
const vault=(l,r,c,spring)=>{
  const rise=c-spring,m=(l+r)*.5,h=(r-l)*.5;
  const rows=[baseY,.07,.54,1.07,1.58,2.10,2.56,spring].filter((y,i)=>i===0||y<spring-.042||i===7);
  return [...rows.map(y=>[l,y]),...Array.from({length:17},(_,i)=>{
    const a=(i+1)*Math.PI/18;return [m-h*Math.cos(a),spring+rise*Math.sin(a)];
  }),...rows.slice().reverse().map(y=>[r,y])];
};
const box=(l,r,c)=>{
  const ys=[baseY,.07,.55,1.09,1.62,2.15,2.72,3.28,3.81,4.28,c-.46];
  const arch=[ [l+.10,c-.27],[l+.28,c-.079],[l+.49,c-.018] ];
  const center=Array.from({length:7},(_,i)=>[l+(r-l)*(i+1)/8,c-.02*Math.pow((i-3)/4,2)]);
  return [...ys.map(y=>[l,y]),...arch,...center,...arch.slice().reverse().map(([x,y])=>[r-(x-l),y]),...ys.slice().reverse().map(y=>[r,y])];
};
const denseRound=(cx,l,r,c)=>{
  const row=archPoints(0,wallR,c);
  const arr=row.map(([x,y])=>[cx+x*(x<0?(cx-l)/wallR:(r-cx)/wallR),y]);
  const rise=arr[1][1];
  const ys=[baseY,.07,.54,1.06,1.59,2.13,2.71,3.25].filter(y=>y<rise-.04);
  return [...ys.map(y=>[l,y]),...arr.slice(1,-1),...ys.slice().reverse().map(y=>[r,y])];
};
export function tunnelSection(frame,route,d,primaryOnly=false,family=tunnelFamily(frame,route,d)){
  const cfg=option(family),s=frame(d).spacing??4.35;
  const marginL=turnMargin(frame,d,-1,route),marginR=turnMargin(frame,d,1,route);
  const w=wallR+wallRipple(d), crown=Math.max(gaugeEnvelope(route).boreY-.11,cfg.arch)+.035*Math.sin(d*.05);
  const L=w+marginL*.82,R=w+marginR*.82;
  if(primaryOnly)return [cfg.kind==='box'?box(-L,R,crown):denseRound(0,-L,R,crown)];
  if(cfg.kind==='box')return [box(-s-L,R,crown)];
  if(cfg.kind==='vault')return [vault(-s-L,R,crown,route==='Blue'?3.04:3.36)];
  return [
    denseRound(-s,-s-L,-s+Math.min(R,s*.5+.065),crown),
    denseRound(0,-Math.min(L,s*.5+.065),R,crown)
  ];
}
const lampPool=(d,x,y,cfg,side,boreOffset=0)=>{
  const near=periodic(d+(side<0?cfg.light*.5:0)+boreOffset,cfg.light);
  const yy=y-3.18;
  // Light fades sharply beyond the hardware and softly toward the
  // opposite bore. A run of fluorescent fittings isn't a global light.
  const core=Math.exp(-near*near*.196-yy*yy*.352);
  const penumbra=1/(1+near*near*.104+yy*yy*.49);
  const nearDrain=1-.21*Math.exp(-Math.max(y,0)*2.41);
  const contact=.95+.043*Math.sin(d*.397+x*.73+y*.52)+.026*Math.sin(d*.213-y*.41);
  const base=.265+.11*T.MathUtils.smoothstep(y,.0,2.5);
  return (base+core*.55+penumbra*.241)*contact*nearDrain;
};
function alongGrid(start,end,period,fn,phase=0){
  for(let j=Math.ceil((start+.001-phase)/period);j<=(end-.001-phase)/period;j++)fn(j*period+phase,j);
}
function circleLong(b,mat,start,end,point,r,segments=6){
  const rows=Array.from({length:segments+1},(_,i)=>{
    const a=i*Math.PI*2/segments;return (d,s)=>{const p=point(d,s);return [p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r];}
  });
  b.strip(start,end,rows,mat,{step:1.4,tileU:.85,tileD:3.6,shade:(x,y,d)=>.40+.19*Math.sin(d*.17+y*.8)**2});
}
function tunRefuge(b,side,d,x,mat,back){
  const s=side;
  const doorX=x-s*.052;
  b.box(back,doorX,1.18,d,.165,2.27,.955);
  b.box(mat,doorX-s*.101,1.17,d-.53,.21,2.36,.14);
  b.box(mat,doorX-s*.101,1.17,d+.53,.21,2.36,.14);
  b.box(mat,doorX-s*.101,2.36,d,.21,.16,1.19);
  b.box(back,doorX-s*.081,.119,d,.169,.227,1.02);
}
export function createAuthenticTunnel({route,start,end,frame,portalStart=false,portalEnd=false,quality='high'}) {
  if(end<start||!frame)throw new RangeError('Invalid tunnel span');
  const middle=(start+end)*.5,b=maker(frame,frame(middle).position.clone());
  b.frameAt.curve=frame.curve;b.frameAt.path=frame.path;
  const family=tunnelFamily(frame,route,middle),cfg=option(family),trim=cfg.kind==='box';
  const cache=new Map();
  const single=!!frame.terminalSingle&&end<=frame.terminalJoin+.51;
  const layout=d=>{
    if(!cache.has(d))cache.set(d,tunnelSection(b.frameAt,route,d,single,family));
    return cache.get(d);
  };
  const skin=surface(cfg.skin,cfg.tone,cfg.cold?.21:.172,vertex);
  const lip=surface('tunnelcast','#5e594f',.125,vertex);
  const soot=surface('tunnelboard','#595248',.098,vertex);
  const beam=surface('iron',cfg.beams?'#272925':'#4b483d',.038,{...ds,metalness:.22,patina:'iron'});
  const brick=surface('tunnelblock','#474039',.068,ds);
  const edgePaint=surface('plain','#b5a578',.12,vertex);
  const cable=surface('plain','#242321',.04,ds);
  const duct=surface('iron','#716451',.091,ds);
  const clampMat=surface('iron','#413d33',.029,{...ds,roughness:.79,metalness:.19});
  const drain=surface('iron','#232725',.037,{...ds,patina:'iron'});
  const seep=surface('tunnelcast',cfg.cold?'#777568':'#686255',.061,
    {...vertex,roughness:.36,metalness:.061});
  const scale=surface('tunnelcast',cfg.cold?'#8d8b78':'#7e7461',.107,
    {...vertex,roughness:.725,metalness:.018});
  const dark=surface('plain','#262a24',.03,ds);
  const enamel=surface('plain','#827358',.077,ds);
  const glass=glow(cfg.cold?'#e8e5d3':'#ffe8d0',1.46);
  const blue=glow('#5595cf',.75),amber=glow('#f4b26b',.60);
  const lampSteel=surface('iron','#484b45',.069,{...ds,metalness:.22,patina:'iron'});
  const lightLean=route.startsWith('Green')?.92:1;
  const sections=layout(start);
  let warningSign;
  const safetyTag=()=>warningSign??=textureSign(318,120,(c,w,h)=>{
    c.fillStyle='#bcb2a0';c.fillRect(0,0,w,h);
    c.fillStyle='#232725';c.fillRect(3,3,w-6,h-6);
    c.fillStyle=lineColor(route);c.fillRect(9,9,10,h-18);
    c.fillStyle='#eee4d2';c.font='700 42px Arial';c.fillText('CAUTION',30,53);
    c.fillStyle='#bdb8af';c.font='600 26px Arial';c.fillText('TRACK AREA',31,93);
  },.35);
  for(let i=0;i<sections.length;i++){
    const bore=i,arc=d=>layout(d)[i],ex=(d,s)=>arc(d)[s===1?arc(d).length-1:0][0];
    const rows=arc(start).map((_,j)=>d=>arc(d)[j]);
    const shift=bore*1.73;
    const shade=(x,y,d)=>{
      const side=x>(ex(d,1)+ex(d,-1))*.5?1:-1;
      return lampPool(d,x,y,cfg,side,shift)*lightLean;
    };
    const tinted=(x,y,d)=>{
      const value=shade(x,y,d),wet=Math.max(0,Math.sin(d*.207+x*.61));
      return [value*(cfg.cold?.94:1.025),value,value*(cfg.cold?1.044+.036*wet:.865+.072*wet)];
    };
    b.strip(start,end,rows,skin,{tileU:6.0,tileD:8.7,swapUV:true,step:quality==='low'?1.20:.91,shade:tinted});
    const feet=(d,s)=>ex(d,s);
    for(const s of [-1,1]){
      const W=cfg.ledges, Y=cfg.cold?.08:.13;
      const foot=d=>feet(d,s);
      const ledge=d=>foot(d)-s*W;
      const shiftWall=(n,d)=>foot(d)-s*n;
      b.strip(start,end,[d=>[foot(d)-s*.007,baseY],d=>[foot(d)-s*.007,.30],
        d=>[foot(d)-s*.007,.68],d=>[foot(d)-s*.007,1.22]],soot,
        {tileU:2.3,tileD:8.7,swapUV:true,step:1.22,shade:(x,y,d)=>
          tinted(x,y,d).map(q=>q*(.46+.46*T.MathUtils.smoothstep(y,-.24,1.22)))});
      b.strip(start,end,[(d)=>[ledge(d),-.37],(d)=>[ledge(d),Y-.052],d=>[ledge(d)+s*.027,Y],d=>[foot(d),Y]],lip,
        {tileU:.77,tileD:2.91,swapUV:true,shade:(x,y,d)=>shade(x,y,d)*.91});
      b.strip(start,end,[(d)=>[ledge(d)+s*.033,Y+.001],d=>[ledge(d)+s*.06,Y+.001]],edgePaint,
        {shade:(x,y,d)=>shade(x,y,d)*.68});
      // Asphaltic seep joint, mostly tucked under the lip. Landing/recesses are optical affordances only.
      b.strip(start,end,[d=>[ledge(d)-s*.115,-.29],d=>[ledge(d)+s*.007,-.29]],drain,{tileU:.19,tileD:2.2});
      if(quality!=='low')alongGrid(start,end,cfg.cold?8.53:15.39,(d,k)=>{
        // Broken mineral edges and shallow damp patches are decorative
        // material layers on the existing bench; never free-standing puddles.
        const a=Math.max(start+.01,d+(hash(k+s*.799)-.5)*2.1);
        const z=Math.min(end-.01,a+.72+hash(k*1.343+s)*2.56);
        if(z<a+.037)return;
        const inset=cfg.cold?.172:.139;
        const seam=(d,k)=>foot(d)-s*(inset+.035*Math.sin(d*.49+k));
        const mouth=d=>.08+.14*hash(k*2.37)+.05*Math.sin((d-a)/(z-a)*Math.PI);
        b.strip(a,z,[d=>[seam(d,k),Y+.0019],
          d=>[seam(d,k)-s*mouth(d),Y+.0019]],seep,{tileU:.30,tileD:1.06,step:.39,shade:tinted});
        if(k%2===0)b.strip(Math.max(start+.01,a-.17),Math.min(end-.01,z+.14),
          [d=>[seam(d,k)+s*.012,Y+.0024],d=>[seam(d,k)-s*.035,Y+.0024]],scale,
          {tileU:.29,tileD:1.03,step:.49,shade:(x,y,d)=>tinted(x,y,d).map(i=>i*.70)});
      },s===1?2.98:.64);
      const dense=s===1?[-.015,.067,.131,.195]:[-.021,.054];
      const cableYs=cfg.beams?[1.06,1.22,3.81]:cfg.cold?[1.54,1.68,3.21]:[1.17,1.39,3.38];
      for(const Y1 of cableYs){
        for(let j=0;j<(Y1>3?2:dense.length);j++){
          const r=Y1>3?.025:j===0?.036:.019;
          const z=bore*2+j*.91;
          circleLong(b,Y1>3?duct:cable,start,end,d=>[
            shiftWall(.105+j*.028,d),Y1+(dense[j]??0)-.037*(1-Math.cos((d+z)*Math.PI*(2/4.8)))*.5
          ],r,quality==='low'?4:6);
        }
      }
      alongGrid(start,end,4.8,(d,k)=>{
        const x=shiftWall(.085,d);
        const Y1=cableYs[0];
        b.box(clampMat,x,Y1+.095,d,.144,.40,.066);
        b.box(dark,x-s*.03,Y1+.22,d,.160,.036,.12);
        b.box(clampMat,x,cableYs[2]-.021,d,.172,.14,.056);
        if(k%3===0){
          b.box(drain,ledge(d)+s*.19,Y+.002,d,.245,.015,.49);
          for(let j=-2;j<=2;j++)b.box(lip,ledge(d)+s*.185,Y+.013,d+j*.072,.19,.010,.023);
        }
      },s===1?.09:1.41);
      alongGrid(start,end,cfg.light,(d,k)=>{
        const x=shiftWall(.191,d),Y1=3.28+.06*(hash(k+s)-.5);
        b.box(lampSteel,x,Y1,d,.31,.18,.625);
        b.box(glass,x-s*.083,Y1-.092,d,.104,.022,.52);
        b.box(glass,x-s*.163,Y1-.041,d,.018,.072,.501);
        for(const q of [-1,1]){
          b.box(dark,x-s*.16,Y1-.03,d+q*.187,.026,.115,.025);
          if(quality!=='low')b.box(lampSteel,x-s*.093,Y1+.071,d+q*.282,.28,.037,.059);
        }
        if(k%3===0){
          const h=2.54;b.box(enamel,shiftWall(.108,d),h,d,.148,.33,.228);
          b.box(dark,shiftWall(.197,d),h,d,.023,.268,.195);
          b.box(cfg.cold?blue:amber,shiftWall(.214,d),h+.029,d,.015,.028,.076);
        }
      },(s<0?-cfg.light*.5:0)-shift);
      alongGrid(start,end,36.1,(d,k)=>{
        const x=foot(d);
        if(k%2===0){
          tunRefuge(b,s,d,x,brick,dark);
          if(s===1&&k%4===0)b.sign(safetyTag(),shiftWall(.162,d),2.53,d,.605,.231,-Math.PI*.5);
        }
        else{
          b.box(dark,shiftWall(.122,d),.61,d,.247,.68,.53);
          b.box(enamel,shiftWall(.258,d),.61,d,.038,.53,.42);
          b.box(blue,shiftWall(.277,d),.70,d+.09,.015,.047,.062);
          b.rod(cable,[shiftWall(.132,d-.31),.33,d-.31],[shiftWall(.172,d-.409),.78,d-.409],.045);
        }
      },s<0?9.35:6.15);
    }
    if(trim){
      const period=cfg.beams?3.06:5.67;
      alongGrid(start,end,period,(d,k)=>{
        d+=(hash(k*2.581+.26)-.5)*.25;
        if(d<=start||d>=end)return;
        const l=ex(d,-1),r=ex(d,1),a=arc(d);
        const top=Math.max(...a.map(e=>e[1])), y=top-(cfg.beams?.22:.138);
        b.box(cfg.beams?beam:lip,(l+r)*.5,y,d,r-l-.035,cfg.beams?.23:.214,cfg.beams?.19+.074*hash(k*1.73):.28+.20*hash(k*.34));
        if(cfg.beams){
          for(const dy of [-.118,.112])b.box(beam,(l+r)*.5,y+dy,d,r-l-.04,.059,.315);
          for(const x of [0,-(b.frameAt(d).spacing??4.35)])b.box(duct,x,y-.121,d,.372,.104,.548);
        }
        if(cfg.columns&&k%2===0){
          const s=b.frameAt(d).spacing??4.35;
          // Preserve the centerline civil clearances through tight curves.
          if(s>3.95&&Math.max(turnMargin(frame,d,1,route),turnMargin(frame,d,-1,route))<.34){
            const x=-s*.5,floor=.07;
            const mat=cfg.beams?beam:lip;
            b.box(mat,x,(y+floor)*.5,d,cfg.beams?.155:.265,y-floor,.23);
            b.box(beam,x,y-.171,d,.411,.136,.39);
            b.box(beam,x,floor,d,.344,.146,.413);
          }
        }
      });
      if(cfg.beams)for(const f of [0,-1]){
        const c=d=>f*(b.frameAt(d).spacing??4.35);
        b.strip(start,end,[d=>[c(d)-.113,4.878],d=>[c(d)-.113,4.953],d=>[c(d)+.113,4.953],d=>[c(d)+.113,4.878]],beam,
          {tileU:.35,tileD:3.8,step:1.15});
      }
    }else{
      alongGrid(start,end,family==='harbor'?2.88:5.81,(d,k)=>{
        const a=arc(d),c=(ex(d,1)+ex(d,-1))*.5;
        if(cfg.cold||k%2===0)b.strip(d,d+(cfg.cold?.075:.045),a.map(([x,y])=>[x+(x>c?-.023:.023),y-.020]),brick,{step:.8,tileU:3.0,tileD:.9});
      });
    }
    for(const [portal,d] of [[portalStart,start],[portalEnd,end]])if(portal){
      const a=arc(d), top=Math.max(...a.map(p=>p[1]))+.72,panel=surface('tunnelcast','#6d675a',.12,ds);
      for(let j=1;j<a.length-2;j++){
        const [u,v]=a[j],[x,y]=a[j+1];
        b.plate(d,[[u,v],[x,y],[x,top],[u,top]],null,panel);
      }
      for(const s of [-1,1]){
        const x=ex(d,s)+s*.074;
        b.box(panel,x,2.14,d,.172,5.44,.34);
        b.box(duct,x-s*.109,2.33,d,.061,.435,.163);
        b.box(blue,x-s*.15,2.36,d,.025,.064,.081);
      }
    }
  }
  const report=b.finalize();
  report.group.name=`Tunnel · ${route} · ${family} · ${Math.round(start)}–${Math.round(end)} m`;
  report.group.userData.tunnel={family,boreCount:sections.length};
  return report;
}
