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
test('polar distance represents total papers and angle represents co-authorship share',()=>{
 const html=render({maxFrequency:4,cells:[{lead:0,co:2,count:4},{lead:2,co:0,count:1},{lead:1,co:1,count:2}]});
 const b=circles(html);
 assert.equal(b.length,3);
 assert.ok(Math.abs(b[0][2]**2/b[1][2]**2-4)<.01);
 assert.ok(b.every(([x,y])=>Math.abs(Math.hypot(x-41,y-364)-320)<.002));
 assert.equal(b[0][0],41);
 assert.equal(b[1][1],364);
 assert.ok(Math.abs((b[2][0]-41)-(364-b[2][1]))<.002);
 assert.equal(b[0][2],24);
 assert.doesNotMatch(html,/<polygon/);
 assert.match(html,/Quarter-circle polar plot/);
});
test('nearby future observations share a scale without circles overlapping',()=>{
 const cells=[{lead:0,co:1,count:4},{lead:0,co:2,count:3},{lead:1,co:2,count:1},{lead:20,co:40,count:1}];
 const b=circles(render({maxFrequency:4,cells}));
 b.forEach(([x,y,r],i)=>b.slice(i+1).forEach(([u,v,s])=>assert.ok(Math.hypot(x-u,y-v)>r+s)));
});
test('empty authorship data has an accessible message',()=>assert.match(render({cells:[]}),/No authorship data/));
