// Material studies for the paid platforms. A station can change the tile
// size, bond, mortar, aggregate and repeated accents, not just the line dye.
// Metres, not pixel counts: walk across floors without the grid stretching.
const bay=(x,y,finish,base,details={})=>({x,y,finish,base,n:8,...details});
const smoothGray=bay(.62,.62,'poured',[155,155,151],{n:4,sheen:.57});
const chalk=bay(.64,.64,'terrazzo',[177,177,174],{n:4,grain:.085,sheen:.49});
const rust=bay(.169,.169,'quarry',[147,92,69],{n:12,sheen:.59,joint:[75,74,71]});
const congress=bay(.207,.112,'offset',[136,92,65],{n:12,sheen:.61});
const summer=bay(.171,.117,'inset',[98,87,76],{n:12,sheen:.55});
const plans={
 dwnxg:bay(.143,.143,'crossing',[137,135,131],{n:16,sheen:.48,joint:[91,90,85]}),
 north:chalk,
 haecl:bay(.275,.275,'diamond',[185,174,154],{n:8,sheen:.58}),
 sstat:bay(.20,.20,'glaze',[172,123,86],{n:10,sheen:.60}),
 state:smoothGray,
 alfcl:bay(.303,.303,'slab',[139,131,121],{n:8,grain:.041}),
 davis:bay(.20,.096,'offset',[144,104,95],{n:14,sheen:.53}),
 portr:bay(.152,.152,'copper',[150,93,65],{n:16,sheen:.46,joint:[68,62,51]}),
 chmnl:bay(.34,.34,'slab',[143,131,116],{n:8,grain:.041}),
 wlsta:bay(.5,.5,'terrazzo',[185,182,182],{n:4,grain:.094,sheen:.56}),
 asmnl:bay(.31,.31,'slab',[146,125,106],{n:8}),
 astao:bay(.68,.68,'poured',[139,135,128],{n:4,grain:.021,sheen:.52}),
 prmnl:bay(.68,.68,'scuff',[143,146,139],{n:4,sheen:.46}),
 wondl:bay(.86,.86,'slab',[151,154,158],{n:3,sheen:.63,grain:.038,joint:[97,99,96]}),
 wimnl:bay(.71,.71,'poured',[134,140,139],{n:4,sheen:.48,grain:.034}),
 sdmnl:bay(.79,.79,'scuff',[155,153,144],{n:3,sheen:.67}),
 orhte:bay(.71,.71,'poured',[158,158,153],{n:4,sheen:.54}),
 aport:bay(.29,.29,'slab',[146,149,148],{n:8,grain:.032,sheen:.57,joint:[133,134,127]}),
 rbmnl:bay(.24,.24,'glaze',[198,197,186],{n:10,sheen:.52}),
 bmmnl:bay(.24,.24,'glaze',[187,176,159],{n:10,sheen:.56})
};

export function visitPavement(id,o){
 const door=o?.entrance?.id;
 if(door==='door-haecl-congress')return congress;
 if(door==='door-dwnxg-chauncy'||door==='door-dwnxg-summer')return summer;
 if(id==='state'&&o?.entrance?.id==='door-state-devonshire')return rust;
 return Object.hasOwn(plans,id)?plans[id]:null;
}

const jade=[60,97,81];
const alternate=[124,123,119];
const umber=[83,68,62],charcoal=[63,63,62],salmon=[159,116,105],stone=[97,99,96];
const copper=[[136,96,75],[107,83,74],[123,91,74],[151,100,74],[94,83,74],[143,96,66],[86,79,76],[156,114,83]];
const clamp=t=>Math.max(0,Math.min(1,t));
export function pavementMaps(plan,{px,field,hash,smooth,set,standard,side}){
 const {n,x,y,base,finish,grain=.039,joint=umber,sheen=.64}=plan;
 const groutless=finish==='poured'||finish==='scuff'||finish==='terrazzo';
 const colors=new Uint8Array(px*px*4),bump=new Uint8Array(colors.length),rough=new Uint8Array(colors.length);
 // Work in the same continuous noise field as the rest of the station. The
 // copper palette is selected per paver, never per fragment or animation tick.
 for(let j=0;j<px;j++){
  const v=j*n/px,iy=Math.floor(v),fy=v-iy;
  for(let i=0;i<px;i++){
   const k=i+j*px,q=k*5,o=k*4,cloud=field[q],wear=field[q+1],fleck=field[q+2];
   const u=i*n/px+(finish==='offset'&&iy%2?.5:0),ix=Math.floor(u)%n,fx=u%1;
   const border=Math.min(Math.min(fx,1-fx)*x,Math.min(fy,1-fy)*y);
   const amount=groutless?1:smooth((border-.00095)/.0041);
   const sample=hash(ix,iy,18),tile=sample-.5;
   const aggregate=finish==='terrazzo'?Math.sign(fleck)*Math.pow(Math.abs(fleck)*2,7)*.27:0;
   const grime=groutless?0:.052*(1-clamp(border/.019));
   const polish=groutless?.065:.14,scuffed=finish==='scuff'&&wear+cloud*.34>.294;
   let swatch=base;
   if(finish==='copper'){
    const t=Math.min(7,Math.floor(8*sample));
    swatch=copper[t];
   }else if(finish==='inset'){
    if(ix%6<2&&iy%6<3)swatch=jade;
   }else if(finish==='crossing'){
    const rose=ix%8<2&&iy%8<2;
    swatch=rose?salmon:(ix+iy)%2===0?base:alternate;
   }else if(finish==='diamond'){
    const centreX=ix%4+fx-2,centreY=iy%4+fy-2;
    if(Math.abs(centreX)+Math.abs(centreY)<.452)swatch=charcoal;
   }else if(scuffed)swatch=stone;
   const value=1+tile*(groutless?0:polish)+cloud*.06+wear*.055+grain*fleck+aggregate-grime;
   const relief=clamp(.31+amount*.38+wear*.018+fleck*.014+(scuffed?-.16:0));
   const friction=clamp(.97-amount*(.21-polish*tile-cloud*.09+(scuffed?-.12:0)));
   for(let c=0;c<3;c++){
    colors[o+c]=Math.round(Math.min(255,swatch[c]*value*amount+joint[c]*(1-amount)));
    bump[o+c]=Math.round(255*relief);
    rough[o+c]=Math.round(255*friction);
   }
   colors[o+3]=rough[o+3]=bump[o+3]=255;
  }
 }
 const tex=(a,rgb=false)=>set(a,px,px,rgb,x*n,y*n);
 return standard({name:'Station floor / '+finish,map:tex(colors,true),roughnessMap:tex(rough),
  bumpMap:tex(bump),bumpScale:groutless?.006:.016,roughness:sheen,metalness:.025,vertexColors:true,side});
}
