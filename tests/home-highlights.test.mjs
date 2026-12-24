import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("highlights loop forward every two seconds, with manual pause, hover, and reduced motion",async()=>{
  const data=JSON.parse(read("assets/data/carousel.json"));
  const count=data.cards.length, step=404;
  const cardNodes=Array.from({length:count*5},()=>({offsetWidth:390,setAttribute(){},removeAttribute(){}}));
  const track={style:{},querySelector:()=>cardNodes[0],querySelectorAll:()=>cardNodes};
  const shell={hover:false,matches(){return this.hover;},contains(){return false;}};
  const wrapper={parentElement:shell,clientWidth:780,innerHTML:"",querySelector:()=>track,addEventListener(name,fn){handlers[name]=fn}};
  const handlers={}; let timer,intervalMs,load;
  const pause={addEventListener:(_,fn)=>handlers.pause=fn,setAttribute(){}};
  const reduced={matches:false};
  const dialogEls=Object.fromEntries(["#highlight-choice-title","[data-choice-paper]","[data-choice-database]","[data-choice-paper-type]"].map(key=>[key,{}]));
  const dialog={open:false,querySelector:key=>dialogEls[key],showModal(){this.open=true;},close(){this.open=false;},addEventListener(name,fn){handlers.dialogClick=fn;}};
  const document={hidden:false,getElementById:id=>id==="highlight-database-choice"?dialog:wrapper,querySelector:()=>pause,querySelectorAll:()=>[],addEventListener:(_,fn)=>load=fn};
  const window={getComputedStyle:()=>({gap:"14px"}),requestAnimationFrame:fn=>fn(),setTimeout:fn=>{fn();return 1;},clearTimeout(){},setInterval:(fn,ms)=>{timer=fn;intervalMs=ms;return 1;},clearInterval(){},addEventListener(){},matchMedia:()=>reduced};
  vm.runInNewContext(read("assets/js/carousel.js"),{document,window,fetch:async()=>({json:async()=>data}),console});
  load(); await new Promise(resolve=>setImmediate(resolve));
  assert.equal(intervalMs,2000);
  const virtual=()=>Math.round(Math.abs(Number(track.style.transform.match(/translate3d\((-?[0-9.]+)px/)[1]))/step);
  const idx=()=>virtual()%count;
  assert.equal(idx(),0);
  for(let i=1;i<=count*4;i++){timer();assert.equal(idx(),i%count); if(i===1) assert.match(track.style.transition,/950ms cubic-bezier/);}
  handlers.pause();const before=virtual();timer();assert.equal(virtual(),before);
  handlers.pause();shell.hover=true;timer();assert.equal(virtual(),before);
  shell.hover=false;reduced.matches=true;timer();assert.equal(virtual(),before);
  window.scrollCarousel(1);assert.equal(idx(),1);assert.equal(track.style.transition,"none");
  reduced.matches=false;timer();assert.equal(idx(),2);
  assert.equal((wrapper.innerHTML.match(/<a class="card-inner carousel-card-target"/g)||[]).length,count*5);
  assert.equal((wrapper.innerHTML.match(/<a\b/g)||[]).length,count*5);
  for(const card of data.cards) {
    assert.ok(wrapper.innerHTML.includes('href="'+card.link+'"'));
    assert.equal(card.description.trim().split(/\s+/).length,8);
  }
  assert.match(wrapper.innerHTML,/<p class="carousel-card-description"><span>Predict binding affinity and<\/span><span>hotspots from protein sequences<\/span><\/p>/);
  assert.doesNotMatch(wrapper.innerHTML,/carousel-card-link|carousel-card-actions|>Read<|>Paper</);
  for(const card of data.cards) assert.ok(wrapper.innerHTML.includes('<div class="journal-header">'+card.title+'</div>'));
  assert.doesNotMatch(wrapper.innerHTML,/<div class="journal-header">[^<]*(?:StructF|PixF)\.studio/);
  for(const name of ["CatLog","Cyclome930"]){
    const index=data.cards.findIndex(card=>card.title===name),card=data.cards[index];
    let prevented=false;
    handlers.click({button:0,target:{closest:()=>({getAttribute:()=>String(index)})},preventDefault(){prevented=true;}});
    assert.ok(prevented);
    assert.ok(dialog.open);
    assert.equal(dialogEls["#highlight-choice-title"].textContent,name);
    assert.equal(dialogEls["[data-choice-paper]"].href,card.paperLink);
    assert.equal(dialogEls["[data-choice-database]"].href,card.link);
    assert.equal(dialogEls["[data-choice-paper-type]"].hidden,!card.paperType);
    if(card.paperType) assert.equal(dialogEls["[data-choice-paper-type]"].textContent,"Preprint");
    const position=virtual();timer();assert.equal(virtual(),position);
    handlers.dialogClick({target:{closest:selector=>selector.includes("[data-choice-database]")}});
    assert.equal(dialog.open,false);
  }
});
test("heading brush is noninteractive and repeats every two seconds; whole highlight card is linked",()=>{
  const html=read("home.html"),css=read("assets/css/components-home.css");
  assert.match(html,/class="home-highlight-brush" aria-hidden="true">Lab Highlights/);
  assert.match(css,/\.home-highlight-title \{[^}]*font-weight: 300;[^}]*color: #007FFF/);
  assert.match(css,/\.home-highlight-brush \{[^}]*pointer-events: none;[^}]*animation: home-highlight-sweep 2s/);
  assert.match(css,/\.journal-category \{[^}]*text-align: center/);
  assert.match(css,/\.carousel-card-description > span \{[^}]*display: block/);
  assert.match(css,/\.carousel-card-target:active \{[^}]*box-shadow: inset/);
  assert.match(css,/\.carousel-card-media img \{[^}]*padding: clamp\(12px, 5%, 22px\)/);
  assert.match(css,/\.carousel-card-description \{[^}]*color: #666;[^}]*font-weight: 300;/);
  assert.match(html,/<dialog id="highlight-database-choice"/);
});

test("LinkedIn full-card link preserves orange feedback and external links omit unsupported glyphs",()=>{
  const css=read("assets/css/components-home.css");
  const js=read("assets/js/linkedin-component.js");
  assert.match(js,/<a class="linkedin-loop-card" href=/);
  assert.doesNotMatch(js,/linkedin-post-link|View post/);
  assert.match(css,/\.linkedin-loop-card:focus-visible \{[^}]*outline: 2px solid #FF8000/);
  assert.match(css,/\.linkedin-loop-card:active \{[^}]*box-shadow: inset/);
  for(const name of ["author-component","latest-lab-panel","outreach-component"]){
    assert.doesNotMatch(read("assets/js/"+name+".js"),/\u2197/);
  }
});

test("new highlight lineup uses local published artwork and verified targets",()=>{
  const cards=JSON.parse(read("assets/data/carousel.json")).cards;
  assert.deepEqual(cards.map(c=>c.title),["CatRange","CatLog","Lanmodulin pH Effects","EscaPRRS-ORF5","Seq2Bind","Rare Earth Recovery","Cyclome930"]);
  assert.equal(cards.find(c=>c.title==="CatLog").paperLink,"https://doi.org/10.1093/pnasnexus/pgag309");
  const cyclome=cards.find(c=>c.title==="Cyclome930");
  assert.equal(cyclome.link,"https://cyclome930.structf.studio/");
  assert.equal(cyclome.paperLink,"https://doi.org/10.21203/rs.3.rs-10013030/v1");
  assert.equal(cyclome.paperType,"Preprint");
  const targets=["https://doi.org/10.1093/pnasnexus/pgag309","https://catlog.structf.studio/","https://doi.org/10.1021/jacs.6c13194","https://doi.org/10.1093/bioinformatics/btag529"];
  cards.slice(0,4).forEach((card,i)=>{
    assert.equal(card.link,targets[i]);
    assert.ok(card.imageCredit);
    assert.ok(fs.existsSync(new URL("../"+card.image,import.meta.url)));
  });
});
