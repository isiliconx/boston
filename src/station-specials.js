import * as T from 'three';
import {surface,glow} from './station-materials.js';
import {lamp} from './station-details.js';
const ds={side:T.DoubleSide};
const axisX=new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.PI*.5));
const axisZ=new T.Quaternion().setFromEuler(new T.Euler(Math.PI*.5,0,0));

function pipeRun(b,begin,end,[x,h,w],mat,support) {
  b.strip(begin,end,Array.from({length:9},(_,i)=>[x+Math.cos(i*Math.PI/4)*w*.5,h+Math.sin(i*Math.PI/4)*w*.5]),mat,{tileU:.37,tileD:3.8});
  for(let d=begin+.6;d<end;d+=19.3) {
    b.cyl(support,x,h,d,w+.044,.071,w+.044,axisZ);
    b.rod(support,[x,h+.07,d],[x,h+.31,d],.064);
  }
}
function floorInlay(b,begin,end,decks,y,p) {
  const stone=surface('paver','#c0b6a0',.19,ds);
  for(const deck of decks) {
    const a=(d,s)=>deck.edge(d,s),w=(d,s)=>Math.abs(deck.back(d,s)-a(d,s));
    const lateral=(d,s)=>a(d,s)+deck.side*Math.min(w(d,s)*.68,w(d,s)-.22);
    b.strip(begin,end,[(d,s)=>[lateral(d,s),y+.013],(d,s)=>[lateral(d,s)-deck.side*.14,y+.013]],stone,{tileU:1.32,tileD:1.65});
    if(p.kind==='atrium') {
      for(const along of [begin+3,begin+(end-begin)*.52,end-4.2])
        b.strip(along,along+.162,[(d,s)=>[a(d,s)+deck.side*.51,y+.013],(d,s)=>[lateral(d,s),y+.013]],stone);
    }
  }
}
function aquarium(b,begin,end,lo,hi,roof,sideWalls,y,decks){
  const arch=surface('steel','#c8c7bb',.50,ds), outer=surface('smalltile','#314c64',.31,ds);
  const ribs=surface('steel','#8d918b',.34,ds), braces=surface('plain','#dce0d5',.64),
    reflect=surface('plain','#e9eee8',.62);
  const h0=roof-2.17;
  const across=(d,s,k)=>{const [l,r]=sideWalls(d,s);return T.MathUtils.lerp(l,r,k);};
  const archPts=Array.from({length:17},(_,i)=>i/16);
  const archY=k=>h0+2.17*Math.sqrt(Math.max(0,1-(2*k-1)**2));
  for(let d=begin-1.6;d<end+.29;d+=2.54){
    const s=b.frameAt(d).spacing??4.35;
    for(let i=0;i<archPts.length-1;i++){
      const k=archPts[i],j=archPts[i+1], z=across(d,s,k),x=across(d,s,j);
      b.rod(ribs,[z,archY(k)-.055,d],[x,archY(j)-.055,d],.032);
    }
  }
  for(const k of [.023,.055,.146,.227,.5,.773,.854,.945,.977]){
    const h=archY(k)-.074;
    b.strip(lo,hi,[(d,s)=>[across(d,s,k)-.024,h],(d,s)=>[across(d,s,k)+.024,h]],ribs,{tileU:.21,tileD:2.45});
  }
  for(const deck of decks)for(let d=begin-1;d<end+1.5;d+=3.41){
    const s=b.frameAt(d).spacing??4.35;
    const e=deck.edge(d,s),bk=deck.back(d,s);
    const lp=bk-deck.side*Math.abs(e-bk)*.23;
    lamp(b,lp,h0+1.08,d,.116,3.34,{bright:true});
    if(d<begin+.8 || d>end-5.4) lamp(b,lp-deck.side*.17,h0+1.12,d,.11,3.26,{bright:true});
  }
  // Tall cross-vault and blue ceramic springers at the modeled ticket-hall threshold.
  for(const d of [begin+8.0,end-7.4]){
    const s=b.frameAt(d).spacing??4.35;
    const [l,r]=sideWalls(d,s);
    for(const side of [-1,1]){
      const x=side===1?r-.18:l+.18;
      b.box(outer,x,(y+h0)*.5,d,.39,h0-y,2.47);
      b.box(arch,x-side*.24,h0-.27,d,.25,.44,2.51);
    }
    const row=archPts.map(k=>(dd,s)=>[across(dd,s,k),archY(k)-.247]);
    b.strip(d-1.24,d+1.24,row,arch,{tileU:4.01,tileD:4.04,step:.61});
    for(const z of [d-1.2,d+1.2]){
      for(let i=0;i<archPts.length-1;i++){
        const k=archPts[i],j=archPts[i+1];
        b.rod(braces,[across(z,s,k),archY(k)-.287,z],[across(z,s,j),archY(j)-.287,z],.14);
      }
    }
    const top=roof-.25, center=(l+r)*.5;
    for(const i of [-1.27,1.27]) {
      b.box(reflect,center+i,top-.15,d-.051,2.46,.73,.16);
      for(let j=0;j<6;j++)b.box(ribs,center+i,top-.44+j*.131,d+.05,2.5,.017,.19);
      for(const a of [-1.24,-.41,.41,1.24])b.box(ribs,center+i+a,top-.11,d+.05,.025,.88,.19);
    }
  }
  floorInlay(b,begin,end,decks,y,{kind:'aquarium'});
}
function kendall(b,begin,end,roof,y,decks,kind){
  const grime=surface('concrete','#64594e',.10,ds), arch=surface('glaze','#bab3a2',.31,ds);
  const cap=surface('concrete','#c0b0a1',.2,ds), track=surface('plain','#252925',.07,ds);
  const red=surface('steel','#995147',.19,ds), silver=surface('steel','#a8aaa4',.15,ds);
  const n=(d,s)=>-s*.5;
  const y0=1.22, y1=roof-.31;
  b.strip(begin,end,[(d,s)=>[n(d,s)+.24,-.48],(d,s)=>[n(d,s)+.24,y0]],track);
  b.strip(begin,end,[(d,s)=>[n(d,s)-.24,-.48],(d,s)=>[n(d,s)-.24,y0]],track);
  b.strip(begin,end,[(d,s)=>[n(d,s)-.24,y0],(d,s)=>[n(d,s)+.24,y0]],cap);
  for(let d=begin+1.20;d<end-.9;d+=9.2) {
    const width=Math.min(8.08,end-d-1.0);
    if(width<=2.1)break;
    const cross=h=>[[0,h],[.42,h]].map(([x,y])=>(d,s)=>[n(d,s)+x-.21,y]);
    for(const side of [-1,1]) {
      const row=[[.34,2.20],[width*.17,3.42],[width*.32,3.77],[width*.58,3.82],[width*.82,3.39],[width-1.30,2.26]];
      row[0][0]=0; row[row.length-1][0]=width;
      for(let i=1;i<row.length;i++){
        const [a,yp]=row[i-1],[b1,yq]=row[i], count=Math.max(1,Math.ceil((b1-a)/1.26));
        for(let j=0;j<count;j++){
          const from=d+T.MathUtils.lerp(a,b1,j/count),to=d+T.MathUtils.lerp(a,b1,(j+1)/count);
          const top=d1=>T.MathUtils.lerp(yp,yq,(d1-d-a)/(b1-a));
          b.strip(from,to,[(d,s)=>[n(d,s)+side*.21,top(d)],(d,s)=>[n(d,s)+side*.21,y1]],arch,{swapUV:true,tileU:.65,tileD:1.73});
          if(side===1)b.strip(from,to,[(d,s)=>[n(d,s)-.21,top(d)],(d,s)=>[n(d,s)+.21,top(d)]],grime);
        }
      }
      b.strip(d-.57,d,[(d,s)=>[n(d,s)+side*.21,y0],(d,s)=>[n(d,s)+side*.21,y1]],arch,{swapUV:true,tileU:.68,tileD:1.73});
      b.strip(d+width,Math.min(end,d+width+.57),[(d,s)=>[n(d,s)+side*.21,y0],(d,s)=>[n(d,s)+side*.21,y1]],arch,{swapUV:true,tileU:.68,tileD:1.73});
    }
    for(const z of [d-.01,d+width])b.plate(z,cross(y0).map(f=>f(z,b.frameAt(z).spacing??4.35)).concat(cross(y1).map(f=>f(z,b.frameAt(z).spacing??4.35)).reverse()),null,grime);
  }
  const lines=[[1.08,roof-.38,.085],[1.21,roof-.35,.055],[1.32,roof-.40,.071],[1.47,roof-.48,.044],
    [2.50,roof-.22,.061],[2.61,roof-.22,.06],[2.75,roof-.22,.065]];
  lines.forEach((cfg,i)=>pipeRun(b,begin,end,cfg,i%2?red:silver,cap));
  const navy=surface('plain','#5c635e',.22);
  for(let d=begin+1.2;d<end;d+=4.79) {
    for(const x of [1.62,2.22])lamp(b,x,roof-.46,d,.093,4.42,{bright:true});
    for(const x of [1.05,2.57])b.box(navy,x,roof-.246,d,.41,.07,.13);
  }
  for(const deck of decks) {
    const edge=(d,s)=>deck.back(d,s)-deck.side*.084;
    const wall=(d,s)=>deck.back(d,s)-deck.side*.073;
    const h=y+.68;
    b.strip(begin,end,[(d,s)=>[edge(d,s),h],(d,s)=>[edge(d,s),h+.327]],red,{swapUV:true,tileU:.48,tileD:1.44});
    for(let d=begin+7;d<end-2;d+=12.5){
      const s=b.frameAt(d).spacing??4.35; const x=wall(d,s);
      b.box(arch,x,y+1.34,d,.08,1.35,6.4);
      for(let j=0;j<9;j++){
        const m=j%3===0?grime:arch;
        b.box(m,x-deck.side*.047,y+1.33,d+(j-4)*.61,.037,.87,.53);
      }
    }
  }
}
function harvard(b,begin,end,roof,deck,y,p) {
  const metal=surface('steel','#5c564d',.18,ds), rail=surface('steel','#a59d90',.29);
  const panels=surface('plain','#867f6e',.19), deep=surface('plain','#373126',.082);
  const skirt=surface('glaze','#884239',.22,ds), brick=surface('glaze',p.wallTex==='brick'?'#a55d45':'#8b5046',.21,ds);
  const x=2.05*deck.side;
  for(let d=begin+.5;d<end-.3;d+=2.21) {
    b.box(metal,x,roof-.31,d,7.4,.28,.12);
    if(p.wallTex!=='brick'){
      b.box(deep,x,roof-.48,d+.72,7.39,.19,1.69);
      b.box(panels,x,roof-.557,d+.72,7.18,.059,1.46);
      for(const dx of [-1.58,1.53])lamp(b,x+dx,roof-.62,d+.71,.80,.64,{bright:true,warm:true});
    }
  }
  const yWall=y+.37;
  const back=(d,s)=>deck.back(d,s), dx=-deck.side;
  b.strip(begin,end,[(d,s)=>[back(d,s)+dx*.32,yWall-.37],(d,s)=>[back(d,s)+dx*.32,yWall+.038]],brick,{swapUV:true,tileU:.69,tileD:1.95});
  b.strip(begin,end,[(d,s)=>[back(d,s)+dx*.32,yWall+.038],(d,s)=>[back(d,s)+dx*.02,yWall+.066]],skirt,{swapUV:true,tileU:.64,tileD:1.65});
  b.strip(begin,end,[(d,s)=>[back(d,s)+dx*.04,yWall+.13],(d,s)=>[back(d,s)+dx*.04,yWall+.61]],skirt,{swapUV:true,tileU:.68,tileD:1.8});
  for(let d=begin+1;d<end-1;d+=4.68) b.box(rail,back(d,b.frameAt(d).spacing??4.35)+dx*.07,yWall+.66,d,.041,.057,4.52);
  for(const xx of [-1.85,-1.67,-1.56,1.62,1.75])pipeRun(b,begin,end,[xx,roof-.76,.042],metal,rail);
  floorInlay(b,begin,end,[deck],y,p);
}
function platformFan(b,x,y,d){
  const yellow=surface('steel','#b6a24a',.29), cage=surface('steel','#898853',.24,ds),
    blade=surface('steel','#7d8257',.25);
  b.cyl(yellow,x,y+.023,d,.52,.047);
  b.cyl(yellow,x,y+.61,d,.057,1.18);
  b.cyl(blade,x,y+1.18,d,.16,.183,.16,axisX);
  const R=.40, cy=y+1.19;
  for(const offset of [-.102,.102]) {
    for(const r of [.39,.30,.206,.12]){
      for(let i=0;i<15;i++){
        const a=i*Math.PI*2/15,u=(i+1)*Math.PI*2/15;
        b.rod(cage,[x+offset,cy+r*Math.sin(a),d+r*Math.cos(a)],[x+offset,cy+r*Math.sin(u),d+r*Math.cos(u)],.013);
      }
    }
    for(let i=0;i<11;i++){
      const a=i*Math.PI*2/11;
      b.rod(cage,[x+offset,cy,d],[x+offset,cy+R*Math.sin(a),d+R*Math.cos(a)],.01);
    }
  }
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3-.37;
    b.rod(blade,[x,cy,d],[x,cy+.307*Math.sin(a),d+.307*Math.cos(a)],.115);
  }
}
function historicCeiling(b,begin,end,roof,y,p,decks){
  const iron=surface('steel','#5f6760',.21),steel=surface('steel','#a3aaa5',.24);
  const charcoal=surface('plain','#272d2a',.08), fire=surface('steel','#954f3b',.17,ds);
  const wire=surface('plain','#525351',.17,ds), cream=surface('steel','#8e9088',.24,ds);
  const trim=surface('plain','#55574e',.13);
  const lamps=p.kind==='south'||p.kind==='north';
  if(p.kind==='park'||p.kind==='state'){
    for(const x of [.85,1.82,2.69,2.89,3.19,-1.85,-2.05,-2.91])
      pipeRun(b,begin,end,[x,roof-.24+(Math.sin(x)*.1),.075+(Math.cos(x)*.025)],x>2?fire:wire,steel);
    for(let d=begin+.4;d<end;d+=2.71){
      for(const x of [2.65,3.06])b.box(steel,x,roof-.34,d,.27,.060,.054);
      b.box(iron,2.76,roof-.212,d,.94,.093,.10);
      if(p.kind==='state') {
        b.box(charcoal,1.62,roof-.289,d,.43,.124,.53);
        b.box(charcoal,2.85,roof-.289,d,.79,.12,.45);
      }
    }
  }
  if(p.kind==='park') {
    for(const d of [begin+12.5,begin+(end-begin)*.52,end-10.3]){
      const v=decks[0];
      if(v.opposite)continue;
      const s=b.frameAt(d).spacing??4.35,a=v.edge(d,s),w=Math.abs(v.back(d,s)-a);
      if(w>1.5) platformFan(b,a+v.side*Math.min(w*.65,w-.71),y,d);
    }
    const v=decks[0];
    for(let d=begin+.22;d<end;d+=4.17){
      const s=b.frameAt(d).spacing??4.35,a=v.edge(d,s),w=Math.abs(v.back(d,s)-a);
      const x=a+v.side*w*.50;
      b.box(iron,x,roof-.301,d,w,.14,.21);
      b.box(glow('#ebeff7',1.70),x,roof-.394,d,w*.76,.038,.08);
      for(const k of [-.32,.32])b.cyl(steel,x+k*w,roof-.194,d,.052,.25);
    }
  }
  if(lamps){
    const cols=[-4.18,-2.02,.02,2.08,4.32];
    for(const x of cols) b.strip(begin,end,[[x-.018,roof-.012],[x+.018,roof-.012]],trim,{tileU:1,tileD:2});
    for(const v of decks){
      for(let d=begin+.14;d<end;d+=2.24){
        const s=b.frameAt(d).spacing??4.35,a=v.edge(d,s);
        lamp(b,a+v.side*.21,roof-.176,d,.27,2.17,{bright:true});
        b.box(iron,a+v.side*1.08,roof-.148,d,1.12,.073,.062);
      }
    }
    for(let d=begin+1.5;d<end;d+=2.35)b.box(cream,1.62,roof-.109,d,8.40,.032,.033);
  }
  if(p.kind==='historic') {
    for(const v of decks)for(let d=begin+.35;d<end;d+=3.19){
      const s=b.frameAt(d).spacing??4.35,a=v.edge(d,s),back=v.back(d,s);
      if(Math.abs(a-back)<.8)continue;
      lamp(b,a+v.side*.29,roof-.17,d,.075,3.12,{bright:true,warm:true});
    }
  }
}
export function stationSpecials(b,route,p,stop,begin,end,lo,hi,roof,y,decks,walls) {
  if(p.kind==='aquarium')aquarium(b,begin,end,lo,hi,roof,walls,y,decks);
  if(p.kind==='kendall')kendall(b,begin,end,roof,y,decks);
  if(p.kind==='atrium')harvard(b,begin,end,roof,decks[0],y,p);
  if(['historic','state','south','north','park'].includes(p.kind))historicCeiling(b,begin,end,roof,y,p,decks);
  if(p.kind==='south'||p.kind==='north')floorInlay(b,begin,end,decks,y,p);
}

