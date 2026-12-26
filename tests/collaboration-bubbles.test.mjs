import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/js/joinus-component.js',import.meta.url),'utf8');
const context={document:{addEventListener(){}}};
vm.runInNewContext(source.replace("document.addEventListener('DOMContentLoaded', loadJoinUs);","globalThis.renderPhase=renderCollaborationPhase;"),context);
const render=context.renderPhase;
function circles(html){
  return [...html.matchAll(/<circle class="joinus-phase-bubble" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map(m=>m.slice(1).map(Number));
}
test('quarter-circle chart uses exact first- and co-author counts with equal scales and padded axes',()=>{
 const html=render({maxFrequency:4,cells:[{lead:0,co:2,count:4},{lead:2,co:0,count:1},{lead:1,co:1,count:2}]});
 const b=circles(html);
 assert.equal(b.length,3);
 assert.ok(Math.abs(b[0][2]**2/b[1][2]**2-4)<.01);
 assert.deepEqual(b[0].slice(0,2),[88,50]);
 assert.deepEqual(b[1].slice(0,2),[408,370]);
 assert.deepEqual(b[2].slice(0,2),[248,210]);
 assert.ok(b.every(([x,y,r])=>x-r>49 && y+r<409));
 assert.ok(Math.abs(b[0][2]**2/(24**2)-2)<.001);
 assert.match(html,/Number of first-author papers/);
 assert.match(html,/Number of co-author papers/);
 assert.match(html,/current and former lab members/);
 assert.match(html,/Quarter-circle grid/);
 assert.doesNotMatch(html,/100% first-author/);
});
test('nearby future observations share a scale and remain inside padded axes',()=>{
 const cells=[{lead:0,co:1,count:4},{lead:0,co:2,count:3},{lead:1,co:2,count:1},{lead:20,co:40,count:1}];
 const b=circles(render({maxFrequency:4,cells}));
 assert.ok(b.every(([x,y,r])=>x-r>49 && y+r<409));
 assert.ok(Math.abs(b[0][2]**2/b[2][2]**2-4)<.02);
});
test('empty authorship data has an accessible message',()=>assert.match(render({cells:[]}),/No authorship data/));

test('axes begin at zero with a gap and the outer quadrant is individually styled',()=>{
 const html=render({maxFrequency:1,cells:[{lead:0,co:2,count:1}]});
 assert.match(html,/class="joinus-phase-axes" d="M49 50V370 M88 409H408"/);
 assert.equal((html.match(/class="joinus-phase-outer"/g)||[]).length,1);
 assert.match(html,/class="joinus-phase-inner" d="M88 409 A39 39 0 0 0 49 370"/);
 assert.match(html,/class="joinus-phase-outer" d="M408 409 A359 359 0 0 0 49 50"/);
});

test('tick marks straddle both axis lines symmetrically',()=>{
 const html=render({maxFrequency:1,cells:[{lead:0,co:2,count:1}]});
 assert.match(html,/class="joinus-phase-tick" x1="88" y1="405" x2="88" y2="413"/);
 assert.match(html,/class="joinus-phase-tick" x1="45" y1="370" x2="53" y2="370"/);
});
