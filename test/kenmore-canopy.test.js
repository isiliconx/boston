import test from 'node:test';
import assert from 'node:assert/strict';
import {KENMORE_CANOPY as C,kenmoreCanopyPoint,makeKenmoreCanopy} from '../src/kenmore-canopy.js';
import {KENMORE_STREET,makeKenmoreSurface} from '../src/kenmore-street.js';

test('Kenmore has nine equally spaced trusses and a wider eastern lip that flattens overhead',()=>{
 assert.equal(C.frameCount,9);assert.equal(C.framePitch,16*.3048);
 assert(C.end-C.start>41&&C.end-C.start<42.7);
 const W=kenmoreCanopyPoint(C.start,0)[2]-kenmoreCanopyPoint(C.start,1)[2],
 E=kenmoreCanopyPoint(C.end,0)[2]-kenmoreCanopyPoint(C.end,1)[2];
 assert(W>4.5&&W<5.7);assert(E>9.5&&E<11.0);
 const points=[0,.01,.15,.50,.95,.98,.99,1].map(t=>kenmoreCanopyPoint(C.end,t));
 assert(points[1][1]-points[0][1]>10*Math.abs(points[1][2]-points[0][2]),'south foot should be near-vertical');
 assert(points[7][1]-points[6][1]<.17*Math.abs(points[7][2]-points[6][2]),'north lip should flatten');
 for(const [i,p] of points.entries())if(i){
  assert(p[1]>points[i-1][1]);
  assert(p[2]<points[i-1][2]);
 }
 const a=makeKenmoreCanopy({quality:'low'});
 const glass=a.root.children.find(c=>c.name.includes('shingles'));
 assert(glass&&glass.material.transparent&&!glass.material.depthWrite);
 assert.equal(glass.geometry.index.count,160*3);
 a.dispose();
});

test('street geometry retains the internal bus lane and the crossing split around the east island',()=>{
 assert.equal(KENMORE_STREET.crossings.length,2);
 assert(KENMORE_STREET.separator.length>=11);
 assert(KENMORE_STREET.busLane.length>=4);
 const a=makeKenmoreSurface({quality:'low'});assert(a.root.children.length>=12);a.dispose();
});
