import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {maker} from '../src/station-geometry.js';
import {stationVoids,cutStationGeometry,rampFurnitureZones,intersectsRampFurniture,movableLandingFurniture,fitsLandingFurniture} from '../src/station-voids.js';

const q=(p={})=>({key:'A',leadKey:'A',face:1,side:1,x:1.8,y:1,d:4,width:1.8,height:2.42,
 run:{length:8,lead:.48,rise:-2.89,n:17},...p});
const geom=(a,b,c,d)=>{
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));
 g.setAttribute('color',new T.Float32BufferAttribute([.3,.4,.6,.3,.6,.6,.7,.6,.6,.7,.4,.6],3));
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,1,1,0],2));
 g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
 return g;
};
test('one physical aperture per choice group; rising and lateral cuts clear the right surfaces',()=>{
 const down=q(),up=q({face:-1,d:9,run:{length:8,lead:.48,rise:3.16,n:18}}),
  wall=q({face:0,x:-5.4,side:-1,d:55,run:{length:2.1,lead:.12,rise:0,n:0}});
 const duplicate=q({key:'B'}),legacy=q({run:undefined});
 const [floor,landing,clearance,soffit,rear]=stationVoids([down,duplicate,legacy,up,wall],4.65,true);
 assert.deepEqual(floor.low.map(n=>+n.toFixed(2)),[.9,-2.31,4.48]);
 assert.deepEqual(floor.high,[2.7,2.84,12]);
 assert.equal(landing.kind,'lower landing');
 assert.ok(landing.high[1]<down.y&&landing.low[2]===floor.high[2]);
 assert.equal(clearance.kind,'stair clearance');
 assert.ok(clearance.low[1]>1);
 assert.equal(soffit.kind,'stair soffit');
 assert.ok(soffit.low[2]===1&&soffit.high[2]<8.52&&soffit.high[2]>1);
 assert.equal(rear.kind,'rear wall');
 assert.ok(rear.low[0]<-8&&rear.high[1]>=3.7&&rear.high[0]<-5.4);
 assert.deepEqual(stationVoids([duplicate,legacy],4.65,true),[]);
});
test('an indexed flat floor has an actual hole with unchanged surrounding texture and vertex shading',()=>{
 const corners=[[0,1,0],[0,1,15],[4,1,15],[4,1,0]];
 const mesh=geom(...corners);
 const volumes=stationVoids([q()],5.7,true);
 const cut=cutStationGeometry(mesh,corners.flat(),volumes);
 assert.ok(cut&&cut!==mesh);
 const p=cut.attributes.position,n=cut.attributes.normal,c=cut.attributes.color,uv=cut.attributes.uv;
 let area=0;
 for(let i=0;i<cut.index.count;i+=3){
   const [ia,ib,ic]=[i,i+1,i+2].map(j=>cut.index.getX(j));
   const get=k=>new T.Vector3().fromBufferAttribute(p,k);
   area+=get(ib).sub(get(ia)).cross(get(ic).sub(get(ia))).length()*.5;
 }
 assert.ok(Math.abs(area-(60-1.8*(12-4.48)))<.0001,area);
 for(let i=0;i<p.count;i++){
   assert.ok(Math.abs(uv.getX(i)-p.getX(i)/4)<1.e-6);
   assert.ok(Math.abs(uv.getY(i)-p.getZ(i)/15)<1.e-6);
   assert.ok(Math.abs(c.getX(i)-(.3+p.getX(i)*.1))<1.e-6);
   assert.ok(Math.abs(c.getY(i)-(.4+p.getZ(i)*.2/15))<1.e-6);
   assert.equal(n.getY(i),1);
 }
 const wholly=[[1.39,1,5],[1.39,1,6],[2,1,6],[2,1,5]];
 const other=geom(...wholly);
 assert.equal(cutStationGeometry(other,wholly.flat(),volumes),null);
 assert.equal(cutStationGeometry(mesh,corners.flat(),stationVoids([q({d:70})],5.7,true)),mesh);
});
test('builder cuts rotated shell/fittings but not stairs, using the same frame as the deck',()=>{
 const shaft=q({face:0,side:1,x:4.8,d:5.7,run:{length:1.6,lead:.34,rise:0,n:0}});
 const drop=q({d:7,width:1.4,run:{length:7.3,lead:.5,rise:-3.09,n:18}});
 const lift=q({d:18,run:{length:6.5,lead:.5,rise:4.3,n:24}});
 const frame=(d)=>({position:new T.Vector3(432,23,-985-d).applyAxisAngle(new T.Vector3(0,1,0),.32),
   quaternion:new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.32),spacing:4.35});
 const base=frame(9).position,b=maker(frame,base);
 const floor=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),
 wall=new T.MeshBasicMaterial({side:T.DoubleSide}),ceiling=new T.MeshBasicMaterial({side:T.DoubleSide}),
 beam=new T.MeshBasicMaterial({side:T.DoubleSide}),stair=new T.MeshBasicMaterial({side:T.DoubleSide});
 b.setVoids(stationVoids([shaft,drop,lift],4.7,true));
 b.strip(0,28,[[.42,1],[5.4,1]],floor,{step:1.73});
 b.strip(0,28,[[5.4,.3],[5.4,4.6]],wall,{step:1.89});
 b.strip(0,28,[[.42,4.65],[5.4,4.65]],ceiling,{step:1.64});
 b.box(beam,2.7,4.54,23,.1+3.24,.17,.28);
 b.setVoids([]);
 b.box(stair,1.8,.69,9,1.38,.03,.55);
 const {group,dispose}=b.finalize();group.updateMatrixWorld(true);
 group.traverse(o=>{if(o.isInstancedMesh)o.computeBoundingSphere()});
 const first=(x,y,d,direction,material)=>new T.Raycaster(b.at(x,y,d).add(base),
   new T.Vector3(...direction).applyQuaternion(frame(d).quaternion).normalize())
   .intersectObject(group,true).find(hit=>hit.object.material===material)?.distance??null;
 assert.equal(first(1.8,3,10,[0,-1,0],floor),null);
 assert.ok(Math.abs(first(3.6,3,10,[0,-1,0],floor)-2)<.001);
 assert.ok(Math.abs(first(1.8,3,9,[0,-1,0],stair)-2.295)<.001);
 assert.equal(first(4,2,shaft.d,[1,0,0],wall),null);
 assert.ok(Math.abs(first(4,4,shaft.d,[1,0,0],wall)-1.4)<.001);
 assert.ok(Math.abs(first(4,2,shaft.d+1,[1,0,0],wall)-1.4)<.001);
 assert.equal(first(1.8,3,23,[0,1,0],ceiling),null);
 assert.equal(first(1.8,3,23,[0,1,0],beam),null);
 assert.ok(Math.abs(first(3.8,3,23,[0,1,0],beam)-1.455)<.001);
 dispose();
});


