import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import fs from "node:fs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const w=createRequire(import.meta.url)("../assets/js/home-wordmark.js");
test("digital reconstruction matches supplied RGBA8 pixels exactly",()=>{
 const data=JSON.parse(read("assets/data/home-wordmark.json"));
 const pixels=w.decode(data);
 assert.equal(pixels.length,488*126*4);
 assert.equal(createHash("sha256").update(pixels).digest("hex"),data.sourcePixelSHA256);
 const frames=w.domainFrames(pixels);
 assert.equal(frames.length,3);
 assert.notDeepEqual(frames[1],frames[2]);
 assert.ok(frames[1].some((v,i)=>i%4===3&&v===255));
 const d=w.domain;
 for(let y=0;y<d.height;y++){
   const offset=((d.y+y)*488+d.x)*4;
   assert.deepEqual(frames[0].slice(y*d.width*4,(y+1)*d.width*4),pixels.slice(offset,offset+d.width*4));
 }
 assert.deepEqual(w.labels,["chowdhurylab.github.io","agrivax.structf.studio","agrivax.pixf.studio"]);
});
test("cycle swaps addresses every two seconds and morphs in pixel blocks",()=>{
 assert.equal(w.frameAt(0).index,0);
 assert.equal(w.frameAt(2000).index,1);
 assert.equal(w.frameAt(4000).index,2);
 assert.equal(w.frameAt(6000).index,0);
 assert.equal(w.frameAt(1000).progress,0);
 assert.ok(w.frameAt(1800).progress>0 && w.frameAt(1800).progress<1);
 const frames=w.domainFrames(w.decode(JSON.parse(read("assets/data/home-wordmark.json"))));
 const out=new Uint8ClampedArray(frames[0].length);
 assert.deepEqual(w.morph(frames[0],frames[1],0,out),frames[0]);
 assert.notDeepEqual(w.morph(frames[0],frames[1],.5,out),frames[0]);
 assert.notDeepEqual(out,frames[1]);
 assert.deepEqual(w.morph(frames[0],frames[1],1,out),frames[1]);
});
test("home logo is noninteractive and has a static image fallback",()=>{
 const js=read("assets/js/home-component.js"),css=read("assets/css/components-home.css");
 assert.match(js,/<canvas class="home-hero-wordmark home-wordmark-canvas" width="488" height="126" role="img"/);
 assert.match(js,/home-wordmark-fallback/);
 assert.match(css,/\.home-wordmark-canvas \{ pointer-events: none; \}/);
 assert.match(read("home.html"),/assets\/js\/home-wordmark\.js/);
 assert.match(read("assets/js/home-wordmark.js"),/prefers-reduced-motion/);
});
