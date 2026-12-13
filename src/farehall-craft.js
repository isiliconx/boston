// Approaches where the age, structure or tile pattern is especially
// distinctive. The outlet, stop, level changes, bank type and signs still
// come from the selected GTFS walk. See docs/visit-halls.md for references.
const both=[-1,1];
const finish=(id,roof,edge,floor,beam,height,extra)=>({id,roof,edge,floor,beam,height,...extra});
const forms={
 cntsq:finish('central','joists','cinder','charcoal','pipe',3.16,{inset:'diagonal'}),
 brdwy:finish('broadway','vault','enamel','biscuit','vermilion',3.77,{inset:'jewels'}),
 andrw:finish('andrew','girders','steps','brick','blackSteel',3.23,{inset:'racing'}),
 jfk:finish('jfk','space','clerestory','porcelain','green',6.17,{wide:true,glass:true,inset:'graphite'}),
 nqncy:finish('north-quincy','cast','blocks','sienna','blue',3.46,{glass:true}),
 qnctr:finish('quincy-center','plank','squares','brick','pale',3.58,{wide:true,inset:'threshold'}),
 qamnl:finish('quincy-adams','waffle','brick','tanPaver','lead',4.66,{wide:true,inset:'hex'}),
 shmnl:finish('savin','barrel','bottle','porcelain','pale',5.27,{glass:true,inset:'drums'}),
 fldcr:finish('fields','space','chamfer','sand','blue',5.41,{glass:true,inset:'blade'}),
 smmnl:finish('shawmut','plank','casement','tanPaver','pale',3.92,{glass:true,inset:'globes'}),
 ogmnl:finish('oak','plank','orangeCore','paver','pale',3.27,{inset:'wiring'}),
 mlmnl:finish('malden','cast','tangerine','brick','pale',3.64,{inset:'grille'}),
 ccmnl:finish('college','cast','lantern','sand','concrete',3.83,{glass:true,inset:'square'}),
 chncl:finish('chinatown','joists','frieze','greenTile','gold',3.16,{inset:'frieze'}),
 masta:finish('mass-ave','space','ribbon','brick','pewter',6.43,{glass:true,wide:true,inset:'canisters'}),
 spmnl:finish('science-park','girders','picture','step','green',3.69,{glass:true,inset:'framed'}),
 mvbcl:finish('maverick','glazed','clear','pewter','metal',5.57,{glass:true,inset:'waves'}),
 bomnl:finish('bowdoin','plaster','mosaic','charcoal','ivory',3.23,{inset:'cobalt'})
};
export const stationCraft=id=>forms[id];
export function craftPalette(p,c,m){
 const f=forms[p.id];
 if(!f)return c;
 const dark=f.edge==='cinder'||f.edge==='bottle';
 const amber=f.edge==='orangeCore'||f.edge==='tangerine';
 c.base=dark?m.blackTile:amber?m.ochre:m.slate;
 c.wall=dark?m.slate:f.edge==='brick'?m.brick:amber?m.ochre:f.edge==='mosaic'?m.biscuit:m.ivory;
 c.top=f.edge==='cinder'?m.slate:m.ivory;
 c.floor=m[f.floor];c.beam=m[f.beam];
 return c;
}

function fixture(k,x,y,s,length,wide=false){
 const {m,box}=k,w=wide?.428:.241;
 box(x,y,s,w,.116,length,m.ink);
 box(x,y-.067,s,w-.036,.032,length-.065,m.steam);
 for(const d of both)box(x+d*w*.205,y-.084,s,w*.23,.052,length-.094,m.bulb);
 for(const d of both)box(x,y-.036,s+d*(length-.032)*.5,w+.013,.157,.033,m.dull);
}