export function surfaceFeatures(b,route,stop,type,p,decks,begin,end,y,kit) {
  const d0=stop.d, L=end-begin;
  const steel=surface('steel',type==='viaduct'?'#586976':'#656f6f',.057,ds);
  const gasket=surface('plain','#485350',.045,ds), aluminum=surface('steel','#b7c4bc',.055,ds);
  const cable=surface('steel','#5c625e',.057,ds), concrete=surface('concrete','#a3a79a',.05,ds);
  if(p.kind==='charles'){
    const glass=surface('plain','#b1cbc6',.12,{transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false,roughness:.22});
    const screen=surface('plain','#2f3639',.08,ds);
    const h=4.65,d=d0+L*.12,l=15.5;
    for(const deck of decks){
      const s=b.frameAt(d).spacing??4.35,hx=deck.back(d,s)-deck.side*.45;
      for(const k of [-1,1]) {
        const root=d+k*l*.5; 
        b.box(steel,hx,.57,root,3.47,1.14,.093);
        b.box(steel,hx,3.76,root,3.47,.35,.093);
        for(const shift of [-1.73,1.73])b.box(steel,hx+shift,2.15,root,.09,4.30,.093);
        b.box(glass,hx,2.65,root+.055,3.41,2.07,.064);
        for(const f of [-.38,0,.38])b.box(aluminum,hx+f*3.35,2.65,root,.048,2.09,.12);
      }
      const row=Array.from({length:9},(_,i)=>(d,s)=>{
        const e=deck.back(d,s), x=e+deck.side*(i/8*(2.3+.75*Math.cos(Math.PI*(d-d0)/l))-2.6);
        return [x,h+.64*Math.sin(i*Math.PI/8)];
      });
      b.strip(d-l*.5,d+l*.5,row,aluminum,{tileU:2.2,tileD:3.8});
      const inner=(q,s)=>deck.back(q,s)-deck.side*.32;
      b.strip(d-l*.5,d+l*.5,[(q,s)=>[inner(q,s),-.92],(q,s)=>[inner(q,s),h-.01]],glass,{tileU:1.67,tileD:2.13});
      for(let q=d-l*.5;q<=d+l*.5;q+=1.45){
        const s2=b.frameAt(q).spacing??4.35,x=inner(q,s2);
        b.box(steel,x,1.84,q,.074,5.55,.08);
        b.box(aluminum,x,1.00,q,.129,.097,1.44);
        b.box(aluminum,x,3.55,q,.129,.092,1.44);
      }
      b.sign(kit.plaque,hx,y+2.32,d+l*.50+.064,2.55,.43,0);
      const railing=(d,s)=>deck.back(d,s)-deck.side*.072;
      const guard=surface('steel','#323938',.06,ds);
      for(let z=begin+.48;z<end;z+=1.45){
        const s1=b.frameAt(z).spacing??4.35,a=railing(z,s1);
        b.box(guard,a,y+.71,z,.053,1.42,.062);
        for(let j=1;j<7;j++)b.box(guard,a,y+.70,z+j*.202,.012,1.36,.015);
      }
      for(const k of [.07,.28,1.37])b.strip(begin,end,[(d,s)=>[railing(d,s),y+k],(d,s)=>[railing(d,s),y+k+.036]],guard);
    }
  }
  if(p.kind==='glx'){
    for(const deck of decks){
      const c0=d0-L*.16, w=(d,s)=>Math.abs(deck.edge(d,s)-deck.back(d,s));
      const center=(d,s)=>(deck.edge(d,s)+deck.back(d,s))*.5;
      for(let d=begin+1.9;d<end-1.9;d+=3.3){
        const s=b.frameAt(d).spacing??4.35, wide=w(d,s);
        const e=deck.edge(d,s),a=e+deck.side*.33,z=deck.back(d,s)-deck.side*.27;
        if(Math.abs(d-d0)<L*(p.canopy??.55)*.5){
          const yy=p.roof-.161;
          const leg=(d,s)=> center(d,s)+deck.side*.41;
          const x=leg(d,s);
          b.rod(steel,[a,yy,d],[z,yy+.11,d],.098);
          if(Math.round((d-begin)/3.3)%2===0){
            b.rod(aluminum,[x,yy-.43,d],[a,yy,d],.043);
            b.rod(aluminum,[x,yy-.43,d],[z,yy+.10,d],.043);
          }
          b.box(steel,x,yy-.07,d,.16,.11,.17);
        }
        if(wide<2.9)continue;
        if(Math.abs(d-c0)<5.6||Math.abs(d-d0-L*.33)<2.4){
          const x=center(d,s)+deck.side*.35;
          for(let i=0;i<2;i++){
            const name=i===0?'#b5c8bd':'#91aba4';
            const g=surface('plain',name,.09,{side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.29,roughness:.13});
            b.box(g,x+deck.side*.65,y+1.16,d+(i-.5)*1.52,.032,1.88,1.42);
          }
          for(const k of [-1.48,0,1.48])b.box(steel,x+deck.side*.669,y+1.15,d+k,.066,2.27,.064);
          b.box(gasket,x+deck.side*.666,y+1.1,d,.051,.039,2.97);
        }
      }
    }
  }
  if(p.terminal||p.kind==='trolley'||p.kind==='topside'){
    for(const deck of decks){
      if(deck.opposite)continue;
      const d=d0+L*.32,s=b.frameAt(d).spacing??4.35;
      const e=deck.edge(d,s),bk=deck.back(d,s),x=(e+bk)*.5;
      const pathMat=surface('paver',p.kind==='trolley'?'#99917d':'#aba498',.065,ds);
      if(p.terminal||p.miniHigh){
        const side=deck.side,n=6,p0=d+L*.12,p1=d+L*.31;
        if(!deck.inside){
          b.strip(p0,p1,[(d,s)=>[deck.back(d,s),y-.011],(d,s)=>[deck.back(d,s)+side*.89,T.MathUtils.lerp(y,-.4,Math.min(1,(d-p0)/(p1-p0)))]],pathMat,{tileU:1.58,tileD:1.77});
        }
        for(const side1 of [-1,1]){
          const xx=x+side1*.49;
          b.rod(steel,[xx,y+.92,d-2.61],[xx,y+.92,d+2.3],.046);
          for(const q of [-2.52,.08,2.23])b.box(steel,xx,y+.48,d+q,.045,.95,.048);
        }
      }
      if(p.kind==='trolley'&&stop.name.toLowerCase()==='mattapan'){
        const y0=y+.90;
        for(let i=0;i<5;i++){
          const d0=d-3.5+i*.56;
          for(let j=0;j<16;j++){
            const a=j*Math.PI/8,k=(j+1)*Math.PI/8,r=.29;
            b.rod(steel,[bk-deck.side*.34,y0+r*Math.sin(a),d0+r*Math.cos(a)],[bk-deck.side*.34,y0+r*Math.sin(k),d0+r*Math.cos(k)],.043);
          }
          b.rod(steel,[bk-deck.side*.34,y+.012,d0],[bk-deck.side*.34,y+.67,d0],.042);
        }
      }
    }
  }
}
