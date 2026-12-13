/* Authored street-level facades. This atlas depicts illustrative enterprises,
   not a current map of Boston businesses or copied storefront photography. */
export function paintRetail(c,e,n){
 const widths=128,base=494;
 const business=[
  ['#32423c','#d0aa76','FLORIST','stem'],
  ['#713d38','#dac1a1','COFFEE','cafe'],
  ['#3d4c56','#d6ceb8','MARKET','shelf'],
  ['#9a896b','#ded6b7','BAKERY','shelf'],
  ['#30393d','#ded8ce','OFFICE','desk'],
  ['#4f4639','#d6c5a5','REPAIRS','shade'],
  ['#435346','#e1ceae','RESTAURANT','cafe'],
  ['#43515a','#e1d6bb','BOOKS','shelf'],
 ];
 c.fillStyle='#4f473c';c.fillRect(0,0,1024,512);
 e.fillStyle='#000';e.fillRect(0,0,1024,512);
 n.fillStyle='#a9a9a9';n.fillRect(0,0,1024,512);
 const hash=(x,y)=>((Math.imul(x+61,62402431)^Math.imul(y+896,14533427))>>>0)/4294967295;
 for(let i=0;i<business.length;i++){
  const [paint,text,name,kind]=business[i],x=i*widths;
  c.fillStyle=paint;c.fillRect(x+1,65,126,base-65);
  c.fillStyle='#292825';c.fillRect(x+2,119,124,7);
  c.fillStyle='#9c8d77';c.fillRect(x+1,base-13,127,26);
  c.fillStyle='#686457';c.fillRect(x+2,base-13,124,3);
  c.fillStyle='rgba(236,222,191,.21)';c.fillRect(x+2,64,124,3);c.fillRect(x+2,121,2,base-140);
  c.fillStyle='rgba(7,6,5,.33)';c.fillRect(x+123,60,2,base-72);
  c.fillStyle=text;c.textAlign='center';c.font=`600 ${name.length>9?13:16}px ${i%3?'serif':'sans-serif'}`;
  c.fillText(name,x+64,94,111);
  c.fillStyle='rgba(236,218,189,.47)';c.fillRect(x+15,105,98,.83);
  const spans=i%3===0?[[8,79],[85,42]]:i%3===1?[[9,39],[54,67]]:[[8,111]];
  for(const [inset,width] of spans){
   const a=x+inset,y=136,h=base-(width<48?y+20:y+72);
   c.fillStyle='#242823';c.fillRect(a-3,y-5,width+6,h+12);
   n.fillStyle='#5a5a5a';n.fillRect(a,y,width,h);
   const room=c.createLinearGradient(a,y,a+width*.35,y+h);
   room.addColorStop(0,'#879091');room.addColorStop(.16,'#556163');
   room.addColorStop(.55,'#4e4740');room.addColorStop(.73,'#374247');room.addColorStop(1,'#222829');
   c.fillStyle=room;c.fillRect(a,y,width,h);
   c.save();c.beginPath();c.rect(a,y,width,h);c.clip();
   const ceiling=y+18,light=e.createLinearGradient(a,y,a+width*.15,y+h);
   light.addColorStop(0,'#63533c');light.addColorStop(.22,kind==='office'?'#a7b4b2':'#d8b783');
   light.addColorStop(.55,'#75563b');light.addColorStop(1,'#191615');
   e.fillStyle=light;e.fillRect(a+1,y+9,width-2,h-15);
   if(kind==='shade'){
    c.fillStyle='#5d625c';c.fillRect(a,y,width,h);
    for(let yy=y+7;yy<y+h;yy+=11){
     c.fillStyle='rgba(13,15,12,.43)';c.fillRect(a,yy,width,1.35);
     c.fillStyle='rgba(229,224,201,.19)';c.fillRect(a,yy+1.3,width,1);
    }
    e.fillStyle='#090a0b';e.fillRect(a,y,width,h);
   }else if(width<48){
    c.fillStyle='rgba(178,185,173,.42)';c.fillRect(a+6,y+54,width-12,44);
    c.fillStyle='rgba(218,207,189,.55)';c.fillRect(a+3,y+h*.585,width-6,2.4);
    c.fillStyle='#b8aa86';c.fillRect(a+width-9,y+h*.559,2.15,27);
   }else if(kind==='shelf'||kind==='desk'){
    for(let j=0;j<3;j++){
     const y2=y+h*(.28+j*.23);
     c.fillStyle='rgba(17,14,12,.68)';c.fillRect(a+5,y2,width-9,5);
     e.fillStyle='#473429';e.fillRect(a+5,y2,width-9,9);
     let px=a+5;
     for(let k=0;k<12;k++){
      const pa=['#877e69','#766958','#a27c68','#506461','#827558'][Math.floor(hash(k+i,j)*5)];
      const pw=2+hash(k,j+i)*7,ph=10+hash(j+i,k)*23;
      c.fillStyle=pa;c.fillRect(px,y2-ph,pw,ph);px+=pw+1;
     }
    }
   }else if(kind==='stem'){
    for(let j=0;j<17;j++){
     const px=a+width*hash(i+j,j),y2=y+h*(.5+.34*hash(j,i+11));
     c.strokeStyle='#434b3b';c.lineWidth=2;c.beginPath();c.moveTo(px,y+h*.86);c.lineTo(px-7,y2);c.stroke();
     c.fillStyle=['#717755','#92a36b','#b68c7f','#ae9c6e'][j%4];c.beginPath();c.ellipse(px-5,y2,3+hash(i+j,j+2)*7,4,0,0,Math.PI*2);c.fill();
    }
   }else{
    c.fillStyle='rgba(35,25,20,.68)';c.fillRect(a+5,y+h*.66,width-15,24);
    for(let j=1;j<4;j++){
     const px=a+width*j*.25;
     c.strokeStyle='#302e27';c.lineWidth=1.3;c.beginPath();c.moveTo(px,y);c.lineTo(px,y+47);c.stroke();
     c.fillStyle='#b4a184';c.beginPath();c.ellipse(px,y+49,5,3,0,0,Math.PI*2);c.fill();
     e.fillStyle='#e4b66d';e.fillRect(px-3,y+49,6,3);
    }
   }
   c.fillStyle='rgba(202,224,222,.17)';c.beginPath();c.moveTo(a,y+45);c.lineTo(a+width,y+13);c.lineTo(a+width,y+48);c.lineTo(a,y+101);c.fill();
   c.fillStyle='rgba(12,15,17,.27)';c.fillRect(a,y+h*.55,width,12);
   c.restore();
   c.fillStyle=paint;c.fillRect(a-1,y+68,width+2,4);
   c.fillStyle='rgba(229,216,189,.48)';c.fillRect(a,y+69,width,1);
   if(width>65){c.fillStyle=paint;c.fillRect(a+width*.5,y,2.3,h);}
   n.fillStyle='#d0d0d0';n.fillRect(a-1,y+68,width+2,4);
   e.fillStyle='#0e0c0a';e.fillRect(a-1,y+68,width+2,5);
  }
 }
}