test('a rear-wall passage does not perforate the flat landing on either side',()=>{
 for(const side of [-1,1])for(const rise of [0,-2.2,2.2]){
  const portal=q({face:0,side,x:side*5,d:10,run:{length:3.5,lead:.44,rise,n:rise?13:0}});
  const aperture=stationVoids([portal],4.85,true);
  const corners=[[side*5.13,1,9.35],[side*5.13,1,10.65],[side*5.31,1,10.65],[side*5.31,1,9.35]];
  const landing=geom(...corners);
  assert.equal(cutStationGeometry(landing,corners.flat(),aperture),landing);
  const at=[[side*5.7,1,9.35],[side*5.7,1,10.65],[side*6,1,10.65],[side*6,1,9.35]];
  const after=geom(...at),floor=cutStationGeometry(after,at.flat(),aperture);
  if(rise<0)assert.equal(floor,null);else assert.equal(floor,after);
 }
});

test('non-indexed wall triangle stays compatible with adjacent uncut wall triangles',()=>{
 const all=[[5.4,0,3],[5.4,1,9],[5.4,5,5]],m=new T.BufferGeometry();
 m.setAttribute('position',new T.Float32BufferAttribute(all.flat(),3));m.computeVertexNormals();
 const v=stationVoids([q({face:0,x:5.05,d:6,run:{length:2.9,lead:.3,rise:0,n:0}})],5.7,true);
 const clipped=cutStationGeometry(m,all.flat(),v);
 assert.notEqual(clipped,m);
 assert.ok(clipped.attributes.position.count>3);
 assert.equal(clipped.index,null);
});

test('pitched box rises in the yaw-relative travel direction',()=>{
 const frame=d=>({position:new T.Vector3(0,0,-d),quaternion:new T.Quaternion()});
 const b=maker(frame,new T.Vector3()),mat=new T.MeshBasicMaterial();
 const yaw=.62,pitch=.43;
 b.box(mat,2,3,4,.11,.08,3,yaw,pitch);
 const {group,dispose}=b.finalize(),matrix=new T.Matrix4();
 group.children[0].getMatrixAt(0,matrix);
 const front=new T.Vector3(0,0,-.5).applyMatrix4(matrix),back=new T.Vector3(0,0,.5).applyMatrix4(matrix);
 const delta=front.sub(back),horizontal=new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
 assert.ok(Math.abs(delta.y-3*Math.sin(pitch))<1.e-6);
 assert.ok(Math.abs(delta.dot(horizontal)-3*Math.cos(pitch))<1.e-6);
 dispose();
});

test('whole ramp furniture stays clear of graded and level joins without deleting columns',()=>{
 const flat=q({key:'flat',leadKey:'flat',face:0,x:-4,side:-1,d:20,run:{n:0,lead:.20,length:2.2,rise:0}});
 const ramp=q({key:'ramp',leadKey:'ramp',face:1,x:2,d:5,run:{n:0,lead:0,length:3.7,rise:.16}});
 const stair=q();
 const alias={...ramp,key:'alias'};
 const z=rampFurnitureZones([flat,ramp,stair,alias]);
 assert.equal(z.length,2);
 const b={rampFurnitureZones:z},d={side:1};
 // The feet or back of a bench extending past the ramp end still need
 // clearance even if the bench center itself stands on the flat deck.
 assert.equal(fitsLandingFurniture(b,d,2,9.65,.5,1.12),false);
 assert.equal(fitsLandingFurniture(b,d,2,10.2,.5,1.12),true);
 assert.equal(fitsLandingFurniture(b,{side:-1},-6.32,20,.2,.16),false);
 assert.equal(fitsLandingFurniture(b,{side:-1,opposite:true},-6.32,20,.2,.16),true);
 assert.equal(intersectsRampFurniture(z,{side:1,minX:0,maxX:.3,minD:5,maxD:6}),false);
 assert.equal(movableLandingFurniture.has('column'),false);
 assert.equal(movableLandingFurniture.has('elevator'),false);
});
