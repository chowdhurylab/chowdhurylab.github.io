import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
async function harness({phone=false,reduced=false,hover=false,focus=false}={}){
 const elements={}, events={}, timers=new Map(); let id=0;
 const el=()=>({innerHTML:"",textContent:"",hidden:false,setAttribute(){},querySelector(){return null;},classList:{toggle(){},contains(){return true;}}});
 for(const key of ["latest-lab-list","latest-feature-slide","latest-feature-controls","latest-feature-progress","latest-feature","latest-lab-panel","latest-lab-toggle"])elements[key]=el();
 elements["latest-feature"].matches=()=>hover; elements["latest-feature"].contains=()=>focus;
 const document={hidden:false,activeElement:{matches:()=>focus},getElementById:k=>elements[k],querySelectorAll:()=>[],addEventListener(n,fn){events[n]=fn;}};
 const window={addEventListener(){},matchMedia:q=>({matches:q.includes("max-width")?phone:q.includes("reduced-motion")?reduced:hover,addEventListener(){}}),
 setTimeout(fn,delay){timers.set(++id,{fn,delay});return id;},clearTimeout(i){timers.delete(i);},InlineAudioControl:{render:()=>"",init(){},stopCurrent(){}}};
 const data=JSON.parse(read("assets/data/latest.json")); const pubs={publications:[{articleType:"Article",title:"Latest paper",year:2026,link:"https://example.com/paper"}]};
 vm.runInNewContext(read("assets/js/latest-lab-panel.js"),{window,document,console,fetch:async path=>({ok:true,json:async()=>path.includes("latest.json")?data:pubs})});
 events.click({target:{closest:s=>s==="#latest-lab-toggle"?{}:null}});
 await new Promise(resolve=>setImmediate(resolve));
 const advance=()=>{const pending=[...timers.values()].find(x=>x.delay===1500);assert.ok(pending);pending.fn();};
 const click=action=>{const button={closest:s=>s==="#latest-feature"?{}:null,getAttribute:()=>action};events.click({target:{closest:s=>s==="[data-feature]"?button:s==="#latest-lab-panel"?{}:null}});};
 return {elements,timers,advance,click};
}
test("phone carousel advances even with persistent touch focus and hover",async()=>{
 const h=await harness({phone:true,hover:true,focus:true});
 h.advance();assert.match(h.elements["latest-feature-slide"].innerHTML,/openPTM/);
});
test("desktop/tablet hover pause and ordinary autoplay remain unchanged",async()=>{
 const hovered=await harness({hover:true,focus:true});hovered.advance();assert.doesNotMatch(hovered.elements["latest-feature-slide"].innerHTML,/openPTM/);
 const ordinary=await harness();ordinary.advance();assert.match(ordinary.elements["latest-feature-slide"].innerHTML,/openPTM/);
});
test("phone manual arrows work with reduced motion even when automatic timer is off",async()=>{
 const h=await harness({phone:true,reduced:true,focus:true});assert.equal(h.timers.size,0);
 h.click("next");assert.match(h.elements["latest-feature-slide"].innerHTML,/openPTM/);
 h.click("previous");assert.match(h.elements["latest-feature-slide"].innerHTML,/Latest paper/);
 assert.match(read("assets/js/navbar-component.js"),/data-feature="previous"/);
 assert.match(read("assets/js/navbar-component.js"),/data-feature="next"/);
 assert.match(read("assets/css/nav-latest-lab.css"),/\.latest-feature-controls \.latest-feature-phone-arrow \{ display:none; \}/);
});
