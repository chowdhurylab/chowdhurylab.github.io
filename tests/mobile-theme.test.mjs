import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const js=read("assets/js/mobile-theme.js"),css=read("assets/css/mobile-theme.css");
function harness(matches, initial, blocked=false) {
  const storage=new Map(initial?[["chowdhurylab-mobile-theme",initial]]:[]);
  const attrs=new Map(), made=[], events={};
  const query={matches,addEventListener:(k,fn)=>events[k]=fn};
  function el(){ const attrs=new Map(), handlers={}; return {attrs,handlers,hidden:false,setAttribute(k,v){attrs.set(k,v);},removeAttribute(k){attrs.delete(k);},addEventListener(k,fn){handlers[k]=fn;}}; }
  const body={appendChild(x){made.push(x);}};
  const moon=el(),sun=el(),button=el();button.querySelector=s=>s.includes("moon")?moon:sun;
  const document={documentElement:{setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)},readyState:"complete",getElementById:()=>null,createElement:()=>button,body};
  const window={matchMedia:()=>query,localStorage:{getItem:k=>{if(blocked)throw Error("denied");return storage.get(k)},setItem:(k,v)=>{if(blocked)throw Error("denied");storage.set(k,v)}}};
  vm.runInNewContext(js,{window,document});
  return {attrs,storage,button,moon,sun,query,events,made};
}
test("mobile starts light, toggles both modes and persists preference",()=>{
  const h=harness(true);
  assert.equal(h.attrs.has("data-mobile-theme"),false);
  assert.equal(h.button.hidden,false);
  assert.equal(h.button.attrs.get("aria-pressed"),"false");
  assert.ok(h.sun.attrs.has("hidden"));
  h.button.handlers.click();
  assert.equal(h.attrs.get("data-mobile-theme"),"dark");
  assert.equal(h.storage.get("chowdhurylab-mobile-theme"),"dark");
  assert.equal(h.button.attrs.get("aria-pressed"),"true");
  assert.ok(h.moon.attrs.has("hidden"));assert.ok(!h.sun.attrs.has("hidden"));
  h.button.handlers.click();
  assert.ok(!h.attrs.has("data-mobile-theme"));
});
test("saved dark theme restores on phones but never on desktop, including resize",()=>{
  const h=harness(false,"dark");
  assert.ok(h.button.hidden);assert.ok(!h.attrs.has("data-mobile-theme"));
  h.query.matches=true; h.events.change();assert.equal(h.attrs.get("data-mobile-theme"),"dark");
  h.query.matches=false;h.events.change();assert.ok(!h.attrs.has("data-mobile-theme"));assert.ok(h.button.hidden);
});
test("blocked localStorage still allows toggling",()=>{
  const h=harness(true,null,true);h.button.handlers.click();assert.equal(h.attrs.get("data-mobile-theme"),"dark");
});
test("all site pages load the mobile theme; no image inversion",()=>{
  for(const p of ["home","members","research","publications","moments","outreach","joinus","author"]){
    const page=read(p+".html");assert.match(page,/mobile-theme\.js/);assert.match(page,/mobile-theme\.css/);
  }
  assert.match(css,/@media \(max-width: 767px\), \(max-height: 500px\) and \(max-width: 950px\) and \(pointer: coarse\)/);
  assert.match(css,/#home-hero-image[^\n]+background:transparent/);
  assert.match(css,/\.research-theme-figure img[^\n]+background:#fff/);
  assert.doesNotMatch(css,/(?:body|img)\s*\{\s*filter:invert/);
});
function luminance(h){const rgb=h.match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];}
function contrast(a,b){let x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
test("the primary and accent dark text palettes meet WCAG AA contrast on dark surfaces",()=>{
  for(const bg of ["14181F","202630","272E39","303946"]){
    for(const fg of ["F1F4F8","E4E9F0","C7D0DD","89BCFF","FFB575"])assert.ok(contrast(fg,bg)>=4.5,`${fg} on ${bg}: ${contrast(fg,bg)}`);
  }
  for(const bg of ["174D9B","934000","5E4700"])assert.ok(contrast("FFFFFF",bg)>=4.5);
});
