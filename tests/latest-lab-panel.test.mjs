import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read = p => fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
function fixture(reduced=false) {
  const els = {};
  function element(id) {
    return els[id] ||= {innerHTML:"",textContent:"",attrs:{},hidden:false,
      classList:{classes:new Set(id==="latest-lab-panel"?["is-collapsed"]:[]),toggle(c,on){on?this.classes.add(c):this.classes.delete(c)},contains(c){return this.classes.has(c)}},
      setAttribute(k,v){this.attrs[k]=v},matches(){return false},contains(){return false},focus(){this.focused=true},
      querySelector(selector){if(selector!==".is-outgoing"||!this.innerHTML.includes("is-outgoing"))return null;return {remove:()=>{this.innerHTML=this.innerHTML.replace(/<div class="latest-feature-frame is-outgoing[^>]*>[\s\S]*?<\/div>/,"");}};}};
  }
  const listeners = {};
  const document = {getElementById:element,querySelectorAll:()=>[],addEventListener:(n,fn)=>listeners[n]=fn,hidden:false};
  let sequence=0, stopped=false;
  const timers=new Map();
  const window = {matchMedia:()=>({matches:reduced,addEventListener(){}}),
    setTimeout(fn,ms){let id=++sequence;timers.set(id,{fn,ms});return id;},
    clearTimeout(id){stopped=true;timers.delete(id);}};
  function runTimer(delay){const next=[...timers.entries()].find(([,t])=>t.ms===delay);if(next){timers.delete(next[0]);next[1].fn();}}
  function carouselDelay(){return [...timers.values()].find(t=>t.ms>=1500)?.ms;}
  const json = {"assets/data/latest.json":JSON.parse(read("assets/data/latest.json")),"assets/data/publications.json":JSON.parse(read("assets/data/publications.json"))};
  vm.runInNewContext(read("assets/js/latest-lab-panel.js"),{document,window,fetch:async p=>({ok:true,json:async()=>json[p.split('?')[0]]}),console});
  const click=(selector,feature)=>listeners.click({target:{closest(s){
    if(s===selector)return feature||this;
    if(s==="#latest-lab-panel" && ["#latest-lab-toggle","#latest-lab-close","#latest-feature-slide","[data-feature]",".latest-lab-filter","#latest-lab-panel-body"].includes(selector))return this;
    if(s==="#latest-feature"&&selector==="[data-feature]")return this;
    return null;
  }}});
  const open=async()=>{click("#latest-lab-toggle");await new Promise(r=>setImmediate(r));};
  const wheel=(dx,dy)=>{let canceled=false;listeners.wheel({target:{closest:s=>s==="#latest-feature-slide"?{}:null},deltaX:dx,deltaY:dy,preventDefault(){canceled=true;}});return canceled;};
  return {element,click,wheel,open,auto:()=>runTimer(carouselDelay()),finishSwipe:()=>runTimer(300),carouselDelay,isRotating:()=>!!carouselDelay(),stopped:()=>stopped,json};
}
test("compact carousel features latest archive article and latest software link",async()=>{
  const f=fixture();
  await f.open();
  const p=f.element("latest-feature-slide");
  const article=f.json["assets/data/publications.json"].publications[0];
  assert.ok(p.innerHTML.includes(article.title));
  assert.ok(p.innerHTML.includes(article.link));
  assert.match(p.innerHTML,/class="latest-feature-journal"/);
  assert.match(p.innerHTML,/class="latest-feature-year"/);
  assert.equal((p.innerHTML.match(/pixel-on|pixel-off/g)||[]).length,100);
  assert.match(f.element("latest-lab-list").innerHTML,/Ashmita Mainali/);
  assert.ok(f.isRotating());
  assert.equal(f.carouselDelay(),1500);
  f.auto();
  assert.match(p.innerHTML,/class="latest-feature-frame is-outgoing" aria-hidden="true" inert/);
  assert.match(p.innerHTML,/class="latest-feature-frame is-incoming"/);
  assert.equal(f.carouselDelay(),1800);
  assert.match(p.innerHTML,/openPTM/);
  assert.match(p.innerHTML,/href="\/tools\/openptm\/"/);
  f.finishSwipe();
  assert.doesNotMatch(p.innerHTML,/is-outgoing/);
  assert.match(p.innerHTML,/openPTM/);
  assert.equal(f.wheel(0,100),false);
  assert.match(p.innerHTML,/openPTM/);
  assert.equal(f.wheel(-80,2),true);
  assert.ok(p.innerHTML.includes(article.title));
  assert.match(p.innerHTML,/is-incoming is-backward/);
  f.click("#latest-lab-close");
  assert.ok(f.stopped()&&!f.isRotating());
});
test("outside clicks and mobile taps dismiss the panel without swallowing inside clicks",async()=>{
  const f=fixture();
  const panel=f.element("latest-lab-panel"),toggle=f.element("latest-lab-toggle");
  await f.open();
  assert.equal(toggle.attrs["aria-expanded"],"true");
  f.click("#latest-lab-panel-body");
  assert.equal(panel.classList.contains("is-collapsed"),false);
  f.click("#main");
  assert.equal(panel.classList.contains("is-collapsed"),true);
  assert.equal(toggle.attrs["aria-expanded"],"false");
  assert.equal(f.isRotating(),false);
  await f.open();
  f.click("#mobile-page");
  assert.equal(panel.classList.contains("is-collapsed"),true);
  assert.equal(f.isRotating(),false);
  await f.open();
  f.click("#latest-lab-toggle");
  assert.equal(panel.classList.contains("is-collapsed"),true);
});
test("reduced motion leaves carousel manually operable",async()=>{
  const f=fixture(true);
  await f.open();
  assert.ok(!f.isRotating());
  assert.equal(f.wheel(60,4),true);
  assert.match(f.element("latest-feature-slide").innerHTML,/openPTM/);
  assert.doesNotMatch(f.element("latest-feature-slide").innerHTML,/is-incoming|is-outgoing/);
});
test("shared markup and monochrome compact filter styles",()=>{
  const nav=read("assets/js/navbar-component.js"),css=read("assets/css/nav-latest-lab.css");
  assert.doesNotMatch(nav,/<h3>Latest in Lab<\/h3>/);
  assert.match(nav,/id="latest-feature"/);
  assert.doesNotMatch(nav,/data-feature="(?:previous|next)"/);
  assert.match(css,/\.latest-lab-filters button\.latest-lab-filter\.is-active\s*\{[^}]*background: #fff;[^}]*color: #000 !important/);
  assert.match(css,/padding: 2px 8px;\s*font: 400 var\(--latest-font-size\)/);
  assert.match(css,/--latest-font-size: \.76rem;/);
  assert.match(css,/--latest-lime: #7CFC00;/);
  assert.match(css,/--latest-font: system-ui/);
  assert.doesNotMatch(css,/Pixelify Sans|Pixelify\+Sans/);
  assert.match(css,/\.latest-feature-label \{ color: var\(--latest-lime\)/);
  assert.match(css,/\.latest-lab-date \{\s*color: var\(--latest-lime\);/);
  assert.match(css,/\.latest-feature-year \{ color: var\(--latest-lime\); \}/);
  assert.match(css,/box-shadow: 0 1px 0 var\(--latest-lime\);/);
  assert.match(css,/box-shadow: inset 0 2px 3px var\(--latest-lime\);/);
  assert.match(css,/\.latest-feature-journal \{ color: #fff; \}/);
  assert.match(css,/transform: translateY\(3px\)/);
  assert.match(css,/animation: latest-feature-ticker-in \.3s/);
  assert.match(css,/animation: latest-feature-ticker-out \.3s/);
});

test("sidebar welcomes new members and shows no photographs", async()=>{
  const f=fixture();
  await f.open();
  const markup=f.element("latest-lab-list").innerHTML;
  for (const name of ["Brandon Shurdhi","Athul Suresh","Vaskur Kanti Roy (VK)","Supantha Dey","Halcy","Erin"]) assert.ok(markup.includes(name),name);
  assert.doesNotMatch(markup,/<img\b|latest-lab-image/);
  assert.ok(markup.indexOf("Brandon Shurdhi")<markup.indexOf("Athul Suresh"));
  assert.ok(markup.indexOf("Athul Suresh")<markup.indexOf("Vaskur Kanti Roy"));
  assert.ok(f.json["assets/data/latest.json"].latestInLab.every(item=>!item.image));
});
