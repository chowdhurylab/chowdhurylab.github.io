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
      setAttribute(k,v){this.attrs[k]=v},matches(){return false},contains(){return false},focus(){this.focused=true}};
  }
  const listeners = {};
  const document = {getElementById:element,querySelectorAll:()=>[],addEventListener:(n,fn)=>listeners[n]=fn,hidden:false};
  let interval, stopped=false;
  const window = {matchMedia:()=>({matches:reduced,addEventListener(){}}),
    setInterval(fn){interval=fn;return 1},clearInterval(){stopped=true;interval=null}};
  const json = {"assets/data/latest.json":JSON.parse(read("assets/data/latest.json")),"assets/data/publications.json":JSON.parse(read("assets/data/publications.json"))};
  vm.runInNewContext(read("assets/js/latest-lab-panel.js"),{document,window,fetch:async p=>({ok:true,json:async()=>json[p]}),console});
  const click=(selector,feature)=>listeners.click({target:{closest(s){
    if(s===selector)return feature||this;
    if(s==="#latest-feature"&&selector==="[data-feature]")return this;
    return null;
  }}});
  const open=async()=>{click("#latest-lab-toggle");await new Promise(r=>setImmediate(r));};
  return {element,click,open,auto:()=>interval?.(),isRotating:()=>!!interval,stopped:()=>stopped,json};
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
  f.auto();
  assert.match(p.innerHTML,/openPTM/);
  assert.match(p.innerHTML,/href="\/tools\/openptm\/"/);
  f.click("[data-feature]",{getAttribute:()=> "previous",closest:()=>true});
  assert.ok(p.innerHTML.includes(article.title));
  f.click("#latest-lab-close");
  assert.ok(f.stopped()&&!f.isRotating());
});
test("reduced motion leaves carousel manually operable",async()=>{
  const f=fixture(true);
  await f.open();
  assert.ok(!f.isRotating());
  f.click("[data-feature]",{getAttribute:()=> "next",closest:()=>true});
  assert.match(f.element("latest-feature-slide").innerHTML,/openPTM/);
});
test("shared markup and monochrome compact filter styles",()=>{
  const nav=read("assets/js/navbar-component.js"),css=read("assets/css/nav-latest-lab.css");
  assert.doesNotMatch(nav,/<h3>Latest in Lab<\/h3>/);
  assert.match(nav,/id="latest-feature"/);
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
});
