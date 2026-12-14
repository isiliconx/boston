import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const UNITBOX = new T.BoxGeometry(1,1,1);
const Y = new T.Vector3(0,1,0);
const tmp = new T.Matrix4(), v = new T.Vector3(), k = new T.Vector3(), u = new T.Vector3(), q = new T.Quaternion();
export const clamp = (x,l=0,h=1) => Math.max(l,Math.min(h,x));
export const mix = (a,b,f) => a+(b-a)*f;

export class Batch {
  constructor() { this.buckets=new Map(); }
  add(g,m,uv=null) {
    if(this.upperLimit){
      const p=g.getAttribute('position');
      let a=Infinity,b=-Infinity;
      for(let i=0;i<p.count;i++){const z=p.getZ(i);a=Math.min(a,z);b=Math.max(b,z)}
      const y=this.upperLimit(a,b);
      for(let i=0;i<p.count;i++)if(p.getY(i)>y)p.setY(i,y);
    }
    if(this.pocketLimit!==undefined){
      g.setAttribute('pocketLimit',new T.Float32BufferAttribute(
        new Float32Array(g.getAttribute('position').count).fill(this.pocketLimit),1));
    }
    if(m.userData.trainSeatAccent&&!g.hasAttribute('seatAmber'))
      g.setAttribute('seatAmber',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count),1));
    if (uv) {
      const p=g.getAttribute('position'), tex=g.getAttribute('uv');
      for(let j=0;j<p.count;j++){const lookup=uv(p.getX(j),p.getY(j),p.getZ(j));tex.setXY(j,...lookup);}
    }
    if (!this.buckets.has(m)) this.buckets.set(m,[]);
    this.buckets.get(m).push(g);
  }
  box(m,x,y,z,w,h,d,rx=0,ry=0,rz=0,textureAxes=null) {
    if(Math.min(w,h,d)<1e-4)return;
    const g=UNITBOX.clone().scale(w,h,d);
    if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);
    this.add(g.translate(x,y,z),m,textureAxes);
  }
  round(m,x,y,z,w,h,d,rad=0.045,rx=0,ry=0,rz=0,textureAxes=null) {
    if(Math.min(w,h,d)<1e-4)return;
    let g=new RoundedBoxGeometry(w,h,d,1,rad);
    if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);
    this.add(g.translate(x,y,z),m,textureAxes);
  }
  rod(m,a,b,r=.024,segments=8,r2=r) {
    v.set(...a);k.set(...b);u.copy(k).sub(v);const L=u.length();
    if(L<.0001)return;
    q.setFromUnitVectors(Y,u.multiplyScalar(1/L));
    tmp.compose(v.addScaledVector(k.sub(v),.5),q,new T.Vector3(1,1,1));
    this.add(new T.CylinderGeometry(r2,r,L,segments,1).applyMatrix4(tmp),m);
  }
  tube(m,points,r=.024,radial=8) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    this.add(new T.TubeGeometry(path,Math.max(6,points.length*3),r,radial,false),m);
  }
  quad(m,a,b,c,d,uv=null) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv?.flat()??[0,0,1,0,1,1,0,1],2));
    g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
    this.add(g,m);
  }
  shape(m,outer,holes,project) {
    const s=new T.Shape();
    s.moveTo(...outer[0]);for(const p of outer.slice(1))s.lineTo(...p);s.closePath();
    for(const h of holes) {
      const p=new T.Path();p.moveTo(...h[0]);for(const j of h.slice(1))p.lineTo(...j);p.closePath();s.holes.push(p);
    }
    let g=new T.ShapeGeometry(s);
    if (project.resolution) {
      const src=g.getAttribute('position'), ix=g.index;
      const [maxX,maxY]=project.resolution;
      const vertices=[], normals=[], uvs=[], stack=[];
      const length=(a,b)=>Math.max(Math.abs(a[0]-b[0])/maxX,Math.abs(a[1]-b[1])/maxY);
      const midpoint=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
      for(let j=0;j<ix.count;j+=3){
        stack.push(Array.from({length:3},(_,i)=>{const k=ix.getX(j+i);return [src.getX(k),src.getY(k)];}));
        while(stack.length){
          const [a,b,c]=stack.pop(), l=[length(a,b),length(b,c),length(c,a)], max=Math.max(...l);
          if(max<=1.001){
            for(const [x,y] of [a,b,c]){
              const base=project(x,y),dx=project(x+.0006,y),dy=project(x,y+.0006);
              vertices.push(...base);uvs.push(x,y);
              v.set(dx[0]-base[0],dx[1]-base[1],dx[2]-base[2]);
              u.set(dy[0]-base[0],dy[1]-base[1],dy[2]-base[2]);
              v.cross(u).normalize();normals.push(...v);
            }
          } else if(l[0]===max){const q=midpoint(a,b);stack.push([a,q,c],[q,b,c]);}
          else if(l[1]===max){const q=midpoint(b,c);stack.push([a,b,q],[a,q,c]);}
          else {const q=midpoint(c,a);stack.push([a,b,q],[q,b,c]);}
        }
      }
      g.dispose();g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));this.add(g,m);return;
    }
    const p=g.getAttribute('position'), uv=g.getAttribute('uv');
    for(let j=0;j<p.count;j++) {
      const x=p.getX(j),y=p.getY(j),a=project(x,y);
      p.setXYZ(j,...a);uv.setXY(j,x,y);
    }
    g.computeVertexNormals();this.add(g,m);
  }
  finish(target=new T.Group(),wrap=null) {
    for(const [mat,gs] of this.buckets) {
      for(const g of gs)if(!g.index){
        const count=g.attributes.position.count;
        const index=count>65535?new Uint32Array(count):new Uint16Array(count);
        for(let i=0;i<count;i++)index[i]=i;
        g.setIndex(new T.BufferAttribute(index,1));
      }
      const geo=mergeGeometries(gs);
      if(!geo)throw new Error('Train geometry attribute mismatch '+mat.name);
      geo.computeBoundingSphere();
      geo.computeBoundingBox();
      const mesh=new T.Mesh(geo,mat);
      mesh.name='train:'+mat.name;
      if(mat.name==='glass')mesh.renderOrder=6;
      target.add(wrap?wrap(mesh):mesh);
      for(const g of gs)g.dispose();
    }
    this.buckets.clear();
    return target;
  }
}

export function rrect(x0,y0,x1,y1,r=.065,segments=4) {
  const out=[];r=Math.min(r,(x1-x0)/2,(y1-y0)/2);
  for(const [cx,cy,start] of [[x1-r,y0+r,-Math.PI/2],[x1-r,y1-r,0],[x0+r,y1-r,Math.PI/2],[x0+r,y0+r,Math.PI]]) {
    for(let k=0;k<=segments;k++){
      const a=start+k/segments*Math.PI/2;
      out.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);
    }
  }
  return out;
}
export function frame(batch,mat,x0,y0,x1,y1,r,width,project) {
  batch.shape(mat,rrect(x0,y0,x1,y1,r),[rrect(x0+width,y0+width,x1-width,y1-width,Math.max(.012,r-width))],project);
}
export function silk(batch,atlas,key,center,width,height,right=[1,0,0],up=[0,1,0]) {
  const [xl,yb,xr,yt]=atlas.rects[key];
  const p=(s,t)=>center.map((x,n)=>x+s*width*.5*right[n]+t*height*.5*up[n]);
  batch.quad(atlas.material,p(-1,-1),p(1,-1),p(1,1),p(-1,1),[[xl,yb],[xr,yb],[xr,yt],[xl,yt]]);
}
