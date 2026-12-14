// Cosmetic geometry only; the desk's separate hidden control pick meshes,
// pointer priority and run state don't depend on any of these parts.
export function dressDesk({b,m,p,bone,cabinet,black,paint,x,z,W,B,yy,faceY,deckZ,
  shelfDepth,depth,tilt,legacy,light}){
 const brush=light?cabinet:m.doorInset;
 const edge=light?m.silver:paint(0x8c918d,.315,.57,{map:m.doorInset.map,envMapIntensity:1.3});
 const seal=paint(legacy?0x2d2f25:0x25262a,.435,.06,{map:m.primer.map});
 const shadow=m.rubber;
 const scale=W/1.13;
 const X=u=>x+u*W;
 const dz=shelfDepth*.5, front=deckZ+dz;
 // Real section through the desk lip: top seam, rolled edge, and a dark
 // underside separating the leg cabinet from the work surface.
 b.round(seal,x,yy-.122,front-.011,W+.006,.041,.025,.006);
 b.round(brush,x,yy-.092,front-.005,W+.038,.051,.019,.007);
 b.round(edge,x,yy-.073,front+.004,W+.028,.008,.006,.002);
 const origin=z(depth+.018),cs=Math.cos(tilt),sn=Math.sin(tilt);
 function bezel(px,py,w,h){
  const t=.0085*scale;
  const put=(mat,q,s,dx,dy)=>{
   b.round(mat,X(q),faceY+s*cs+.0065*sn,origin+s*sn+.0065*cs,dx,dy,.0081,.0017,tilt);
  };
  put(seal,px,py-h*.5,w,t);
  put(seal,px,py+h*.5,w,t);
  put(seal,px-w/W*.5,py,t,h);
  put(seal,px+w/W*.5,py,t,h);
 }
 // Keep the raised lips between the original display elements. LCD pixels,
 // gauges and surrounding status labels remain live and fully visible.
 if(!legacy){
  const blue=p.id==='blue',q=blue?[(412+300)/1536-.5,(256-253)/512, .407,.779]:
   [(284+279)/1536-.5,(256-254)/512,.378,.731];
  bezel(q[0],q[1]*W/3,q[2]*W,q[3]*W/3);
 }
 // Flush face screws on the housing (not painted on the LCD).
 for(const u of [-.502,.502])for(const s of [-.158,.158]){
   const y=faceY+s*W*cs;const d=origin+s*W*sn+.0065;
   b.rod(seal,[X(u),y,d-.004],[X(u),y,d+.0004],.0072,9);
   b.rod(edge,[X(u),y,d],[X(u),y,d+.0015],.0057,9);
   b.box(black,X(u),y,d+.002,.0058,.0014,.0014,tilt);
 }
 if(light)return;
 // Recessed rectangular catches instead of a tubular bar across the box.
 // One even satin panel under the working controls, with a dark inset and
 // a small brighter rolled edge, as on the 0700 cabinet.
 const rz=z(depth+.147), wy=B+.553;
 b.round(shadow,X(.168),wy,rz-.007,.150*scale,.069,.014,.007);
 b.round(brush,X(.168),wy,rz,.139*scale,.061,.011,.007);
 b.round(shadow,X(.168),wy,rz+.006,.108*scale,.039,.008,.006);
 b.round(edge,X(.168),wy-.012,rz+.013,.099*scale,.009,.009,.003);
 b.round(bone,X(.168),wy+.018,rz+.006,.094*scale,.002,.0015,.0007);
 for(const u of [-.155,.348]){
   b.rod(shadow,[X(u),wy,z(depth+.126)],[X(u),wy,z(depth+.134)],.0118,12);
   b.rod(edge,[X(u),wy,z(depth+.135)],[X(u),wy,z(depth+.144)],.0104,12,.0076);
   b.box(black,X(u),wy,z(depth+.145),.007,.0016,.0008);
 }
}
export function handsetLead(b,m,black,x,y,z){
 // Strain reliefs and relaxed section at the ends of the curled lead;
 // b.tube is batched with the original handset body.
 const count=96, radius=.0104;
 const coiled=Array.from({length:count+1},(_,i)=>{
  const t=i/count,angle=t*12*2*Math.PI;
  const drop=Math.sin(Math.PI*t)*.170;
  const amp=radius*(.66+.34*Math.sin(Math.PI*t));
  return [x+.069*t+Math.cos(angle)*amp,y-drop-.009*t,z+.052*Math.sin(Math.PI*t)+Math.sin(angle)*amp-.048*t];
 });
 const a=[x,y+.046,z-.003],end=[x+.074,y+.034,z-.066];
 b.tube(black,[a,[x-.006,y+.021,z],...coiled,[x+.078,y+.009,z-.057],end],.0034,5);
 b.rod(m.grip,[x,y+.021,z-.001],a,.0068,8);
 b.rod(m.grip,[x+.077,y+.012,z-.057],end,.008,8);
}