function arch(k,p,f){
 const {m,box,quad,beam,tube}=k,{room:w,top:t,hall:a,rear:b,roomHeight:h}=p;
 const glass=f.roof==='glazed',low=f.roof==='vault',rise=low?.705:f.roof==='barrel'?1.449:1.827;
 const rib=low?m.paint:glass?m.steam:m.pale;
 const field=glass?m.sidelight:low?m.sand:m.ivory;
 const n=24,rows=Math.ceil((b-a)/(low?1.352:2.576));
 const section=i=>{
  const x=(2*i/n-1)*w;
  return [x,t+h-rise*((x/w)**2)];
 };
 for(let i=0;i<n;i++){
  const [x,y]=section(i),[u,v]=section(i+1);
  quad(field,[[x,y,a],[u,v,a],[u,v,b],[x,y,b]],[[x,a],[u,a],[u,b],[x,b]],
    [i===0?.7:.96,.98,.94,.76]);
  if(i%4===0&&glass)box(x,y-.075,(a+b)/2,.067,.172,b-a,rib);
  for(let j=0;j<=rows;j++){
   const s=a+(b-a)*j/rows;
   beam(x,y-.059,s,u,v-.059,s,.135,low?.074:.169,rib);
  }
 }
 // The barrel doesn't leave an open strip over the side mullions. The
 // back wall reaches only its spring line and a radial fanlight closes it.
 for(let i=0;i<n;i++){
  const [x,y]=section(i),[u,v]=section(i+1),l=t+h-rise;
  quad(glass?m.sidelight:m.sand,[[x,l,b],[u,l,b],[u,v,b],[x,y,b]],[[x,0],[u,0],[u,v-l],[x,y-l]]);
  if(i%3===0)beam(x,l,b,x,Math.max(y,l+.045),b,.07,.091,rib);
 }
 for(const d of both){
  const x=d*w*.431,y=t+h-rise*.19;
  for(let j=0;j<rows;j++){
   const s=a+(b-a)*(j+.5)/rows;
   if(!low&&f.inset==='drums'){
    tube(x,y-.673,s,x,y,s,.019,m.dull);
    tube(x,y-.83,s,x,y-.668,s,.202,m.tubeCool);
    tube(x,y-.664,s,x,y-.562,s,.217,m.steam);
   }else{
    const len=(b-a)/rows;
    fixture(k,x,y-.299,s,len-.071,!low);
    tube(x,y-.291,s,x,y,s,.021,m.metal);
   }
  }
 }
 return h-rise;
}

function deck(k,p,c,f){
 const {box,beam,tube,dot,horizontal,m}=k,{room:w,top:t,hall:a,rear:b,roomHeight:h}=p;
 const y=t+h,L=b-a,R=f.roof,stage=f.inset;
 if(R==='barrel'||R==='glazed'||R==='vault')return arch(k,p,f);
 const truss=R==='space',dark=R==='waffle'||R==='girders'||R==='joists';
 const n=Math.ceil(L/(truss?3.47:R==='waffle'?1.79:R==='joists'?1.311:2.145));
 const coat=truss?m.cladding:dark?m.soot:R==='cast'?m.sand:m.paint;
 horizontal(coat,a,b,-w,w,y);
 for(let j=0;j<=n;j++){
  const s=a+j*L/n;
  if(truss){
   const count=12;
   for(const v of [.135,1.019])box(0,y-v,s,2*w,.143,.15,c.beam);
   for(let i=0;i<count;i++)beam(-w+2*w*i/count,y-(i%2?.129:1.014),s,
     -w+2*w*(i+1)/count,y-(i%2?1.014:.129),s,.075,.072,c.beam);
   for(const d of both){
    beam(d*(w-.14),y-1.97,s,d*(w-1.12),y-1.06,s,.129,.103,c.beam);
    if(j<n)beam(d*(w-.16),y-.16,s,-d*(w-.16),y-.16,s+L/n,.023,.02,m.steam);
   }
  }else if(R==='waffle'){
   box(0,y-.24,s,2*w,.48,.261,m.concrete);
   if(j<n)for(let i=-3;i<=3;i++){
    const x=i*1.77;
    if((i+8*j)%2===1||i===0){
     box(x,y-.338,s+L/n/2,.856,.199,.756,m.steam);
     box(x,y-.444,s+L/n/2,.794,.055,.695,m.bulb);
    }
   }
  }else if(R==='plank'||R==='cast'){
   const cast=R==='cast';
   if(stage==='threshold'&&j<n){
    // Quincy Center: narrow painted ribs inside the wider beam bays.
    for(const f of [1,2,3])box(0,y-.109,s+f*L/(4*n),2*w,.217,.083,m.paint);
    if(j%2===1)for(const d of both){
     const x=d*w*.39;
     box(x,y-.234,s+.384,.172,.157,.172,m.steam);
     box(x,y-.311,s+.384,.17,.014,.17,m.soot);
    }
   }
   box(0,y-.061,s,2*w,.126,.032,m.ink);
   box(0,y-(cast?.214:.139),s,2*w,cast?.423:.269,cast?.369:.093,c.beam);
  }else if(R==='joists'||R==='girders'){
   const frame=R==='joists'?m.vermilion:m.blackSteel;
   box(0,y-.134,s,2*w,.268,.098,frame);
   box(0,y-.282,s,2*w,.058,.253,frame);
   for(let x=-w+.14;x<w;x+=.543)dot(x,y-.316,s,.015,.015,.015,m.dull);
  }else box(0,y-.038,s,2*w,.077,.021,m.sand);
  if(j===n||R==='waffle')continue;
  const pitch=L/n,q=s+pitch*.5;
  for(const d of both){
   const x=d*w*(stage==='globes'?.515:stage==='canisters'?.302:stage==='cobalt'?.688:.487);
   if(stage==='globes'||truss){
    const lens=y-(truss?1.76:.711);
    tube(x,lens,q,x,y,q,.019,m.ink);
    if(truss){
     tube(x,lens-.082,q,x,lens+.217,q,.245,m.lead);
     tube(x,lens-.141,q,x,lens-.084,q,.241,m.bulb);
     tube(x,lens+.212,q,x,lens+.453,q,.123,m.blackSteel);
    }else{
     dot(x,lens,q,.19,.199,.19,m.bulb);
     tube(x,lens+.028,q,x,lens+.185,q,.187,m.dull);
     tube(x,lens-.084,q,x,lens-.065,q,.18,m.ink);
    }
   }else if(stage==='square'){
    box(x,y-.157,q,.451,.258,.456,m.steam);
    box(x,y-.287,q,.451,.049,.452,m.bulb);
   }else{
    const drop=R==='cast'?.547:R==='joists'||R==='girders'?.451:.305;
    fixture(k,x,y-drop,q,pitch-.08,R==='plank');
    tube(x,y-drop,q,x,y,q,.019,m.metal);
   }
  }
 }
 if(R==='waffle')for(let i=-3.5;i<=3.5;i++)box(i*1.77,y-.224,(a+b)/2,.246,.438,L,m.concrete);
 if(stage==='wiring'||stage==='cobalt')for(const d of both){
  for(let i=0;i<3;i++){
   const x=d*(w-.335-i*.092);
   tube(x,y-.292,a,x,y-.292,b,.031,m.dull);
   for(let s=a+.713;s<b;s+=1.975)box(x,y-.182,s,.098,.284,.036,m.lead);
  }
 }
 return h;
}

