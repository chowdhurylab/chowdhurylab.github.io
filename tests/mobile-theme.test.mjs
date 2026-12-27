import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const js=read("assets/js/mobile-theme.js"),css=read("assets/css/mobile-theme.css");
function harness(matches, initial, blocked=false, pathname='/home') {
  const storage=new Map(initial?[["chowdhurylab-mobile-theme",initial]]:[]);
  const attrs=new Map(), made=[], events={};
  const query={matches,addEventListener:(k,fn)=>events[k]=fn};
  function el(){ const attrs=new Map(), handlers={}; return {attrs,handlers,hidden:false,setAttribute(k,v){attrs.set(k,v);},removeAttribute(k){attrs.delete(k);},toggleAttribute(k,force){if(force)attrs.set(k,'');else attrs.delete(k);},addEventListener(k,fn){handlers[k]=fn;}}; }
  const body={appendChild(x){made.push(x);}};
  const moon=el(),sun=el(),button=el();button.querySelector=s=>s.includes("moon")?moon:sun;
  const document={documentElement:{setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)},readyState:"complete",getElementById:()=>null,createElement:()=>button,body};
  const window={location:{pathname},matchMedia:()=>query,localStorage:{getItem:k=>{if(blocked)throw Error("denied");return storage.get(k)},setItem:(k,v)=>{if(blocked)throw Error("denied");storage.set(k,v)}}};
  vm.runInNewContext(js,{window,document});
  return {attrs,storage,button,moon,sun,query,events,made};
}
test("starts light, toggles both modes and persists preference",()=>{
  const h=harness(true);
  assert.equal(h.attrs.has("data-site-theme"),false);
  assert.equal(h.button.hidden,false);
  assert.equal(h.button.attrs.get("aria-pressed"),"false");
  assert.ok(h.sun.attrs.has("hidden"));
  h.button.handlers.click();
  assert.equal(h.attrs.get("data-site-theme"),"dark");
  assert.equal(h.storage.get("chowdhurylab-mobile-theme"),"dark");
  assert.equal(h.button.attrs.get("aria-pressed"),"true");
  assert.ok(h.moon.attrs.has("hidden"));assert.ok(!h.sun.attrs.has("hidden"));
  h.button.handlers.click();
  assert.ok(!h.attrs.has("data-site-theme"));
});
test("desktop starts light and can toggle, and the saved theme restores on every screen",()=>{
  const h=harness(false);assert.ok(!h.button.hidden);assert.ok(!h.attrs.has("data-site-theme"));
  h.button.handlers.click();assert.equal(h.attrs.get("data-site-theme"),"dark");
  assert.equal(h.storage.get("chowdhurylab-mobile-theme"),"dark");
  for(const width of [true,false]){
    const remembered=harness(width,"dark");assert.ok(!remembered.button.hidden);
    assert.equal(remembered.attrs.get("data-site-theme"),"dark");
    remembered.button.handlers.click();assert.ok(!remembered.attrs.has("data-site-theme"));
  }
});
test("theme toggle is home-only while saved dark mode applies everywhere",()=>{
  for(const path of ["/","/home","/home.html","/index.html"])assert.equal(harness(true,"dark",false,path).made.length,1);
  for(const path of ["/author","/members","/publications.html","/research","/moments","/outreach","/joinus"]) {
    const h=harness(true,"dark",false,path);assert.equal(h.made.length,0);assert.equal(h.attrs.get("data-site-theme"),"dark");
  }
  assert.match(css,/html\[data-site-theme="dark"\] \{ color-scheme:dark; background:#000000/);
  assert.match(css,/body\.joinus-page \{ background: #000000/);
});
test("blocked localStorage still allows toggling",()=>{
  const h=harness(true,null,true);h.button.handlers.click();assert.equal(h.attrs.get("data-site-theme"),"dark");
});
test("all site pages load the site theme; no image inversion",()=>{
  for(const p of ["home","members","research","publications","moments","outreach","joinus","author"]){
    const page=read(p+".html");assert.match(page,/mobile-theme\.js/);assert.match(page,/mobile-theme\.css/);
  }
  assert.match(css,/@media \(min-width:901px\)/);
  assert.match(css,/html\[data-site-theme="dark"\] \{ color-scheme:dark/);
  assert.doesNotMatch(js,/query\.matches/);
  assert.match(css,/#home-hero-image[^\n]+background:transparent/);
  assert.match(css,/\.research-theme-figure img[^\n]+background:#fff/);
  assert.doesNotMatch(css,/(?:body|img)\s*\{\s*filter:invert/);
});
function luminance(h){const rgb=h.match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];}
function contrast(a,b){let x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
test("the primary and accent dark text palettes meet WCAG AA contrast on dark surfaces",()=>{
  for(const bg of ["000000","111111","1A1A1A","282828"]){
    for(const fg of ["F1F4F8","E4E9F0","C7D0DD","89BCFF","FFB575"])assert.ok(contrast(fg,bg)>=4.5,`${fg} on ${bg}: ${contrast(fg,bg)}`);
  }
  for(const bg of ["174D9B","934000","5E4700"])assert.ok(contrast("FFFFFF",bg)>=4.5);
});

test("Collaborative Score has a transparent plot and contrasting axes, ticks and labels",()=>{
 const base=read("assets/css/components-joinus.css");
 assert.match(base,/\.joinus-phase-background \{ fill: none; \}/);
 assert.match(css,/\.joinus-phase-plot \{ background:transparent; \}/);
 assert.match(css,/\.joinus-phase-background \{ fill:none; \}/);
 assert.match(css,/\.joinus-phase-label \{ fill:#F1F4F8; \}/);
 assert.match(css,/\.joinus-phase-axes \{ stroke:#E4E9F0; stroke-width:2\.2; \}/);
 assert.match(css,/\.joinus-phase-grid \.joinus-phase-tick \{ stroke:#E4E9F0; stroke-width:2\.2; stroke-opacity:1; \}/);
 assert.ok(contrast("F1F4F8","111111")>=4.5);
 assert.ok(contrast("E4E9F0","111111")>=4.5);
});
