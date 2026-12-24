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
  assert.match(html, /class="home-hero-cta-label">StructF\.studio<\/span><span class="home-hero-cta-subtitle">\(structure function tools\)/);
  assert.doesNotMatch(html, /<b>Nanovaccine Institute|AgriVax\.studio/);
  const css=read("assets/css/components-home.css");
  assert.match(css,/\.home-hero-affiliations \.home-affiliation-link \{[^}]*font-weight: 400;/);
  assert.match(css,/a\.home-hero-cta:hover,[\s\S]*?background: #000;[\s\S]*?color: #fff !important;/);
  assert.match(css,/a\.home-hero-cta:active \{[^}]*translateY\(4px\)/);
});
test("software studio landing links are updated without removing tool entries",()=>{
  const nav=read("assets/js/navbar-component.js");
  assert.match(nav,/href="https:\/\/agrivax\.studio\/structf-tools"[^>]*>StructF\.studio<\/a>/);
  assert.match(nav,/href="https:\/\/agrivax\.studio\/pixf-tools"[^>]*>PixF\.studio<\/a>/);
  for(const tool of ["OsteoClust","anionPDB","BERTose","CatLog","cyclome930","openPTM"])assert.ok(nav.includes(">"+tool+"</a>"));
});
