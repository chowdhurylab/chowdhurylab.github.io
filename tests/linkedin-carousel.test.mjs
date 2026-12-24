import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("LinkedIn carousel advances across repeated batches with no terminal scroll gap",async()=>{
  const data=JSON.parse(read("assets/data/linkedin.json"));
  const callbacks={}; let nextFrame,load;
  const cardStep=336, width=data.items.length*cardStep;
  const track={innerHTML:"",querySelector:()=>({getBoundingClientRect:()=>({width})})};
  const shell={clientWidth:950,scrollLeft:0,querySelector:()=>track,matches:()=>false,contains:()=>false,addEventListener:(name,fn)=>{callbacks[name]=fn;}};
  const mount={innerHTML:"",querySelector:selector=>selector.includes("shell")?shell:track};
  const reduced={matches:false};
  const document={getElementById:()=>mount,addEventListener:(_,fn)=>{load=fn;},hidden:false};
  const window={matchMedia:()=>reduced,addEventListener(){},requestAnimationFrame:fn=>{nextFrame=fn;}};
  vm.runInNewContext(read("assets/js/linkedin-component.js"),{document,window,fetch:async()=>({json:async()=>data}),console});
  await load();
  assert.equal(shell.scrollLeft,width);
  assert.equal((track.innerHTML.match(/<a class="linkedin-loop-card"/g)||[]).length,data.items.length*3);
  assert.equal((track.innerHTML.match(/<a\b/g)||[]).length,data.items.length*3);
  for(const item of data.items)assert.ok(track.innerHTML.includes('href="'+item.href.replace(/&/g,'&amp;')+'"'));
  assert.doesNotMatch(track.innerHTML,/View post|linkedin-post-link/);
  nextFrame(16);
  for(let i=2;i<10000;i++) {
    nextFrame(i*16);
    assert.ok(shell.scrollLeft>=width && shell.scrollLeft<width*2);
  }
  shell.scrollLeft=2*width+20;callbacks.scroll();assert.equal(shell.scrollLeft,width+20);
  shell.scrollLeft=width-20;callbacks.scroll();assert.equal(shell.scrollLeft,2*width-20);
  reduced.matches=true;const current=shell.scrollLeft;nextFrame(160000);assert.equal(shell.scrollLeft,current);
});
test("titles occupy one line, descriptions have a synchronized three-line slot",()=>{
  const css=read("assets/css/components-home.css");
  assert.match(css,/\.linkedin-loop-content h3 \{[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis/);
  assert.match(css,/\.linkedin-loop-content p \{[^}]*line-height: 1\.45;[^}]*block-size: 4\.35em;[^}]*-webkit-line-clamp: 3/);
  assert.doesNotMatch(css,/animation: linkedin-loop-scroll/);
  assert.ok(JSON.parse(read("assets/data/linkedin.json")).items.every(i=>i.title.length<=32));
});
test("Join Us lists both critical minerals meetings",()=>{
  const names=JSON.parse(read("assets/data/joinus.json")).researchStats.conferences;
  assert.ok(names.includes("Critical Minerals Conference, Missouri"));
  assert.ok(names.includes("Critical Mineral Innovation Hub Annual Meeting"));
  assert.ok(!names.includes("Critical Minerals Conference"));
});
