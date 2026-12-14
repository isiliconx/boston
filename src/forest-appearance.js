import * as T from 'three';
import {photoLayer} from './materials.js';

/** Texture-owned per district; underlying decoded CC0 image is shared. */
export function forestLayer(id,{color=true,repeat=1}={}){
 const source=photoLayer('forest_'+id);
 if(!source)return null;
 const t=source.clone();
 t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
 t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);
 t.needsUpdate=true;return t;
}
/** Half-texel inset into the 2×2 atlas, and a softly arced cluster silhouette. */
export function leafCluster(i,detail=true){
 const g=new T.PlaneGeometry(1,1,1,detail?2:1),u=g.getAttribute('uv'),p=g.getAttribute('position');
 const pad=1/768*.65,x=(i%2)*.5,y=(1-(i>>1))*.5;
 for(let j=0;j<p.count;j++){
  const v=u.getY(j),a=u.getX(j);
  if(detail)p.setXYZ(j,p.getX(j)*(1+.10*v),p.getY(j),Math.sin(Math.PI*v)*.12*(a-.13)+.06*v*v);
  u.setXY(j,x+pad+(a*(.5-2*pad)),y+pad+(v*(.5-2*pad)));
 }
 g.computeVertexNormals();return g;
}