function sidewall(k,p,c,f,height){
 const {box,tube,wall,beam,m}=k,{room:w,top:t,hall:a,rear:b,gate}=p;
 const L=b-a,M=(a+b)*.5,kind=f.edge;
 for(const d of both){
  const x=d*w;
  const band=(y,h,mat,v=.059)=>box(x-d*v*.5,t+y,M,v,h,L,mat);
  if(f.glass){
   const base=kind==='clerestory'||kind==='ribbon'?1.87:kind==='bottle'?2.457:kind==='blocks'?.853:.431;
   const glass=kind==='blocks'||kind==='casement'?1.075:kind==='chamfer'?.931:1.422;
   const rows=Math.ceil(L/glass);
   const trim=kind==='bottle'?m.steam:kind==='clear'?m.metal:c.beam;
   const mass=kind==='bottle'?m.greenTile:kind==='ribbon'||kind==='chamfer'?m.brick:kind==='blocks'?m.slate:
    kind==='clerestory'?m.porcelain:m.sand;
   wall(mass,x,a,b,t,t,-.19,base);
   wall(m.sidelight,x,a,b,t,t,base,height);
   band(base,.135,trim,.132);
   if(kind==='bottle')band(2.129,.157,m.steam);
   if(kind==='ribbon')band(1.633,.263,m.concrete,.17);
   if(kind==='clerestory'||kind==='ribbon'||kind==='chamfer'){
    const n=kind==='ribbon'?5:3;
    for(let u=1;u<n;u++)band(base+(height-base)*u/n,.054,trim,.098);
   }else{
    for(const y of [1.06,2.258,3.17])if(y>base&&y<height-.02)band(y,.075,trim,.124);
   }
   for(let j=0;j<=rows;j++){
    const s=a+j*L/rows;
    box(x-d*.063,t+height*.5,s,.145,height,.099,trim);
    if(kind==='casement'||kind==='blocks')for(let i=1;i<4;i++){
     const v=base+(height-base)*i/4;
     box(x-d*.054,t+v,s,.083,.055,.112,m.lead);
     if(j<rows&&i===1){
      box(x-d*.049,t+(height+base)*.5,s+.5*L/rows,.081,height-base,.041,trim);
      if(kind==='blocks')for(let r=0;r<12;r++)
       box(x-d*.035,t+base+.06+r*.182,s+.5*L/rows,.044,.018,L/rows,m.dull);
     }
    }
    if(kind==='picture'&&j%2===0)tube(x-d*.148,t+.343,s,x-d*.148,t+height,s,.109,m.green);
    if(j===rows||j%3)continue;
    if(kind==='ribbon'||kind==='clerestory'){
     const dx=d*(w-.301),v=t+height*.5;
     box(dx,v,s,.361,height,.376,kind==='ribbon'?m.brick:m.ivory);
     box(dx,t+.151,s,.389,.302,.393,m.concrete);
     if(j===0)band(1.87,.081,m.ink,.091);
    }
   }
   if(kind==='clear'){
    // A narrow field of freshly drawn blue/green linework, not a scan
    // of the original station glass artwork or a photographed mural.
    for(let j=0;j<86;j++){
     const l=L/86,s=a+j*l;
     for(let u=0;u<3;u++){
      const v=q=>t+.733+u*.163+.138*Math.sin(q*1.66+u*.62);
      beam(x-d*.078,v(s),s,x-d*.078,v(s+l),s+l,.052,.062,[m.blue,m.green,m.steam][u]);
     }
    }
   }
  }else{
   const stripe=kind==='mosaic'?m.blue:c.accent;
   const low=kind==='enamel'?m.cladding:kind==='brick'?m.brick:c.base;
   wall(low,x,a,b,t,t,-.183,.287);
   wall(c.wall,x,a,b,t,t,.287,height,[.81,.85,.96,.89]);
   band(.288,.075,m.soot);band(2.24,.126,stripe);
   if(kind==='cinder'){
    for(const y of [1.571,1.788])band(y,.125,m.red);
   }else if(kind==='steps'){
    for(const y of [.723,.936,1.149])band(y,.101,m.red);
    for(let j=0,n=Math.floor(L/.159);j<n;j++){
     const s=a+(j+.5)*L/n,pattern=Math.abs(((j+2)%12)-6);
     box(x-d*.037,t+1.275+pattern*.153,s,.055,.15,L/n-.007,m.pewter);
     if(!pattern)box(x-d*.04,t+1.428,s,.061,.152,L/n-.009,m.red);
    }
   }else if(kind==='frieze'){
    for(const y of [.358,2.018,2.379])band(y,.054,m.ink);
    // Original concentric fretwork along the upper reveal.
    for(let j=0,n=Math.floor(L/.565);j<n;j++){
     const s=a+(j+.5)*L/n;
     const z=[[-.283,.074],[-.161,.074],[-.161,-.081],[.155,-.081],[.155,.062],[-.056,.062]];
     for(let i=1;i<z.length;i++)beam(x-d*.066,t+2.179+z[i-1][1],s+z[i-1][0],
      x-d*.066,t+2.179+z[i][1],s+z[i][0],.028,.029,m.ink);
    }
    band(2.554,.047,m.gold);
   }else if(kind==='tangerine'){
    const len=2.11;
    for(let j=0;j<2;j++){
     const s=a+.24+j*(L-len-.49),u=x-d*.081;
     box(u,t+1.226,s+len/2,.056,2.445,len,m.tar);
     for(let i=0;i<=17;i++)box(u-d*.046,t+1.207,s+len*i/17,.056,2.413,.031,m.lead);
     for(const y of [.212,1,2.33])box(u-d*.064,t+y,s+len/2,.038,.052,len,m.blackSteel);
    }
   }else if(kind==='brick'){
    const z=gate+3.21;
    box(x-d*.047,t+1.118,z,.114,2.249,1.408,m.metal);
    box(x-d*.105,t+1.164,z,.039,2.273,.011,m.ink);
    box(x-d*.055,t+2.376,z,.118,.199,1.437,m.steam);
    for(const q of both){
     box(x-d*.22,t+height*.5,z+q*.887,.439,height,.357,m.brick);
     box(x-d*.223,t+.12,z+q*.887,.451,.239,.37,m.step);
    }
   }else if(kind==='squares'){
    // The view from the fare lobby into the old commuter-rail passage
    // pairs an aluminium lattice with a stainless door under exposed conduit.
    // Architectural reference only; neither side is an extra passenger exit.
    const center=gate+3.931,u=x-d*.126;
    for(let i=0;i<3;i++){
     const z=center+(i-1)*1.29;
     box(u,t+1.238,z,.099,2.467,1.267,d<0?m.blackSteel:m.metal);
     if(d<0){
      for(let q=-3;q<=3;q++)box(u-d*.061,t+1.218,z+.153*q,.022,2.341,.017,m.silver);
      for(let j=1;j<=13;j++)box(u-d*.068,t+.175*j,z,.022,.014,1.21,m.silver);
     }else{
      box(u-d*.056,t+.268,z,.021,.056,1.211,m.dull);
      box(u-d*.054,t+1.762,z,.018,.01,1.224,m.silver);
     }
     for(const s of both)box(u-d*.083,t+1.246,z+s*.625,.086,2.49,.052,m.steam);
    }
    for(const h of [.197,.314]){
     tube(u,t+2.55+h,a,u,t+2.55+h,b,.029,m.steam);
     tube(u,t+2.55+h,center+1.78,u,t+2.47,center+1.78,.021,m.dull);
    }
    box(u-d*.066,t+2.546,center+1.78,.151,.186,.201,m.red);
    box(u-d*.029,t+2.477,center,.163,.112,3.975,m.pale);
   }else if(kind==='enamel'){
    for(let j=0;j<10;j++){
     const s=a+L*(j+.5)/10;
     for(const y of [.535,1.685,2.637])box(x-d*.031,t+y,s,.058,.039,L/10-.13,m.pale);
     box(x-d*.031,t+1.621,s+L/20,.061,2.201,.033,m.pale);
    }
   }
  }
  for(const s of [a+1.058,gate+2.372]){
   if(kind==='clear'||kind==='clerestory'||kind==='ribbon'||kind==='brick')continue;
   const xx=d*(w-.376),material=kind==='enamel'||kind==='mosaic'?c.wall:kind==='orangeCore'?m.ochre:c.beam;
   box(xx,t+height*.5,s,.361,height,.407,material);
   box(xx,t+.211,s,.393,.423,.433,kind==='enamel'?m.biscuit:m.soot);
   if(kind==='enamel'){
    box(xx,t+height-.281,s,.504,.561,.554,m.biscuit);
    for(const q of both){
     box(xx+q*.104,t+1.149,s-.211,.061,1.464,.036,m.sienna);
     box(xx+q*.106,t+1.891,s-.217,.113,.121,.033,q===-1?m.blue:m.green);
     for(let j=0;j<3;j++)box(xx+q*(.051+j*.068),t+height-.717+j*.093,s-.217,.081,.092,.033,m.red);
    }
   }
   if(kind==='mosaic')box(xx,t+1.669,s,.379,.217,.429,m.blue);
   if(kind==='orangeCore')box(xx,t+1.701,s,.384,.152,.416,m.ochre);
  }
 }
}

