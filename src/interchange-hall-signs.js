import * as T from 'three';

const bg='#e5e3d7',dark='#161b19';
const split=(label,max=38)=>String(label??'').slice(0,max);
function arrow(c,x,y,size,dir='up',col=dark){
  c.save();c.translate(x,y);c.rotate(({up:0,left:-Math.PI/2,right:Math.PI/2,down:Math.PI})[dir]??0);
  c.beginPath();c.moveTo(0,-size*.5);c.lineTo(size*.48,-size*.015);c.lineTo(size*.34,size*.13);c.lineTo(size*.105,-size*.105);
  c.lineTo(size*.105,size*.5);c.lineTo(-size*.105,size*.5);c.lineTo(-size*.105,-size*.105);
  c.lineTo(-size*.34,size*.13);c.lineTo(-size*.48,-size*.015);c.closePath();c.fillStyle=col;c.fill();c.restore();
}
function label(c,text,x,y,s,{ink=dark,weight=600,max,align='left'}={}){
  c.font=weight+' '+s+'px Arial, sans-serif';c.fillStyle=ink;c.textBaseline='middle';c.textAlign=align;
  if(max)c.fillText(text,x,y,max);else c.fillText(text,x,y);
}
function edge(c,w,h){
  c.strokeStyle='#4a4d46';c.lineWidth=3;c.strokeRect(2,2,w-4,h-4);
  c.fillStyle='#8b8a7f';for(const x of [10,w-10])for(const y of [10,h-10]){c.beginPath();c.arc(x,y,2.8,0,Math.PI*2);c.fill();}
}
export function createHallSigns(scene,kit,geos){
  const {materials,textures,mat,standard}=kit;
  function plate({w,h,pos,yaw=0,draw,name='sign',light=0}){
    const res=336, W=Math.round(w*res), H=Math.round(h*res);
    let face=mat.pale;
    if(typeof document!=='undefined'){
      const canv=document.createElement('canvas');canv.width=W;canv.height=H;
      const c=canv.getContext('2d');draw(c,W,H);
      const tex=new T.CanvasTexture(canv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;textures.add(tex);
      face=standard({map:tex,roughness:.51,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:light});
    }
    const g=new T.Group(),geo=new T.BoxGeometry(w,h,.052),f=new T.PlaneGeometry(w-.008,h-.008);
    geos.add(geo);geos.add(f);g.name=name;
    const panel=new T.Mesh(geo,mat.blackSteel),front=new T.Mesh(f,face);front.position.z=.0275;g.add(panel,front);
    g.position.set(...pos);g.rotation.y=yaw;scene.add(g);return g;
  }
  function direction({side,pos,yaw,arrowDir='up',compact=false}){
    return plate({w:compact?1.53:2.31,h:compact?.357:.366,pos,yaw,light:.13,name:'For '+side.lineName+' / '+side.direction,draw(c,w,h){
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=side.color;c.fillRect(0,0,w,h*.40);
      label(c,side.lineName.toUpperCase(),w*.053,h*.22,h*.247,{ink:bg,weight:750,max:w*.81});
      const target=side.direction||'Platform',branch=side.branch&&side.west;
      label(c,split(target).toUpperCase(),w*.055,h*.71,h*(compact?.175:.202),{weight:730,max:w*(branch?.69:.77)});
      if(branch){
        c.fillStyle=side.color;c.fillRect(w*.733,h*.516,h*.365,h*.365);
        label(c,side.branch,w*.733+h*.18,h*.715,h*.295,{ink:'#fff',weight:750,align:'center'});
      }
      arrow(c,w*.926,h*.705,h*.326,arrowDir);edge(c,w,h);
    }});
  }
  function station({side,pos,yaw,w=2.48}){
    return plate({w,h:.43,pos,yaw,light:.17,name:side.station+' platform marker',draw(c,w,h){
      c.fillStyle=side.color;c.fillRect(0,0,w,h);
      c.fillStyle=bg;c.fillRect(0,h*.725,w,h*.275);
      label(c,split(side.station,35).toUpperCase(),w*.037,h*.387,h*.447,{ink:bg,weight:720,max:w*.924});
      label(c,side.station==='Park Street'?'TREMONT ST   •   BOSTON COMMON':side.lineName.toUpperCase(),w*.038,h*.873,h*.14,{max:w*.91,weight:650});
      edge(c,w,h);
    }});
  }
  function branchGrid({pos,yaw,active}){
    return plate({w:1.06,h:1.04,pos,yaw,light:.085,name:'Westbound Green Line branch directory',draw(c,w,h){
      c.fillStyle='#d9d8cc';c.fillRect(0,0,w,h);c.fillStyle='#2c674c';c.fillRect(0,0,w,h*.237);
      label(c,'GREEN LINE',w*.068,h*.083,w*.083,{ink:bg,weight:760});
      label(c,'COPLEY & WEST',w*.068,h*.164,w*.044,{ink:bg,weight:650});
      const names=['Boston College','Cleveland Circle','Riverside','Heath Street'];
      names.forEach((name,i)=>{
        const y=h*(.285+i*.155),key='BCDE'[i];
        c.fillStyle=key===active?'#c3cebc':'#d9d8cc';c.fillRect(w*.035,y-.017*h,w*.93,h*.141);
        c.fillStyle='#2b694a';c.fillRect(w*.07,y,w*.106,h*.10);
        label(c,key,w*.123,y+h*.052,h*.068,{ink:bg,weight:750,align:'center'});
        label(c,name,w*.219,y+h*.054,h*.073,{weight:650,max:w*.649});
      });
      label(c,'PARK STREET  /  WESTBOUND',w*.07,h*.955,h*.031,{weight:700});edge(c,w,h);
    }});
  }
  function map({pos,yaw,here='Park Street'}){
    return plate({w:1.13,h:.86,pos,yaw,light:.102,name:'Diagrammatic station information',draw(c,w,h){
      c.fillStyle='#dad6c7';c.fillRect(0,0,w,h);c.fillStyle='#303d34';c.fillRect(0,0,w,h*.15);
      label(c,here.toUpperCase()+'   /   TRANSFER',w*.048,h*.083,h*.062,{ink:'#f0eee4',max:w*.904});
      for(let i=0;i<6;i++){
        c.strokeStyle=['#c4c0b0','#cac3b2','#c8c3b2'][i%3];c.lineWidth=w*.010;
        c.beginPath();c.moveTo(w*.10+i*w*.11,h*.26);c.lineTo(w*.22+i*w*.11,h*.81);c.stroke();
      }
      c.lineCap='round';c.lineJoin='round';c.lineWidth=w*.028;
      for(const [color,coords] of [['#bc4749',[[.09,.69],[.34,.69],[.5,.515],[.83,.215]]],['#338358',[[.09,.36],[.32,.36],[.50,.515],[.88,.515]]]]){
        c.strokeStyle=color;c.beginPath();coords.forEach(([x,y],i)=>i?c.lineTo(w*x,h*y):c.moveTo(w*x,h*y));c.stroke();
      }
      c.fillStyle=dark;c.beginPath();c.arc(w*.5,h*.515,w*.031,0,Math.PI*2);c.fill();c.fillStyle=bg;c.beginPath();c.arc(w*.5,h*.515,w*.020,0,Math.PI*2);c.fill();
      label(c,here,w*.527,h*.63,h*.044,{weight:760,max:w*.43});
      label(c,'RED / GREEN CONNECTION',w*.057,h*.933,h*.040,{ink:'#4b5048',weight:700});edge(c,w,h);
    }});
  }
  function track({pos,yaw,branch}){
    const one=branch==='C'||branch==='E';
    return plate({w:1.69,h:.41,pos,yaw,light:.21,name:'Westbound Green Line track marker',draw(c,w,h){
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle='#2a694a';c.fillRect(0,0,w,h*.33);
      label(c,'GREEN LINE',w*.066,h*.175,h*.205,{ink:bg,weight:750});
      label(c,one?'TRACK 1':'TRACK 2',w*.065,h*.67,h*.255,{weight:750});
      label(c,one?'C  CLEVELAND CIRCLE':'B  BOSTON COLLEGE',w*.505,h*.55,h*.138,{weight:700,max:w*.46});
      label(c,one?'E  HEATH STREET':'D  RIVERSIDE',w*.505,h*.79,h*.138,{weight:700,max:w*.46});
      edge(c,w,h);
    }});
  }
  function link({pos,yaw,text}){
    return plate({w:1.89,h:.26,pos,yaw,light:.13,name:text,draw(c,w,h){
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle='#373b37';c.fillRect(0,0,w,h*.12);
      label(c,split(text,48).toUpperCase(),w*.065,h*.55,h*.365,{weight:730,max:w*.81});
      arrow(c,w*.928,h*.545,h*.34,'up');edge(c,w,h);
    }});
  }
  function elevator({pos,yaw}){
    return plate({w:1.33,h:.18,pos,yaw,light:.09,name:'Station elevator marker',draw(c,w,h){
      c.fillStyle=bg;c.fillRect(0,0,w,h);label(c,'ELEVATOR',w*.07,h*.51,h*.53,{weight:750});edge(c,w,h);
    }});
  }
  function placard({pos,yaw,type='watch'}){
    const info={
      watch:['WATCH YOUR STEP','Hold handrail','#c7a341'],
      help:['EMERGENCY','Push for assistance','#b23637'],
      exit:['EXIT','Tremont St / Boston Common','#357e5c'],
      team:['NO ACCESS','Authorized personnel only','#9d372f'],
      rail:['DO NOT ENTER','Service passage','#ab3329']
    }[type];
    return plate({w:type==='watch'?.68:.53,h:.27,pos,yaw,light:type==='exit'?.38:.085,name:info[0],draw(c,w,h){
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=info[2];c.fillRect(0,0,w,h*.47);
      label(c,info[0],w*.07,h*.245,h*.215,{ink:type==='watch'?dark:'#f5f4ec',weight:750,max:w*.86});
      label(c,info[1],w*.069,h*.729,h*.162,{weight:600,max:w*.864});edge(c,w,h);
    }});
  }
  return {direction,station,branchGrid,map,track,link,elevator,placard};
}
