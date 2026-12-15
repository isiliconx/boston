// Photo-referenced geometry only. References in docs/kendall-frontages.md.
// Visual panels on the west podium and eastern GIS building include a
// genuine public plaza between them. Real footprint navigation is separate.
import {surface} from './station-materials.js';
export const frontageKind=(i)=>['325 Main','Kendall Center','UP Porch'][i];
const roll=n=>{const v=Math.sin(n*83.253+14.14)*28741.143;return v-Math.floor(v)};
function tuneGlazing(m,scale){
 // A facade sheet is an insulator. Preserve actual environment lighting,
 // muffle the directional-light point hotspot, and strengthen the reflected
 // energy at glancing angles without a second city pass or grab texture.
 const prior=m.onBeforeCompile, inheritedKey=m.customProgramCacheKey?.call(m);
 m.onBeforeCompile=function(s,renderer){
  prior?.call(this,s,renderer);
  s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',
   '#include <lights_fragment_end>\nreflectedLight.directSpecular *= .15;\n'+
   'float frontFresnel = pow(1.0 - max(dot(normalize(vViewPosition),normal),0.0),4.0);\n'+
   'reflectedLight.indirectSpecular *= .8 + 1.8 * frontFresnel;');
  if(m.transparent)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
   'diffuseColor.a += '+scale.toFixed(2)+' * pow(1.0 - max(dot(normalize(vViewPosition),normal),0.0),3.0);\n#include <opaque_fragment>');
 };
 m.customProgramCacheKey=()=>String(inheritedKey??'')+(m.transparent?'|kendall-clear:'+scale:'|kendall-spandrel');
 return m;
}
export function addKendallFrontages({plan,kit,quality='medium'}){
 const {box,plate,label,mat,quad,surfaceLocal=surface}=kit;
 const anodize=mat('325 Main • gunmetal anodized aluminum',0x373d40,.58,{metalness:.42});
 const trim=mat('325 Main • cooler edge bevel',0x636a6a,.50,{metalness:.54});
 const soffit=mat('325 Main • factory folded dark gray aluminum',0x4e5150,.78);
 const deep=mat('325 Main • depth in occupied public lobby',0x303635,.83,{emissive:0x37332d,emissiveIntensity:.22});
 const slip=mat('Street shop • concrete ceiling, dim bounced light',0xafa696,.86,{emissive:0xc5996b,emissiveIntensity:.22});
 const terrazzo=mat('Street shop • muted matte floor',0x8c7e69,.76,{emissive:0x534430,emissiveIntensity:.15});
 const glow=mat('Public lobby • warm practical light',0xfbe7c4,.52,{emissive:0xffbd7d,emissiveIntensity:1.45});
 const wood=surfaceLocal('timber','#b1804f',.1,{name:'325 Main • putty oak lobby piers'});
 const c=surfaceLocal('concrete','#918e84',.06,{name:'Kendall frontage • precast base'});
 const bronze=mat('325 Main • bronze portal profile',0xa38052,.48,{metalness:.42});
 const grilles=mat('Kendall storefront • charcoal kickplates',0x222425,.69,{metalness:.22});
 const paper=[0x6c6251,0x8f7558,0x63746b,0xb6a690,0x9a6755,0xc6bfa6].map((x,i)=>
  mat('Kendall books and product bindings '+i,x,.93,{emissive:x,emissiveIntensity:.10}));
 const breakGlass=tuneGlazing(mat('325 Main • insulated clear vision glass',0xbdc4c8,.21,
    {transparent:true,opacity:.29,depthWrite:false,metalness:.07,envMapIntensity:1.34}),.35);
 const glassTones=[0x758798,0x6d7d86,0x586779,0x839094,0x636f76,0x87979f].map((x,i)=>
   tuneGlazing(mat('325 Main • reflected sky in upper vision plate '+i,x,.25+(i%3)*.045,
    {metalness:.15,envMapIntensity:.95}),0));
 const opaqueTones=[0x464d52,0x525951,0x424b56,0x555e65].map((x,i)=>mat('325 Main • glazed spandrel '+i,x,.56,
    {metalness:.24,envMapIntensity:.68}));
 const warmLight=mat('325 Main • interior occupied upper-floor aperture',0xa99572,.72,{emissive:0xf1aa64,emissiveIntensity:.45});
 const brushed=mat('325 Main • satin stainless entrance furniture',0x838787,.43,{metalness:.53});
 const easternBrick=surfaceLocal('brick','#8d584b',.033,{name:'Kendall Center • iron-rich red brick and recessed joints',bumpScale:.021});
 const signs=[
  label('355 + 325 MAIN STREET',{bgcolor:'#3d4243',color:'#f7f5ee'}),
 ];
 const n=quality==='low'?9:17;

 const pl=(id,a,b,z,y,h,m)=>{if(b-a>.023)plate(id,(a+b)*.5,y,z,b-a,h,m)};
 function showcase(id,lo,hi,y,z,kind){
  const w=hi-lo,mid=(lo+hi)*.5;
  box(id+' floor depth',mid,y-.08,z-2.10,w,.16,4.10,terrazzo);
  box(id+' inner wall',mid,y+2.05,z-4.07,w,4.10,.15,kind==='lobby'?wood:deep);
  box(id+' low inner ceiling',mid,y+3.86,z-2.12,w,.15,4.05,slip);
  for(let x=lo+.45;x<hi-.15;x+=1.64){
    box(id+' fluorescent suspended arm',x,y+3.71,z-1.24,.039,.055,.97,glow);
    box(id+' raised interior ceiling beam',x,y+3.63,z-2.24,.11,.27,3.65,kind==='lobby'?wood:deep);
  }
  if(kind==='lobby'){
   // Visible lobby depth and oak piers, not a fictitious walkable interior.
   for(const x of [lo+.52,hi-.52]){
    box(id+' atrium tapered oak piers',x,y+2.1,z-2.97,.31,4.22,.41,wood);
    box(id+' light line under oak',x+.11,y+2.15,z-2.74,.046,3.89,.028,glow);
   }
   box(id+' concierge desk',mid+w*.24,y+.52,z-3.30,w*.26,1.04,.54,wood);
   box(id+' travertine slab counter',mid+w*.24,y+1.07,z-3.30,w*.30,.061,.64,c);
   return;
  }
  const bays=Math.max(2,Math.floor(w/.91));
  for(let i=0;i<bays;i++){
   const x=lo+(i+.5)*w/bays,step=w/bays-.065;
   const z2=z-2.45+(i%3?0:.48);
   for(const levels of [.44,.77,1.10,1.43,1.76]){
    box(id+' dark timber shelf',x,y+levels,z2,step,.038,.34,wood);
    const books=quality==='low'?3:5;
    for(let j=0;j<books;j++)if(roll(i+j*3+levels*57)>.22){
      const bx=x+(j/(books-1)-.5)*(step-.09);
      const bh=.15+.09*roll(i+j+30*levels);
      box(id+' shelf volumes',bx,y+levels+bh*.5+.028,z2+.08,.032+roll(i+j)*.061,bh,.105,paper[(i+j)%paper.length]);
    }
   }
  }
 }
 function shopBays(f,i,y,z){
  const start=f.x0,end=f.x1,w=end-start;
  const apron=z-.072;
  const doorStart= i===0?start+3.31: start+5.46;
  const doorEnd=doorStart+(i===0?5.32:4.72),doorMid=(doorStart+doorEnd)*.5;
  const segments=i===2?[[start,end,'office']]: i===1?[[start,start+w*.22,'lobby'],[start+w*.22,end,'office']]:
   [[start,doorStart,'cases'],[doorStart,doorEnd,'lobby'],[doorEnd,end,'cases']];
  for(const [a,b,kind] of segments){
   if(b-a<1)continue;
   const t=(a+b)*.5;
   showcase('Ground-floor '+kind,a+.07,b-.07,y,apron,kind);
   box('Podium mineral base',t,y+.085,apron,b-a,.170,.17,c);
   if(kind==='lobby'){
    const d=Math.min(2.84,(b-a)-1.18),head=y+2.79;
    box('Recessed brushed bronze lobby header',t,head,apron-.042,d+.27,.112,.21,bronze);
    for(const f of [-1,1]){
     box('Brushed bronze door reveal',t+f*d*.5,y+1.44,apron-.042,.103,2.67,.21,bronze);
     box('Entry safety glazing',t+f*d*.25,y+1.38,apron+.004,d*.5-.072,2.61,.019,breakGlass);
     box('Main Street satin cylindrical door pull',t+f*.12,y+1.00,apron+.044,.023,.293,.025,brushed);
    }
   }
   const bay=Math.ceil((b-a)/(kind==='lobby'?1.50:1.86));
   for(let j=0;j<bay;j++){
    const x0=a+(b-a)*j/bay,x1=a+(b-a)*(j+1)/bay,x=(x1+x0)*.5;
    if(kind==='lobby'&&x>t-1.40&&x<t+1.40){
      pl('Visible lobby transom',x0+.038,x1-.033,apron+.013,y+3.39,.85,breakGlass);
    }else pl('Clear storefront insulated plate',x0+.036,x1-.036,apron+.012,y+2.04,3.67,breakGlass);
    box('Narrow dark metal storefront mullion',x0+.023,y+2.08,apron+.017,.053,3.82,.134,anodize);
    box('Storefront sill',x,y+.152,apron+.031,x1-x0,.038,.113,brushed);
   }
   box('Storefront transom shadow',t,y+2.77,apron+.018,b-a,.042,.11,anodize);
  }
  box('Main Street deep folded fascia',(start+end)*.5,y+4.10,z+.016,w,.379,.160,soffit);
  const canopy=i===2?.28:.74;
  box('Main Street projecting canopy underface',(start+end)*.5,y+3.935,z+canopy*.34,w,.055,canopy*.96,soffit);
  for(let j=0;j<n;j++){
   const x=start+(j+.5)*w/n;
   box('Canopy narrow flat lockseam',x,y+3.907,z+canopy*.31,.009,.007,canopy*.73,grilles);
   if(j%3===1)box('Canopy small recessed downlights',x,y+3.896,z+canopy*.33,.103,.018,.113,glow);
  }
  if(i===0)pl('Building address sign',doorMid-2.15,doorMid+2.15,z+.102,y+4.11,.283,signs[i]);
 }
 for(const [index,f] of plan.facades.entries()){
  const i=f.kind??index;
  const z=f.z1,w=f.x1-f.x0,d=z-f.z0,x=(f.x0+f.x1)*.5,y=plan.worldY(x,z);
  // Interior floor-to-floor differs from the repetitive vision plate.
  // Set back the invisible structural shell: storefront glazing at fixed
  // existing frontage and 4m interior behind it.
  box(frontageKind(i)+' retained podium back',x,y+10.10,(f.z0+z-4.14)*.5,w,20.45,d-4.14,anodize);
  for(const side of [-1,1]){
   box('In-plane corner enclosure',x+side*(w*.5-.077),y+10.06,z-2.08,.154,20.15,4.14,soffit);
   // Narrow modular count for the return from the T, never a new block.
   for(let j=0;j<4;j++){
    const tz=z-.46-j*.88,k=j+i;
    box('Depressed corner vision panel',x+side*(w*.5-.006),y+6.45,tz,.030,3.18,.815,glassTones[k%6]);
    box('Corner metal reveal',x+side*(w*.5+.002),y+4.04,tz,.062,.083,.872,trim);
   }
  }
  shopBays(f,i,y,z);
  const floors=[[4.34,7.62],[7.82,11.25],[11.43,14.94],[15.18,18.65],[18.86,20.34]];
  const cols=Math.max(1,Math.round(w/(i===0?1.46:i===1?2.54:1.35)));
  for(const [j,[bottom,top]] of floors.entries()){
   const height=top-bottom;
   for(let k=0;k<cols;k++){
    const lo=f.x0+w*k/cols,hi=f.x0+w*(k+1)/cols,px=(lo+hi)*.5,dx=hi-lo;
    const r=roll(i*108+j*29+k),material=glassTones[Math.min(5,Math.floor(r*6))];
    if(i===1&&j>=1){
      // In the built pavilion view the right-hand block is the older red
      // brick room facade, unlike the curtain-wall frontage on the left.
      // Use true recess depth between vertical brick piers, not a brick atlas
      // stamped onto the glass pane.
      const wb=dx*.72,edge=(dx-wb)*.5;
      const bot=bottom+.79,head=top-.48,wh=head-bot,by=y+(bot+head)*.5;
      pl('Kendall Center full masonry bottom',lo,hi,z+.003,y+(bot+bottom)*.5,bot-bottom+.025,easternBrick);
      pl('Kendall Center full masonry top',lo,hi,z+.003,y+(top+head)*.5,top-head+.025,easternBrick);
      pl('Kendall Center brick pier',lo,lo+edge,z+.006,by,wh+.061,easternBrick);
      pl('Kendall Center brick pier',hi-edge,hi,z+.006,by,wh+.061,easternBrick);
      box('Brick wall side reveal',px-wb*.5,by,z-.099,.033,wh,.218,easternBrick);
      box('Brick wall side reveal',px+wb*.5,by,z-.099,.033,wh,.218,easternBrick);
      box('Sloping precast sill',px,y+bot-.018,z-.007,wb+.095,.085,.263,c);
      pl('Characteristic punched window',px-wb*.5+.015,px+wb*.5-.015,z-.203,by,wh,material);
      box('Kendall Center painted vertical sash',px,by,z-.184,.058,wh,.045,anodize);
      if(k%4===1)box('Kendall Center short upper transom',px,by+wh*.314,z-.171,wb-.04,.025,.035,anodize);
      continue;
    }
    const seen=j===0&&((k+1)%5===0||(k+2)%7===0);
    if(seen){
     box('Recess above storefront, occupied',px,y+bottom+height*.5,z-.39,dx-.08,height,.092,warmLight);
     pl('Thin clear mezzanine aperture',lo+.021,hi-.021,z-.012,y+bottom+height*.5,height,breakGlass);
     box('Mezzanine subtle ceiling line',px,y+top-.22,z-.205,dx*.74,.038,.045,glow);
    }else pl('Broad vision panel',lo+.018,hi-.028,z-.005+(k%4)*.003,y+bottom+height*.5,height,material);
    box('Fritted light diffusion edge',px,y+bottom+.089,z+.002,dx-.057,.181,.057,opaqueTones[(k+j)%4]);
    box('Thin exterior glazing cap',lo+.001,y+bottom+height*.5,z+.008,.043,height+.08,.074,anodize);
    if(quality!=='low')box('Fine aluminum lit chamfer',lo+.024,y+bottom+height*.5,z+.046,.011,height+.047,.009,trim);
   }
   box('Long horizontal stack joint',x,y+top+.028,z-.028,w,.102,.121,anodize);
   // Continuous backed spandrel fills between vision rows without a broad
   // shiny highlight. Maintains the original in-plane envelope.
   box('Backing at slab edge',x,y+top+.113,z-.085,w,.184,.24,opaqueTones[j%4]);
  }
  box('Podium crown flashing',x,y+20.38,z-.074,w,.202,.203,anodize);
 }
 // The south shopfront walls are drawn just ahead of their existing GIS
 // solids. The glass has a recessed room in the narrow visual wall band;
 // it never replaces collision geometry or projects into a stair entrance.
 const stone=surfaceLocal('concrete','#bcaf9d',.04,{name:'314 Main pale reconstructed lintel'});
 const terracotta=surfaceLocal('concrete','#9e775e',.04,{name:'314 Main warm terra-cotta fins'});
 const brick=surfaceLocal('brick','#a2735c',.035,{name:'292 Main brick and buff pointing',bumpScale:.018});
 const brickLight=surfaceLocal('brick','#a57d64',.023,{name:'292 Main worn brick piers',bumpScale:.011});
 const lintel=surfaceLocal('graniteEdge','#d6c9b4',.025,{name:'292 Main limestone sills'});
 const ink=mat('Kendall south storefront shadow trough',0x373738,.83,{emissive:0x292825,emissiveIntensity:.24});
 const shopSky=tuneGlazing(mat('South storefront subtle reflected daylight',0xa3bace,.29,
   {transparent:true,opacity:.34,metalness:.09,depthWrite:false}),.24);
 const shopWindow=tuneGlazing(mat('Historic masonry glazing • cool reflected sky',0x677d91,.28,{metalness:.03}),0);
 const signsSouth=[
  label('MIT MUSEUM',{bgcolor:'#303737',color:'#f3efe6'}),
  label('MIT WELCOME CENTER',{bgcolor:'#404546',color:'#f3eee2'})
 ];
 function front(a,b,which){
  const span=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/span,v=(b[1]-a[1])/span,
     vx=v,vz=-u,yaw=-Math.atan2(v,u),point=(t,z=0)=>[a[0]+u*t+vx*z,a[1]+v*t+vz*z],
     f=which===0?3.89:3.63,height=which===0?8.98:9.65,n=Math.round(span/(which===0?1.61:2.51));
  const Y=t=>plan.worldY(...point(t));
  const prism=(id,t,y,d,w,h,ext,m)=>{const [x,z]=point(t,d);box(id,x,Y(t)+y,z,w,h,ext,m,yaw)};
  const band=(id,t0,t1,h0,h1,d,m,k)=>quad(id,
   [point(t0,d)[0],Y(t0)+h0,point(t0,d)[1]],
   [point(t1,d)[0],Y(t1)+h0,point(t1,d)[1]],
   [point(t1,d)[0],Y(t1)+h1,point(t1,d)[1]],
   [point(t0,d)[0],Y(t0)+h1,point(t0,d)[1]],m,k,false,[t0/k,h0/k,t1/k,h0/k,t1/k,h1/k,t0/k,h1/k]);
  const storefrontStart=which===0?span*.79:span*.17;
  band('Recess behind south storefront',0,span,.11,f-.16,.018,ink,1);
  for(let j=0;j<n;j++){
   const lo=span*j/n,hi=span*(j+1)/n,mid=(lo+hi)*.5,w=hi-lo;
   // The GIS shell stays put. The 100 mm in-plane coated glass/metal
   // thickness adds edge relief without invading the intended sidewalk.
   const mt=Math.abs(mid-storefrontStart);
   prism('South stone plinth',mid,.092,.041,w-.015,.184,.134,which===0?stone:lintel);
   if(mt<2.35){
     prism('South framing lintel',mid,f-.317,.114,w-.055,.10,.088,brushed);
     prism('South closure bronze pull',mid+.17,1.07,.119,.026,.300,.024,brushed);
   }else{
    prism('South window display desk',mid,.855,.038,w*.62,.114,.025,which===0?wood:bronze);
    for(let p=0;p<3;p++)if(roll(j*13+p)>.25)prism('South display upright',mid+(p-1)*w*.18,1.040+roll(j+p)*.11,.065,.123,.27,.021,paper[(j+p)%6]);
   }
   band('South day vision pane',lo+.061,hi-.058,.203,f-.207,.091,shopSky,1);
   prism('South metal glazing division',lo+.026,f*.50,.099,.058,f,.094,anodize);
   prism('South metal transom',mid,f-.62,.103,w-.044,.046,.101,anodize);
   if(which===0){
    const bays=2;for(let k=0;k<bays;k++){
      const p=lo+(k+.5)*w/bays,narrow=w/bays-.14;
      band('314 Main dark recessed upper strip',p-narrow*.5,p+narrow*.5,f+.25,height-.046,.023,opaqueTones[(j+k)%4],2);
      prism('314 Main folded warm vertical fin',p-w*.25,f+(height-f)*.5,.073,.093,height-f-.106,.173,terracotta);
    }
   }else{
     band('Retained brick pier face',lo+.005,lo+.292,f,height,.071,brick,.565);
     band('Retained brick pier face',hi-.28,hi-.009,f,height,.071,brick,.565);
     for(const n of [0,1]){
       const bot=f+.45+n*2.65,top=bot+1.72;
       band('292 Main full masonry sill course',lo+.29,hi-.28,bot-.46,bot,.070,brick,.565);
       band('292 Main full masonry top course',lo+.29,hi-.28,top,top+.47,.070,brick,.565);
       prism('292 Main splayed window throat',mid,bot+.855,.034,w-.59,1.711,.059,ink);
       prism('292 Main recessed sash',mid,bot+.855,.061,w-.74,1.579,.026,shopWindow);
       prism('292 Main vertical sash meeting rail',mid,bot+.849,.086,.035,1.55,.021,anodize);
       prism('292 Main horizontal sash meeting rail',mid,bot+.89,.087,w-.76,.043,.024,brushless);
       prism('292 Main slightly projecting limestone sill',mid,bot+.015,.103,w-.54,.096,.164,lintel);
     }
   }
  }
  const m=signsSouth[which],[x,z]=point(storefrontStart,.136);
  plate('Address acknowledged on south storefront',x,Y(storefrontStart)+f-.45,z,which===0?3.42:4.87,.384,m,Math.PI+yaw);
  prism('South continuous upper-front header',span*.5,f-.08,.131,span,.256,.259,which===0?soffit:brickLight);
 }
 const brushless=mat('292 Main warm gray painted wood sash',0x74736c,.68);
 front([-68.85,14.63],[-10.15,14.53],0); // Cambridge GIS 91015491
 front([10.83,15.16],[75.67,16.03],1);   // Cambridge GIS 91018210

}
