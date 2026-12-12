// Interior assembly for the closed non-operating car ends. The exterior door
// and glass remain the actual body shell; this adds an inboard reveal and lining.
// Visual study (not bundled): CRRC 1900/1400 and Bombardier 01800 interior
// photographs provided to the project; John Pellegrino's Siemens 0700 interior
// (https://photos.nerail.org/s/?p=150766). Furniture, markings and geometry
// are new authored approximations, not manufacturer graphics.
import {frame,rrect,silk} from './trainGeo.js';
import {carSideX} from './trainSpec.js';

export function passengerEnd({b,m,p,atlas,sign,H,Z,window,low=false}) {
  const B=p.floor, crown=p.shoulder-.073;
  const [a,y0,c,y1,r]=window;
  const crrc=p.id==='red'||p.id==='orange';
  const sideSheet=p.id==='orange'?m.endCap:m.ivory;
  const inner=sign*(H-p.nose-.027);
  const local=(x,y,depth=0)=>[x,y,inner-sign*depth];
  const project=(depth=0)=>(x,y)=>local(x,y,depth);
  const plate=(material,x,y,w,h,z=.022)=>{
    if(!low){b.box(material,x,y,inner-sign*z,w,h,.018);return;}
    b.quad(material,local(x-w*.5,y-h*.5,z),local(x+w*.5,y-h*.5,z),
      local(x+w*.5,y+h*.5,z),local(x-w*.5,y+h*.5,z));
  };
  const center=(x,y,depth)=>local(x,y,depth);
  const right=[-sign,0,0];
  const fit=y=>carSideX(p,Math.min(y,p.shoulder))-.087;
  const jamb=Math.max(c+.136,p.width*.166);
  const jambTop=crown-(crrc?.158:.108);
  const doorLo=B+.012, doorHi=jambTop-.022;

  // Liners fit the floor, casing and roof independently from the curved nose.
  for(const s of [-1,1]){
    const outer=[B-.007,p.windowBottom,p.windowTop,crown].map(y=>[s*fit(y),y]);
    b.shape(sideSheet,[[s*jamb,B-.006],...outer,[s*jamb,crown]],[],project(0));
    b.shape(m.polymer,[[s*jamb,B],[s*fit(B),B],[s*fit(B+.107),B+.107],[s*jamb,B+.107]],[],project(.017));
    plate(m.silver,s*(jamb+.019),(doorHi+B)*.5,.038,doorHi-B+.035,.024);
  }
  b.shape(sideSheet,rrect(-jamb-.004,jambTop,jamb+.004,crown,.009,2),[],project(0));
  plate(m.polymer,0,jambTop+.009,2*jamb+.026,.038,.018);
  plate(m.exteriorGrey,0,B+.027,2*jamb-.006,.049,.042);

  const opening=rrect(a+.005,y0+.004,c-.005,y1-.004,r,low?2:5);
  const seal=rrect(-jamb-.015,doorLo-.004,jamb+.015,jambTop+.016,.042);
  b.shape(m.rubber,seal,[opening],project(.021));
  b.shape(low?m.silver:m.leaf,rrect(-jamb+.024,doorLo+.008,jamb-.024,doorHi-.013,.039),[opening],project(.032));
  frame(b,m.exteriorGrey,a-.032,y0-.034,c+.032,y1+.034,r+.036,.039,project(.040));
  frame(b,m.rubber,a-.020,y0-.019,c+.020,y1+.017,r+.016,.027,project(.047));

  // Deep return to body glazing, not a false blue or opaque window.
  for(let i=0;i<opening.length;i++){
    const k=(i+1)%opening.length,[x,y]=opening[i],[u,v]=opening[k];
    b.quad(m.polymer,local(x,y,.035),local(u,v,.035),[u,v,Z(u,v,.014)],[x,y,Z(x,y,.014)]);
  }
  const handle=-sign*(jamb-.075);
  const yy=Math.max(B+.75,y0-.122);
  plate(m.polymer,handle,yy,.096,.235,.047);
  b.rod(m.chrome,local(handle,yy-.069,.062),local(handle,yy+.086,.062),.012,6);
  if(!low)b.rod(m.chrome,local(handle,yy+.006,.063),local(handle*.906,yy+.006,.098),.010,6);
  for(const y of [B+.26,doorHi-.210]){
    const x=sign*(jamb-.028);
    plate(m.exteriorGrey,x,y,.035,.099,.043);
  }
  const lower=B+(crrc?.228:.182);
  plate(m.vent,0,lower,2*jamb-.10,crrc?.281:.211,.037);
  const grate=low?4:crrc?11:6;
  for(let i=0;i<grate;i++){
    const y=lower+(.205/grate)*(i-(grate-1)*.5);
    plate(m.silver,0,y,2*jamb-.145,.009,.045);
  }
  if(atlas.rects.endNotice)
    silk(b,atlas,'endNotice',center(0,B+.590,.054),.262,.304,right);
  const plaqueY=(jambTop+crown)*.5-.007;
  plate(m.rubber,0,plaqueY,.244,.091,.033);
  silk(b,atlas,'exit',center(0,plaqueY,.047),.203,.067,right);

  // Main cabinet faces stay back in the end lining, away from seat and door
  // envelopes. Slightly distinct rack suites reflect the different fleet eras.
  for(const rel of [-1,1]){
    const s=rel*-sign;
    const W=Math.min(crrc?.666:.579,fit(B+.90)-jamb-.107);
    if(W<.22)continue;
    const x=s*(jamb+.056+W*.5);
    const lower=B+.548, upper=B+(crrc?1.458:1.368);
    const housing=crrc?1.80:1.67;
    plate(m.exteriorGrey,x,B+housing*.5+.090,W+.022,housing,.010);
    plate(sideSheet,x,B+housing*.5+.090,W,housing-.032,.021);
    plate(m.vent,x,B+.963,W-.014,.017,.031);
    if(rel>0) {
      for(const [level,h] of crrc?[[lower,.352],[upper,.423]]:[[upper,.318]]){
        plate(m.polymer,x,level,W*.74,h,.034);
        for(let k=0;k<(low?4:9);k++){
          const y=level-h*.367+k*h*.734/((low?4:9)-1);
          plate(low?m.silver:m.leaf,x,y,W*.69,.010,.045);
        }
      }
    }else{
      if(!low&&atlas.rects.notice)silk(b,atlas,'notice',center(x,upper,.048),W*.82,.299,right);
      plate(m.polymer,x,lower,.134,.089,.038);
      plate(m.rubber,x,lower,.083,.062,.051);
      plate(m.exteriorGrey,x,lower+.008,.041,.031,.062);
    }
    if(!low)for(const d of [lower+.283,upper+.211]){
      const fast=x+rel*.37*W;
      b.rod(m.silver,local(fast,d,.025),local(fast,d,.040),.009,5);
    }
    if(crrc&&rel<0){
      plate(m.vent,x,plaqueY,.256,.094,.022);
      silk(b,atlas,'serial',center(x,plaqueY,.037),.224,.105,right);
    }
  }
}
