import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {nextSnapshot,suites} from '../scripts/sync-studio-inventory.mjs';
const require=createRequire(import.meta.url);
const {studioToolCount}=require('../assets/js/joinus-stats.js');
const inventory=(pixf,structf)=>({pixf:{url:suites.pixf,count:pixf},structf:{url:suites.structf,count:structf}});
test('totals track both studios, without a lower-bound suffix',()=>{
  assert.equal(studioToolCount(inventory(6,11)),17);
  assert.equal(studioToolCount(inventory(7,13)),20);
  assert.equal(studioToolCount(null),null);
  assert.equal(studioToolCount(inventory(0,11)),null);
});
test('only changed, valid complete snapshots are written',()=>{
  const previous={...inventory(6,11),verifiedOn:'2026-12-24'};
  assert.equal(nextSnapshot(previous,inventory(6,11),'2026-12-25'),previous);
  assert.deepEqual(nextSnapshot(previous,inventory(7,11),'2026-12-25'),{...inventory(7,11),verifiedOn:'2026-12-25'});
  assert.throws(()=>nextSnapshot(previous,{pixf:inventory(6,11).pixf}));
  assert.throws(()=>nextSnapshot(previous,inventory(0,11)));
});
