import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import fs from "node:fs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const w=createRequire(import.meta.url)("../assets/js/home-wordmark.js");
function mockRaster(){
 const draws=[];
 const pixels=new Uint8ClampedArray(w.domain.width*w.domain.height*4);
 return {draws,context:{
   clearRect(){pixels.fill(0);},
   fillText(label,x,y){draws.push({label,x,y,font:this.font,color:this.fillStyle});for(let i=0;i<label.length;i++){pixels[i*4+3]=label.charCodeAt(i);}},
   getImageData(){return {data:pixels};}
 }};
}
test("digital reconstruction keeps exact source alpha and uses black ink",()=>{
 const data=JSON.parse(read("assets/data/home-wordmark.json"));
 const pixels=w.decode(data);
 assert.equal(pixels.length,488*126*4);
 assert.equal(createHash("sha256").update(pixels).digest("hex"),data.sourcePixelSHA256);
 const black=w.blackPixels(pixels);
 for(let i=0;i<pixels.length;i+=4){
   assert.equal(black[i],0);assert.equal(black[i+1],0);assert.equal(black[i+2],0);
   assert.equal(black[i+3],pixels[i+3]);
 }
 const raster=mockRaster(),frames=w.domainFrames(raster.context);
 assert.equal(frames.length,3);
 assert.notDeepEqual(frames[1],frames[2]);
 assert.deepEqual(raster.draws.map(d=>d.label),w.labels);
 assert.equal(new Set(raster.draws.map(d=>d.font)).size,1);
 assert.ok(raster.draws.every(d=>d.color==="#000"&&d.x===0&&d.y===16));
 assert.deepEqual(w.labels,["chowdhurylab.github.io","agrivax.structf.studio","agrivax.pixf.studio"]);
});
test("cycle swaps addresses every two seconds and morphs in pixel blocks",()=>{
 assert.equal(w.frameAt(0).index,0);
 assert.equal(w.frameAt(2000).index,1);
 assert.equal(w.frameAt(4000).index,2);
 assert.equal(w.frameAt(6000).index,0);
 assert.equal(w.frameAt(1000).progress,0);
 assert.ok(w.frameAt(1800).progress>0 && w.frameAt(1800).progress<1);
 const frames=w.domainFrames(mockRaster().context);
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
 assert.match(css,/\.home-wordmark-fallback \{ filter: brightness\(0\); \}/);
 assert.match(read("home.html"),/assets\/js\/home-wordmark\.js/);
 assert.match(read("assets/js/home-wordmark.js"),/prefers-reduced-motion/);
});
