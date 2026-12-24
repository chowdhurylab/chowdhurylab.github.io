import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("home affiliation links and StructF CTA retain real destinations and two-line text",async()=>{
  const data=JSON.parse(read("assets/data/home.json"));
  const mounts={"home-hero-content":{innerHTML:""},"home-hero-image":{innerHTML:""}};
  let load;
  vm.runInNewContext(read("assets/js/home-component.js"),{
    document:{getElementById:id=>mounts[id],addEventListener:(_,cb)=>load=cb},
    fetch:async()=>({json:async()=>data}),console
  });
  await load();
  const html=mounts["home-hero-content"].innerHTML;
  assert.equal((html.match(/class="home-affiliation-link"/g)||[]).length,5);
  for(const item of data.hero.affiliations) assert.ok(html.includes(item.href));
  assert.match(html, /href="https:\/\/agrivax\.studio\/structf-tools" class="home-hero-cta"/);
  assert.match(html, /class="home-hero-cta-label">StructF\.studio<\/span><span class="home-hero-cta-subtitle">structure function tools<\/span>/);
  assert.doesNotMatch(html, /<b>Nanovaccine Institute|AgriVax\.studio/);
  assert.match(html,/aria-roledescription="carousel"/);
  assert.doesNotMatch(html,/data-funding-action="(?:previous|next)"/);
  assert.equal((html.match(/class="home-external-logo-link"/g)||[]).length,5);
  assert.match(html,/images\/iowa-economic-development\.png/);
  const css=read("assets/css/components-home.css");
  assert.match(css,/\.home-hero-external-logos \{[^}]*flex-wrap: nowrap;[^}]*overflow-x: auto;/);
  assert.match(css,/\.home-external-logo-link:not\(:last-child\) \{ border-right: 1px solid #d0d0d0; \}/);
  assert.match(css,/\.home-hero-affiliations \.home-affiliation-link \{[^}]*font-weight: 700;/);
  assert.match(css,/--affiliation-orange: #FF8000;/);
  assert.match(css,/a\.home-hero-cta:hover,[\s\S]*?background: #000;[\s\S]*?color: #fff !important;/);
  assert.match(css,/a\.home-hero-cta:active \{[^}]*translateY\(4px\)/);
});
test("software studio landing links are updated without removing tool entries",()=>{
  const nav=read("assets/js/navbar-component.js");
  assert.match(nav,/href="https:\/\/agrivax\.studio\/structf-tools"[^>]*>StructF\.studio<\/a>/);
  assert.match(nav,/href="https:\/\/agrivax\.studio\/pixf-tools"[^>]*>PixF\.studio<\/a>/);
  for(const tool of ["OsteoClust","anionPDB","BERTose","CatLog","cyclome930","openPTM"])assert.ok(nav.includes(">"+tool+"</a>"));
});

test("Join Us portfolio percentage labels match the dark-orange bars",()=>{
  const css=read("assets/css/components-joinus.css");
  assert.match(css,/\.joinus-portfolio-row > strong \{[^}]*color: var\(--join-orange\);/);
  assert.match(css,/--join-orange: #b64d00;/);
});

test("funding carousel advances, wraps, pauses and respects reduced motion",async()=>{
  const data=JSON.parse(read("assets/data/home.json"));
  const handlers={},buttons=["pause"].map(action=>({getAttribute:()=>action,addEventListener:(_,cb)=>handlers[action]=cb,setAttribute(){}}));
  let timer;
  const viewport={scrollWidth:900,clientWidth:300,scrollLeft:0,scrollTo(opts){this.scrollLeft=opts.left;}};
  const shell={querySelectorAll:()=>buttons,matches:()=>false,contains:()=>false};
  const mount={innerHTML:"",querySelector:s=>s===".home-hero-external-logos"?viewport:shell};
  const doc={getElementById:id=>id==="home-hero-content"?mount:id==="home-hero-image"?{innerHTML:""}:null,addEventListener:(_,cb)=>load=cb};
  let load, reduced={matches:false};
  vm.runInNewContext(read("assets/js/home-component.js"),{document:doc,window:{matchMedia:()=>reduced,setInterval:cb=>timer=cb},fetch:async()=>({json:async()=>data}),console});
  await load();
  timer();assert.equal(viewport.scrollLeft,225);
  viewport.scrollLeft=0; // native horizontal scroll
  handlers.pause();timer();assert.equal(viewport.scrollLeft,0);
  handlers.pause();timer();assert.equal(viewport.scrollLeft,225);
  reduced.matches=true;timer();assert.equal(viewport.scrollLeft,225);
  reduced.matches=false;timer();assert.equal(viewport.scrollLeft,450);
  viewport.scrollLeft=600;timer();assert.equal(viewport.scrollLeft,0);
});