function floorInlays(k,p,f){
 const {top:t,room:w,hall:a,rear:b,gate:g}=p;
 const {m,box,quad}=k,y=t+.003;
 if(f.inset==='graphite'){
  for(let i=-3;i<=3;i++)for(let j=0;j<5;j++){
   const s=a+1.84+j*3.206,x=i*1.771;
   if((i+j)%3===0)box(x,y,s,1.663,.004,1.626,m.slate);
   else if((i+j)%2===0)box(x,y,s,.776,.005,.774,m.pewter,Math.PI*.25);
  }
 }
 if(['threshold','racing','framed','jewels'].includes(f.inset)){
  const material=f.inset==='threshold'?m.sienna:f.inset==='racing'?m.red:m.soot;
  for(const d of both)box(d*2.786,y,(a+b)/2,.234,.005,b-a,material);
  for(const s of [a+.61,g-2.12])box(0,y,s,5.578,.006,.225,material);
 }
 if(f.inset==='diagonal'){
  // Bounded diagonal red bands clipped to the corridor edges.
  for(let j=-6;j<22;j++){
   const s=a+j*1.101,unit=.30;
   const cut=[-w,w,a-s,a-s-unit,b-s,b-s-unit].filter(x=>x>=-w&&x<=w).sort((l,r)=>l-r);
   for(let i=1;i<cut.length;i++){
    const l=cut[i-1],r=cut[i],lo=x=>Math.max(a,s+x),hi=x=>Math.min(b,s+x+unit);
    if(r-l<.001||hi((r+l)/2)<=lo((r+l)/2))continue;
    const pts=[[l,y,lo(l)],[r,y,lo(r)],[r,y,hi(r)],[l,y,hi(l)]];
    quad(m.sienna,pts,pts.map(([x,,v])=>[x,v]));
   }
  }
 }
}

export function craftRoom(k,p,c){
 const f=forms[p.id];
 if(!f)return false;
 const h=deck(k,p,c,f);
 sidewall(k,p,c,f,h);floorInlays(k,p,f);
 return true;
}
