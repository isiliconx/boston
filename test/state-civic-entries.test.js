import test from 'node:test';
import assert from 'node:assert/strict';
import {makeStateCivicEntry,STATE_CIVIC_PORTALS} from '../src/state-civic-entries.js';

test('Washington Mall is a distinct 22-riser outdoor stair and never gains a fictional lift',()=>{
 const info=STATE_CIVIC_PORTALS.washingtonMall;
 assert.equal(info.id,'door-state-cityhall');
 assert.equal(info.riserCount,22);
 assert.equal(info.lift,undefined);
 assert(info.at[0]<-20&&info.at[1]<-65);
 const model=makeStateCivicEntry('washingtonMall',{withContext:false});
 try{assert.equal(model.visualOnly,true);assert(model.root.children.some(o=>o.isInstancedMesh));}
 finally{model.dispose();}
});
test('Exchange models separate glazing and lift 975 without duplicating Congress / lift 974',()=>{
 const info=STATE_CIVIC_PORTALS.exchange;
 assert.equal(info.id,'door-state-exchange');
 assert.equal(info.riserCount,19);
 assert.equal(info.lift,'975');
 assert(info.at[0]>64&&info.at[1]>40);
 const model=makeStateCivicEntry('exchange');
 try{assert.equal(model.visualOnly,true);assert(model.root.children.some(o=>o.material?.transparent));}
 finally{model.dispose();}
});
