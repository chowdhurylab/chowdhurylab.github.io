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
  const document={hidden:false,getElementById:()=>wrapper,querySelector:()=>pause,querySelectorAll:()=>[],addEventListener:(name,fn)=>{if(name==="DOMContentLoaded")load=fn;else handlers["document:"+name]=fn;}};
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
  assert.equal((wrapper.innerHTML.match(/<a\b/g)||[]).length,(count+2*data.cards.filter(c=>c.paperLink).length)*5);
  for(const card of data.cards) {
    assert.ok(wrapper.innerHTML.includes('href="'+card.link+'"'));
    assert.equal(card.description.trim().split(/\s+/).length,8);
  }
  assert.match(wrapper.innerHTML,/<p class="carousel-card-description"><span>Predict binding affinity and<\/span><span>hotspots from protein sequences<\/span><\/p>/);
  assert.doesNotMatch(wrapper.innerHTML,/carousel-card-link|carousel-card-actions|>Read<|data-choice-close/);
  for(const card of data.cards) assert.ok(wrapper.innerHTML.includes('<div class="journal-header">'+card.title+'</div>'));
  assert.doesNotMatch(wrapper.innerHTML,/<div class="journal-header">[^<]*(?:StructF|PixF)\.studio/);
  for(const card of data.cards) assert.ok(wrapper.innerHTML.includes('<strong>'+card.journal.replace(/&/g,"&amp;")+' '+card.year+'</strong>'));
  const makeChoice=(name)=>{
    const index=data.cards.findIndex(card=>card.title===name),card=data.cards[index];
    let prevented=false,focus=false;
    const choice={hidden:true,querySelector:()=>({focus(){focus=true;}})};
    const trigger={expanded:"false",parentElement:{querySelector:()=>choice},getAttribute:()=>String(index),setAttribute(_,value){this.expanded=value;},focus(){focus=true;}};
    const click=()=>handlers.click({button:0,target:{closest:selector=>selector==="[data-database-choice]"?trigger:null},preventDefault(){prevented=true;}});
    click();
    assert.ok(prevented);assert.equal(choice.hidden,false);assert.equal(trigger.expanded,"true");assert.ok(focus);
    assert.ok(wrapper.innerHTML.includes('data-choice-paper href="'+card.paperLink+'"'));
    assert.ok(wrapper.innerHTML.includes('data-choice-database href="'+card.link+'"'));
    const position=virtual();timer();assert.equal(virtual(),position);
    return {choice,trigger,click};
  };
  const cat=makeChoice("CatRange / CatLog");
  const cyclome=makeChoice("Cyclome930");
  assert.equal(cat.choice.hidden,true);
  handlers["document:keydown"]({key:"Escape",preventDefault(){}});
  assert.equal(cyclome.choice.hidden,true);
  assert.equal(cyclome.trigger.expanded,"false");
  cyclome.click();
  handlers.click({target:{closest:selector=>selector.includes("[data-choice-database]")?{}:null}});
  assert.equal(cyclome.choice.hidden,true);
  cyclome.click();window.scrollCarousel(1);assert.equal(cyclome.choice.hidden,true);
  assert.match(wrapper.innerHTML,/<span class="highlight-choice-note">Preprint<\/span>/);
  makeChoice("EscaPRRS-ORF5");makeChoice("Seq2Bind");
  assert.match(wrapper.innerHTML,/data-choice-database href="https:\/\/esca\.structf\.studio\/"[^>]*>Tool<\/a>/);
  handlers["document:keydown"]({key:"Escape",preventDefault(){}});
  let canceled=false,position=virtual();
  handlers.wheel({deltaX:0,deltaY:80,preventDefault(){canceled=true;}});
  assert.equal(canceled,false);assert.equal(virtual(),position);
  handlers.wheel({deltaX:60,deltaY:4,preventDefault(){canceled=true;}});
  assert.equal(canceled,true);assert.equal(idx(),(position+1)%count);
  position=virtual();
  handlers.touchstart({touches:[{clientX:100,clientY:100}]});
  handlers.touchend({changedTouches:[{clientX:96,clientY:10}]});
  assert.equal(virtual(),position);
  handlers.touchstart({touches:[{clientX:100,clientY:100}]});
  handlers.touchend({changedTouches:[{clientX:20,clientY:96}]});
  assert.equal(idx(),(position+1)%count);
});
test("yellow highlighter sweeps for 0.75 seconds and holds for three seconds; whole highlight card is linked",()=>{
  const html=read("home.html"),css=read("assets/css/components-home.css");
  assert.match(html,/<span class="home-highlight-text">Lab Highlights<\/span>/);
  assert.match(css,/\.home-highlight-title \{[^}]*font-weight: 300;[^}]*color: #000/);
  assert.match(css,/\.home-highlight-text::before \{[^}]*z-index: -1;[^}]*right: -\.28em;[^}]*bottom: \.045em;[^}]*height: \.75em;[^}]*background: #FFFF00;[^}]*pointer-events: none;[^}]*animation: home-highlight-marker 3\.75s linear infinite/);
  assert.match(css,/@keyframes home-highlight-marker \{\s*0% \{ transform: scaleX\(0\); \}\s*20%, 100% \{ transform: scaleX\(1\); \}/);
  assert.doesNotMatch(css,/home-highlight-brush|home-highlight-underline/);
  const nav=read("assets/css/nav-top-navbar.css");
  assert.match(nav,/\.top-nav-dropdown-toggle \{[^}]*font-size: 1\.2em/);
  assert.match(nav,/font: 500 15\.6px\/1\.4 system-ui/);
  assert.match(nav,/font-size: 2\.4rem/);
  assert.match(css,/\.journal-category \{[^}]*text-align: center/);
  assert.match(css,/\.carousel-card-description > span \{[^}]*display: block/);
  assert.match(css,/\.carousel-card-target:active \{[^}]*box-shadow: inset/);
  assert.match(css,/\.carousel-card-media img \{[^}]*padding: clamp\(12px, 5%, 22px\)/);
  assert.match(css,/\.carousel-card-description \{[^}]*color: #666;[^}]*font-weight: 300;/);
  assert.doesNotMatch(html,/<dialog id="highlight-database-choice"|data-carousel-direction/);
  assert.match(css,/\.highlight-database-choice \{[^}]*position: absolute;/);
  assert.match(css,/\.carousel-card-journal strong \{ color: #000; font-weight: 700; \}/);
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
  assert.deepEqual(cards.map(c=>c.title),["CatRange / CatLog","Lanmodulin pH Effects","EscaPRRS-ORF5","Seq2Bind","Rare Earth Recovery","Cyclome930"]);
  assert.equal(cards.find(c=>c.title==="CatRange / CatLog").paperLink,"https://doi.org/10.1093/pnasnexus/pgag309");
  assert.equal(cards.find(c=>c.title==="EscaPRRS-ORF5").paperLink,"https://doi.org/10.1093/bioinformatics/btag529");
  assert.equal(cards.find(c=>c.title==="Seq2Bind").link,"https://agrivax.studio/seq2bind/scan");
  const cyclome=cards.find(c=>c.title==="Cyclome930");
  assert.equal(cyclome.link,"https://cyclome930.structf.studio/");
  assert.equal(cyclome.paperLink,"https://doi.org/10.21203/rs.3.rs-10013030/v1");
  assert.equal(cyclome.paperType,"Preprint");
  const targets=["https://catlog.structf.studio/","https://doi.org/10.1021/jacs.6c13194","https://esca.structf.studio/"];
  cards.slice(0,3).forEach((card,i)=>{
    assert.equal(card.link,targets[i]);
    assert.ok(card.imageCredit);
    assert.ok(fs.existsSync(new URL("../"+card.image,import.meta.url)));
  });
});

test("Research presents six cards grouped into StructF and PixF without a carousel",async()=>{
  const data=JSON.parse(read("assets/data/research.json"));
  const publicationLinks=new Set(JSON.parse(read("assets/data/publications.json")).publications.map(p=>p.link));
  assert.deepEqual(data.groups.map(g=>g.themes.length),[5,1]);
  assert.deepEqual(data.groups.map(g=>g.name),["StructF.studio","PixF.studio"]);
  for(const group of data.groups) for(const theme of group.themes){
    assert.ok(theme.papers.length);
    assert.ok(theme.papers.every(p=>publicationLinks.has(p.link)));
    if(theme.image) assert.ok(read(theme.image).length>0);
    for(const project of theme.projects||[]) if(project.image) assert.ok(read(project.image).length>0);
    if(theme.feature) {
      assert.equal(theme.feature.chart.catlog.length,26);
      assert.equal(theme.feature.chart.brenda.length,26);
      assert.equal(theme.feature.chart.catlog[25],11933);
      assert.equal(theme.feature.chart.brenda[25],500);
    }
    if(theme.focus) assert.ok(theme.focus.papers.every(p=>publicationLinks.has(p.link)));
  }
  const introMount={innerHTML:""},areaMount={innerHTML:""};
  let load;
  const document={getElementById:id=>({"research-intro":introMount,"research-areas":areaMount}[id]),addEventListener:(_,fn)=>load=fn};
  vm.runInNewContext(read("assets/js/research-component.js"),{document,fetch:async()=>({json:async()=>data}),console});
  await load();
  assert.equal((areaMount.innerHTML.match(/<article class="research-theme/g)||[]).length,6);
  assert.match(areaMount.innerHTML,/research-suite-orange/);
  assert.match(areaMount.innerHTML,/research-suite-blue/);
  assert.match(areaMount.innerHTML,/research-quantum-focus/);
  assert.match(areaMount.innerHTML,/Methyl-coenzyme M reductase \(MCR\)/);
  assert.match(areaMount.innerHTML,/Methyl-coenzyme M reductase \(MCR\)<\/h4><span class="research-status">Unpublished<\/span>[\s\S]*?<img src="assets\/images\/research\/mcr-f430-nickel\.png"/);
  assert.match(areaMount.innerHTML,/OsteoClust<\/span><span class="research-app-detail">Unpublished/);
  assert.doesNotMatch(areaMount.innerHTML,/catlog-figure16\.jpg|cyclometal/i);
  assert.equal((areaMount.innerHTML.match(/class="research-bar-pair/g)||[]).length,8);
  assert.match(areaMount.innerHTML,/2000–2004: CatLog 46,795; BRENDA 39,831 kinetic values/);
  assert.match(areaMount.innerHTML,/2025–2029: CatLog 11,933; BRENDA 500 kinetic values \(through 2025; partial period\)/);
  assert.match(areaMount.innerHTML,/2035–2039: No data yet/);
  const chart=data.groups[0].themes[0].feature.chart;
  chart.catlog.push(...Array(10).fill(1000));
  chart.brenda.push(...Array(10).fill(500));
  await load();
  assert.equal((areaMount.innerHTML.match(/class="research-bar-pair/g)||[]).length,8);
  assert.equal((areaMount.innerHTML.match(/class="research-bar research-bar-/g)||[]).length,16);
  assert.match(areaMount.innerHTML,/2025–2029: CatLog 15,933; BRENDA 2,500 kinetic values/);
  assert.match(areaMount.innerHTML,/2035–2039: CatLog 1,000; BRENDA 500 kinetic values \(through 2035; partial period\)/);
  assert.match(areaMount.innerHTML,/Structural immunoinformatics for One Health/);
  assert.match(areaMount.innerHTML,/EscaPRRS-ORF5/);
  assert.match(areaMount.innerHTML,/research-app-detail">EscaPRRSV<\/span>/);
  assert.match(areaMount.innerHTML,/https:\/\/anionpdb\.structf\.studio\//);
  assert.match(areaMount.innerHTML,/https:\/\/github\.com\/chowdhurylab-studio\/fastCREST/);
  assert.equal((areaMount.innerHTML.match(/research-app-name">FastCREST<\/span>/g)||[]).length,1);
  assert.match(areaMount.innerHTML,/https:\/\/agrivax\.studio\/vaxchecker/);
  assert.match(areaMount.innerHTML,/research-app-name">AstraMEV<\/span>/);
  assert.match(areaMount.innerHTML,/research-app-name">CyTox<\/span>/);
  assert.match(areaMount.innerHTML,/https:\/\/doi\.org\/10\.3390\/v18121403/);
  assert.match(areaMount.innerHTML,/<h3>Mechanistic metabolic modeling<\/h3>/);
  assert.doesNotMatch(areaMount.innerHTML,/research-app-name">PixF tools/);
  assert.match(read("assets/css/components-research.css"),/\.research-intro-paragraph \{[^}]*font-weight: 210;/);

  assert.match(areaMount.innerHTML,/research-app-icon/);
  assert.match(areaMount.innerHTML,/EscaPRRS, Bioinformatics \(2026\)/);
  assert.equal((areaMount.innerHTML.match(/class="research-theme-figure research-figure-matched"/g)||[]).length,2);
  assert.match(areaMount.innerHTML,/class="research-theme-figure research-figure-wide"><img src="assets\/images\/research\/pixf-fluorescence\.png"/);
  assert.match(areaMount.innerHTML,/PixF enables non-standard segmentation and pixel-to-fluorescence signal quantification/);
  for(const card of areaMount.innerHTML.split('<article class="research-theme').slice(1)) {
    const apps=card.indexOf('class="research-tool-list"');
    if(apps>=0) assert.ok(apps>card.indexOf('Selected papers') && apps>card.indexOf('</ul>'));
  }
  const researchCSS=read("assets/css/components-research.css");
  assert.match(researchCSS,/\.research-app-icon \{[^}]*background: transparent; color: var\(--research-accent\)/);
  assert.match(researchCSS,/\.research-paper-link \{[^}]*color: #000;[^}]*text-decoration-color: var\(--research-accent\)/);
  assert.match(researchCSS,/\.research-paper-link:hover[^}]*color: var\(--research-accent\)/);
  assert.match(areaMount.innerHTML,/CTRL-V/);
  assert.match(areaMount.innerHTML,/research-bar-brenda/);
  assert.match(areaMount.innerHTML,/research-bar-catlog/);
  assert.ok(areaMount.innerHTML.includes("https://data.openkinetics.org/downloads"));
  assert.match(areaMount.innerHTML,/>OpenKinetics Data<\/a>/);
  assert.doesNotMatch(areaMount.innerHTML,/OpenKinetics downloads/);
  const catCard=areaMount.innerHTML.split('<article class="research-theme')[1];
  assert.ok(catCard.indexOf("research-feature-recognition")>catCard.indexOf("research-theme-papers"));
  assert.match(researchCSS,/\.research-feature-recognition \{[^}]*background: #fafafa/);
  assert.match(researchCSS,/\.research-theme-figure \{[^}]*grid-column: 1\/-1/);
  assert.match(researchCSS,/\.research-suite-link \{[^}]*color: #000; border: 1px solid #000;[^}]*border-radius: 7px/);
  assert.match(researchCSS,/\.research-suite-link:hover,[^}]*background: #000; border-color: #000/);
  assert.equal((areaMount.innerHTML.match(/mcr-f430-nickel\.png/g)||[]).length,1);
  assert.ok(areaMount.innerHTML.includes("https://agrivax.studio/structf-tools"));
  assert.match(introMount.innerHTML,/protein–X interactions/);
  assert.doesNotMatch(areaMount.innerHTML,/class="[^"]*carousel-|id="(?:research-scroll|research-dots)"/);
  assert.match(read("assets/css/components-research.css"),/@container \(max-width: 430px\)/);
});

test("mobile highlights use native fractional scrolling, leave vertical gestures alone, and recycle seamlessly",async()=>{
  const data=JSON.parse(read("assets/data/carousel.json"));
  const count=data.cards.length,step=334,handlers={};
  const nodes=Array.from({length:count*5},()=>({offsetWidth:320,attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];}}));
  const track={style:{},querySelector:()=>nodes[0],querySelectorAll:()=>nodes};
  const shell={matches:()=>false,contains:()=>false};
  const wrapper={parentElement:shell,clientWidth:320,scrollLeft:0,innerHTML:"",querySelector:()=>track,scrollTo(opts){this.scrollLeft=opts.left;},addEventListener(name,fn,opts){handlers[name]=fn;handlers[name+":opts"]=opts;}};
  const document={hidden:false,getElementById:()=>wrapper,querySelector:()=>null,addEventListener:(n,fn)=>handlers["doc:"+n]=fn};
  let timer;
  const window={getComputedStyle:()=>({gap:"14px"}),requestAnimationFrame:fn=>fn(),setTimeout:fn=>{fn();return 1;},clearTimeout(){},setInterval:fn=>{timer=fn;return 1;},clearInterval(){},addEventListener(){},matchMedia:q=>({matches:q.includes("pointer: coarse")})};
  vm.runInNewContext(read("assets/js/carousel.js"),{document,window,fetch:async()=>({json:async()=>data}),console});
  handlers["doc:DOMContentLoaded"]();await new Promise(r=>setImmediate(r));
  const middle=count*2*step;
  assert.equal(wrapper.scrollLeft,middle);assert.equal(track.style.transform,"none");
  assert.equal(handlers["touchstart:opts"].passive,true);assert.equal(handlers["scroll:opts"].passive,true);
  timer();assert.equal(wrapper.scrollLeft,middle+step);
  handlers.touchstart({touches:[{clientX:220,clientY:100}]});
  wrapper.scrollLeft+=81.5;handlers.scroll();
  const partial=wrapper.scrollLeft;
  handlers.touchend({changedTouches:[{clientX:100,clientY:101}]});
  assert.equal(wrapper.scrollLeft,partial); // no forced single-card jump
  assert.equal(track.style.transform,"none");
  timer();assert.equal(wrapper.scrollLeft,partial); // no automatic movement during momentum
  let canceled=false;
  handlers.wheel({deltaX:50,deltaY:2,preventDefault(){canceled=true;}});
  handlers.wheel({deltaX:0,deltaY:80,preventDefault(){canceled=true;}});
  assert.equal(canceled,false);
  wrapper.scrollLeft=27.5;handlers.scroll();
  assert.equal(wrapper.scrollLeft,middle+27.5);
  assert.ok(!("inert" in nodes[count*2].attrs));
  const css=read("assets/css/components-home.css");
  assert.match(css,/@media \(max-width: 767px\), \(pointer: coarse\) \{\s*header\.major\.home-highlight-header > \.home-highlight-title \{ color: #000; \}/);
  assert.match(css,/\.carousel-wrapper \{[^}]*overflow-x: auto;[^}]*touch-action: auto;/);
});


test("home affiliations are black underlined regular links and sidebar label is 20 percent larger",()=>{
  const css=read("assets/css/components-home.css"), sidebar=read("assets/css/nav-latest-lab.css");
  assert.match(css,/\.home-hero-affiliations .home-affiliation-link \{[^}]*color: #000 !important;[^}]*font-weight: 400;[^}]*text-decoration: underline;/);
  assert.match(css,/\.home-hero-affiliations .home-affiliation-link:hover,[^}]*color: #000 !important;[^}]*transform: scale\(1\.04\)/);
  assert.match(sidebar,/\.latest-lab-toggle \{[^}]*font: 400 calc\(var\(--latest-font-size\) \* 1\.2\)\/1\.1[^}]*min-width: 2\.8rem;[^}]*min-height: 12rem/);
  assert.match(sidebar,/min-width: 2\.5rem;\s*min-height: 10rem;\s*font-size: calc\(var\(--latest-font-size\) \* 1\.2\)/);
  assert.match(sidebar,/--latest-font-size: \.76rem/);
});


test("affiliation comma punctuation and neighboring words animate independently",async()=>{
  const data=JSON.parse(read("assets/data/home.json"));
  const hero={innerHTML:""},image={innerHTML:""};let load;
  const document={getElementById:id=>({"home-hero-content":hero,"home-hero-image":image}[id]),addEventListener:(_,fn)=>load=fn};
  vm.runInNewContext(read("assets/js/home-component.js"),{document,fetch:async()=>({json:async()=>data}),console});
  await load();
  const content=hero.innerHTML.match(/<p class="home-hero-affiliations">([\s\S]*?)<\/p>/)[1];
  assert.equal(content.replace(/<[^>]+>/g,""),"We are located within the Nanovaccine Institute and affiliated to the Chemical &amp; Biological Engineering department at Iowa State, and Ames National Laboratory, Critical Mineral Innovation Hub.");
  assert.match(content,/<span class="home-affiliation-word">the<\/span> <a class="home-affiliation-link"/);
  assert.equal((content.match(/class="home-affiliation-link"/g)||[]).length,5);
  const css=read("assets/css/components-home.css");
  assert.match(css,/\.home-affiliation-word:has\(\+ \.home-affiliation-link:is\(:hover,:focus-visible\)\) \{[^}]*scaleX\(\.90\)/);
  assert.match(css,/\.home-affiliation-link:is\(:hover,:focus-visible\) \+ \.home-affiliation-word \{[^}]*scaleX\(\.90\)/);
});
