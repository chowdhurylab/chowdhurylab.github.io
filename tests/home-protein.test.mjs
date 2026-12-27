import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),protein=require("../assets/js/home-protein.js");
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");

// Deterministic synthetic palette GIF (not a website asset), with four frames
// exercising dictionary growth and disposal 1, 2 and 3.
const fixture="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";
const hashes=["4ec5898f60f0e9b2a1c61e78736918830231145e9a894eaa5b41d7a53d2cd02a","41bcd653b23f0b0c4d14ade6497899a56f15e080822c454b94f54a6e71a08c6b","e85c6306b06f1e8142cabd8b253b9073d751745d08b0f7a56517959d3d6d4647","65af194de68e3cf167b50829f5ccf33249a9cf2907bb5c6a901b9f47d6857676"];
test("original GIF frames decode pixel for pixel, preserve timing, and loop",()=>{
  const gif=protein.parseGif(Buffer.from(fixture,"base64"));
  assert.equal(gif.width,47);assert.equal(gif.height,39);
  assert.equal(gif.duration,330);
  assert.deepEqual(gif.frames.map(f=>f.delay),[40,70,100,120]);
  let pixels;
  const c=protein.createCompositor(gif,{createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(img){pixels=img.data;}});
  for(let loop=0;loop<2;loop++)gif.frames.forEach((_,i)=>{c.draw(i);assert.equal(createHash("sha256").update(pixels).digest("hex"),hashes[i]);});
});
test("two extended morphs are separated by 3 seconds of clear structure per half turn",()=>{
  for(const source of [6000,12000,16000,24000]){
    const duration=protein.rotationDuration(source);
    assert.ok(duration>=source);
    assert.ok(duration>=12000);
    const half=duration/2, morph=half-3000;
    for(const offset of [0,half]){
      const phase=ms=>protein.phaseAt((offset+ms)/duration,source);
      assert.deepEqual(phase(0),{pixels:0,binary:0});
      assert.deepEqual(phase(1499),{pixels:0,binary:0});
      assert.ok(phase(1500+morph*.11).pixels>0&&phase(1500+morph*.11).pixels<1);
      assert.ok(phase(1500+morph*.29).binary>0&&phase(1500+morph*.29).binary<1);
      assert.deepEqual(phase(half/2),{pixels:1,binary:1});
      assert.ok(Math.abs(phase(1500+morph*.29).binary-phase(1500+morph*.71).binary)<1e-8);
      assert.ok(Math.abs(phase(1500+morph*.11).pixels-phase(1500+morph*.89).pixels)<1e-8);
      assert.deepEqual(phase(half-1499),{pixels:0,binary:0});
      assert.deepEqual(phase(half),{pixels:0,binary:0});
    }
    assert.deepEqual(protein.phaseAt(.25,source),{pixels:1,binary:1});
    assert.deepEqual(protein.phaseAt(.50,source),{pixels:0,binary:0});
    assert.deepEqual(protein.phaseAt(.75,source),{pixels:1,binary:1});
    assert.deepEqual(protein.phaseAt(1,source),{pixels:0,binary:0});
  }
  assert.equal(protein.rotationDuration(6000),12000);
  assert.equal(protein.rotationDuration(16000),16000);
  assert.equal(protein.rank(8,9,2),protein.rank(8,9,2));
});
test("original image remains intact and canvas shares image framing without controls",()=>{
  assert.equal(JSON.parse(read("assets/data/home.json")).hero.image.src,"images/protein2.gif");
  assert.match(read("home.html"),/home-protein\.js(?:\?[^"]+)?"[^]*home-component\.js(?:\?[^"]+)?"/);
  const markup=read("assets/js/home-component.js");
  assert.match(markup,/home-protein-original/);
  assert.match(markup,/<canvas class="home-protein-canvas" role="img"[^>]*hidden>/);
  assert.match(markup,/HomeProtein\.init\(imageMount\)/);
  const css=read("assets/css/components-home.css");
  assert.match(css,/#home-hero-image \.home-protein-canvas \{[^}]*object-fit: cover;[^}]*object-position: center;[^}]*pointer-events: none/);
  assert.match(read("assets/js/home-protein.js"),/prefers-reduced-motion: reduce/);
});

test("phone morph uses the loaded image independently of GIF decoding and rotation",async()=>{
  assert.deepEqual(protein.renderSize(1558,1198,false),{width:1558,height:1198});
  const compact=protein.renderSize(1558,1198,true);
  assert.equal(compact.width,960);
  assert.ok(Math.abs(compact.width/compact.height-1558/1198)<.002);
  const timers=[],painted=[],attrs={src:"images/protein2.gif"},events={};
  let now=0,covered=false;
  const fallback={naturalWidth:47,naturalHeight:39,complete:true,getAttribute:k=>attrs[k],setAttribute(k,v){attrs[k]=v;},classList:{add(){covered=true;},remove(){covered=false;}}};
  function makeCanvas(display=false){
    const canvas={width:47,height:39,clientWidth:320,clientHeight:245,hidden:true,style:{}};
    const ctx={clearRect(){},drawImage(){if(display)painted.push("frame");},fillRect(x,y,w,h){if(display)painted.push(w<h*2 && h<12?"glyph":"pixel");},getImageData(_,__,w,h){const data=new Uint8ClampedArray(w*h*4);for(let i=0;i<data.length;i+=4){data[i]=170;data[i+1]=80;data[i+2]=200;data[i+3]=255;}return {data};}};
    canvas.getContext=()=>ctx;return canvas;
  }
  const canvas=makeCanvas(true);
  const root={fetch:()=>{throw Error("mobile must not fetch/decode the GIF again");},document:{hidden:false,createElement:()=>makeCanvas(),addEventListener(n,fn){events[n]=fn;}},matchMedia:q=>({matches:q.includes("pointer: coarse"),addEventListener(){}}),performance:{now:()=>now},setTimeout(fn,delay){timers.push({fn,delay});return timers.length;},clearTimeout(){}};
  vm.runInNewContext(read("assets/js/home-protein.js"),{window:root,console});
  await root.HomeProtein.init({querySelector:s=>s===".home-protein-original"?fallback:canvas});
  assert.equal(canvas.hidden,true);assert.equal(attrs.src,"images/protein2.gif");
  assert.ok(timers.length);
  function tick(ms){now=ms;timers.shift().fn();}
  tick(3350);assert.equal(canvas.hidden,false);assert.ok(covered);assert.ok(painted.includes("frame"));
  tick(4500);assert.equal(canvas.hidden,false);assert.ok(painted.includes("glyph"));
  tick(6000);assert.equal(canvas.hidden,true);assert.ok(!covered);assert.equal(attrs.src,"images/protein2.gif");
  tick(9350);assert.equal(canvas.hidden,false);
  tick(10500);assert.ok(painted.includes("glyph"));
  tick(12000);assert.equal(canvas.hidden,true);
  root.document.hidden=true;events.visibilitychange();assert.equal(canvas.hidden,true);
});


test("protein palette and silhouette apply on desktop without outlining digital glyphs",()=>{
 const css=read("assets/css/components-home.css"), html=read("home.html");
 assert.match(html,/#home-hero-image \.home-protein-original,\s*#home-hero-image \.home-protein-canvas \{\s*filter:url\(#home-protein-silhouette-outline\)/);
 assert.match(html,/#home-hero-image \.home-protein-canvas\.home-protein-digital \{\s*filter:url\(#home-protein-palette-only\)/);
 const digital=html.split('id="home-protein-palette-only"')[1].split('</filter>')[0];
 assert.doesNotMatch(digital,/feMorphology|in="outline"/);
 assert.match(digital,/recoloredYellow/);
 assert.match(digital,/recoloredMagenta/);
 assert.match(digital,/recoloredGreen/);
 assert.match(digital,/recoloredCyan/);
 const script=read("assets/js/home-protein.js");
 assert.match(script,/classList\.toggle\('home-protein-digital',phase\.pixels>0\)/);
 assert.match(script,/if\(compact\)return initCompactMorph[\s\S]*?classList\.add\('home-protein-desktop'\)/);
 assert.match(html,/<feMorphology in="silhouette" operator="dilate" radius="1.2"/);
 assert.match(html,/<feComposite in="expanded" in2="silhouette" operator="out"/);
 assert.match(html,/<feMergeNode in="recoloredProtein"\/>/);
 assert.match(html,/<feComposite in="electricYellow" in2="yellowMask" operator="in"/);
 assert.match(html,/<feComposite in="magenta" in2="magentaMask" operator="in"/);
 assert.match(html,/<feMergeNode in="recoloredYellow"\/>/);
 assert.match(html,/<feMergeNode in="recoloredMagenta"\/>/);
 assert.match(html,/<feComposite in="neonGreen" in2="greenMask" operator="in"/);
 assert.match(html,/<feMergeNode in="recoloredGreen"\/>/);
 assert.match(html,/<feComposite in="neonCyan" in2="cyanMask" operator="in"/);
 assert.match(html,/<feMergeNode in="recoloredCyan"\/>/);
 assert.doesNotMatch(css,/#home-hero-image::after/);
 assert.doesNotMatch(css,/#home-hero-image .home-protein-canvas \{ filter:grayscale/);
 assert.doesNotMatch(css,/home-protein-mobile-playing/);
 assert.doesNotMatch(read("assets/js/home-protein.js"),/initMobileMorph/);
});

test("both protein filters key white to true transparency while retaining colored pixels",()=>{
 const html=read("home.html"), script=read("assets/js/home-protein.js");
 for(const id of ["home-protein-silhouette-outline","home-protein-palette-only"]){
  const filter=html.split('id="'+id+'"')[1].split("</filter>")[0];
  assert.match(filter,/result="whiteKeyAlpha"/);
  assert.match(filter,/<feComposite in="SourceGraphic" in2="whiteKeyAlpha" operator="in" result="transparentProtein"/);
  assert.match(filter,/<feComposite in="fourColorPalette" in2="transparentProtein" operator="in" result="recoloredProtein"/);
  assert.doesNotMatch(filter,/<feMergeNode in="transparentProtein"\/>/);
  assert.doesNotMatch(filter,/<feMergeNode in="SourceGraphic"\/>/);
  const matrix=filter.match(/values="([^"]+)" result="whiteKeyAlpha"/)[1].trim().split(/\s+/).map(Number);
  const a=(r,g,b)=>Math.max(0,Math.min(1,matrix[15]*r/255+matrix[16]*g/255+matrix[17]*b/255+matrix[18]+matrix[19]));
  assert.equal(a(255,255,255),0);
  for(const c of [[45,247,205],[201,149,51],[185,245,59],[201,35,165],[48,92,222],[255,255,0]])assert.equal(a(...c),1);
 }
 assert.match(html,/#home-hero-image \{ background:transparent !important; \}/);
 assert.match(script,/if\(phase\.pixels===1\)ctx\.clearRect/);
 assert.match(script,/canvas\.style\.backgroundColor='transparent'/);
 assert.doesNotMatch(script,/ctx\.fillStyle='#fff'/);
});


test("both filters assign each of the eight palette swatches to the selected four hues",()=>{
 const html=read("home.html");
 const samples=[["yellow",[232,230,0]],["yellow",[173,216,60]],["green",[112,200,120]],["cyan",[66,157,168]],["cyan",[49,91,196]],["magenta",[192,0,173]],["magenta",[191,72,130]],["magenta",[168,121,88]]];
 for(const id of ["home-protein-silhouette-outline","home-protein-palette-only"]){
  const filter=html.split('id="'+id+'"')[1].split("</filter>")[0];
  const mask=(name,rgb)=>{const m=filter.match(new RegExp('values="([^"]+)" result="'+name+'Raw"'))[1].trim().split(/\s+/).map(Number);return rgb.reduce((s,v,i)=>s+m[15+i]*v/255,m[19])>=.5;};
  for(const [expected,rgb] of samples){
   const yellow=mask("yellowStart",rgb)&&mask("yellowEnd",rgb);
   const blue=!yellow&&mask("blueStart",rgb)&&mask("blueEnd",rgb);
   const cyan=blue&&mask("cyanStart",rgb);
   assert.equal(yellow?"yellow":cyan?"cyan":blue?"green":"magenta",expected,rgb.join(","));
  }
  assert.match(filter,/result="fourColorPalette"/);
 }
});


test("both filters use the exact neon display colors",()=>{
 const html=read("home.html");
 for(const id of ["home-protein-silhouette-outline","home-protein-palette-only"]){
  const filter=html.split('id="'+id+'"')[1].split("</filter>")[0];
  for(const [name,expected] of [["neonGreen",[57,255,22]],["electricYellow",[251,255,0]],["neonCyan",[0,238,255]],["magenta",[255,0,206]]]){
   const m=filter.match(new RegExp('values="([^"]+)" result="'+name+'"'))[1].trim().split(/\s+/).map(Number);
   assert.deepEqual([0,5,10].map(i=>Math.round(m[i]*255)),expected);
  }
 }
});
