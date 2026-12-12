// Store the actual linear radiance range used by the game, not the original
// overexposed sun. Delta prediction keeps the whole 2048×1024 panorama small.
import {DataUtils} from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {readFileSync} from 'node:fs';
export function packSky(input='assets/cloud_layers_2k.hdr'){
 const b=readFileSync(input);
 const {data,width,height}=new HDRLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 if(width!==2048||height!==1024)throw Error('Expected a 2048 by 1024 sky');
 const encoded=Buffer.alloc(4+width*height*3);encoded.write('HWS1',0,4,'ascii');
 let target=4,source=0;
 const lut=new Uint8Array(65536);
 for(let i=0;i<32768;i++)lut[i]=Math.round(255*Math.sqrt(Math.min(1,DataUtils.fromHalfFloat(i)/1.75)));
 for(let y=0;y<height;y++){
  const prev=[0,0,0];
  for(let x=0;x<width;x++){
   for(let j=0;j<3;j++){const v=lut[data[source++]];encoded[target++]=v-prev[j];prev[j]=v}
   source++;
  }
 }
 return encoded;
}
