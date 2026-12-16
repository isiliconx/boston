import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {municipalSeason,createKendallTrees} from '../src/kendall-trees.js';

test('Kendall municipal crowns retain tapered surveyed stems but shed all foliage in December',()=>{
 const group=new T.Group();
 const trees=createKendallTrees(group,[{genus:'honeylocust',height:6.54,radius:2.15,dbh:.127,id:'40125',x:12.118,y:.52,z:-22.794}], 'medium');
 const [bark,leaves]=group.children;
 assert(bark.geometry.index.count>4000);
 assert(leaves.isInstancedMesh&&leaves.count>1000);
 const s=bark.geometry.attributes.position;
 let diameter=0,n=0;
 for(let i=0;i<s.count;i++)if(Math.abs(s.getY(i)-(.52+1.372))<.002){
  diameter=Math.max(diameter,2*Math.hypot(s.getX(i)-12.118,s.getZ(i)+22.794));n++;
 }
 assert(n>=8&&Math.abs(diameter-.127)<.001);
 trees.update(349);assert.equal(leaves.count,0);assert.equal(leaves.visible,false);assert.equal(bark.visible,true);
 trees.update(198);assert(leaves.count>1000&&leaves.visible);
 const matrix=new T.Matrix4(),origin=new T.Vector3();
 leaves.getMatrixAt(0,matrix);origin.setFromMatrixPosition(matrix);
 assert(origin.y>.52+2.2);
 trees.dispose();
});
test('No evergreen exceptions, physically graduated spring and autumn coverage',()=>{
 assert.deepEqual(municipalSeason(198),{coverage:1,autumn:0});
 assert.deepEqual(municipalSeason(349),{coverage:0,autumn:1});
 assert(municipalSeason(126).coverage>.4&&municipalSeason(126).coverage<.7);
 assert(municipalSeason(294).coverage>.4&&municipalSeason(294).coverage<.7);
});
