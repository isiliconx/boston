import {textureSign,random} from './station-materials.js';

// Original aquatic ceramic abstractions, not reproductions of the installed art.
// One letter panel and two image-only panels, used less often than the route band.
export function harborCeramics(){
  return Array.from({length:3},(_,variant)=>textureSign(1056,224,(c,w,h)=>{
    c.fillStyle='#c2c9c4';c.fillRect(0,0,w,h);
    c.fillStyle='#d6d6c7';c.fillRect(0,19,w,h-38);
    if(variant===1){
      c.fillStyle='#657d87';c.font='bold 56px Arial';c.textAlign='center';c.textBaseline='middle';
      c.fillText('AQUARIUM',w*.50,h*.5);
      c.fillStyle='#849292';
      c.fillRect(0,h-25,w,13);c.fillRect(0,12,w,15);
    }else{
      const rng=random(95+variant), colors=['#415360','#526b78','#8e9a93','#cdccb9','#657c7e','#364953'];
      for(let i=0;i<8;i++){
        const laneWidth=w/8, x=i*laneWidth, mid=x+laneWidth*.47;
        c.fillStyle=colors[(i+variant)%colors.length];c.fillRect(x+1,20,laneWidth-2,h-40);
        c.fillStyle=colors[(i+3)%colors.length];c.beginPath();c.moveTo(x+1,h-20);
        c.bezierCurveTo(mid+(rng()-.5)*120,53,mid+28,24,x+laneWidth-2,20);c.lineTo(x+laneWidth-2,h-21);
        c.closePath();c.fill();
        c.strokeStyle='#b0b8aa';c.lineWidth=5;c.beginPath();c.moveTo(x+1,94+i%3*6);
        c.bezierCurveTo(x+30,35+i*3,x+80,169-i*3,x+laneWidth-2,64);c.stroke();
      }
    }
    c.strokeStyle='#414e5128';c.lineWidth=1;
    for(let x=7;x<w;x+=16){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}
    for(let y=6;y<h;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
  },.247,{clearcoat:.39,clearcoatRoughness:.33,roughness:.53}));
}
