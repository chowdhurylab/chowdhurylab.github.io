import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const LabPeople = require("../assets/js/lab-people.js");
const PublicationSearch = require("../assets/js/publication-search.js");
const read = path => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const data = Object.fromEntries(["publications","members","authors"].map(name=>["assets/data/"+name+".json",JSON.parse(read("assets/data/"+name+".json"))]));
function el() {
  return {innerHTML:"", textContent:"", value:"", checked:false, handlers:{},
    addEventListener(name,cb){this.handlers[name]=cb;}};
}
test("publications use the approved compact styles and accessible filter count", () => {
  const css = read("assets/css/components-publications.css");
  assert.match(css, /\.publication-journal\s*\{[^}]*font-size: 13px;[^}]*color: #007fff;/i);
  assert.match(css, /\.publication-person:visited\s*\{[^}]*padding: 2px 7px;[^}]*background: #ffffff;[^}]*font-weight: 400;/);
  assert.match(css, /a\.publication-person:focus-visible\s*\{[^}]*background: #404040;[^}]*color: #ffffff/);
  assert.match(read("publications.html"), /id="publication-count"[^>]*role="status"[^>]*aria-live="polite"/);
});
test("count and all existing filters work with real data and FastCREST displays full lab names", async () => {
  const mounts = Object.fromEntries(["publications-container","pub-filter-year","pub-filter-search","pub-filter-media","pub-filter-type","publication-count"].map(id=>[id,el()]));
  mounts["pub-filter-year"].value="all";
  const chips = ["all","Article","Review Article"].map(type=>({type,attrs:{},classList:{toggle(){}},getAttribute(){return type;},setAttribute(n,v){this.attrs[n]=v;}}));
  mounts["pub-filter-type"].querySelectorAll=()=>chips;
  let boot;
  const document={getElementById:id=>mounts[id],addEventListener:(_,fn)=>{boot=fn;}};
  vm.runInNewContext(read("assets/js/publications-component.js"),{document,window:{LabPeople,PublicationSearch},fetch:async url=>({json:async()=>url==="assets/data/publications.json" ? {publications:data[url].publications.concat({articleType:"Patent",title:"Hidden patent test record",year:2026})} : data[url]}),console});
  await boot();
  const count=mounts["publication-count"];
  const content=mounts["publications-container"];
  const pubs=data["assets/data/publications.json"].publications;
  const total=pubs.length;
  assert.equal(count.textContent,total+" publications");
  assert.equal((content.innerHTML.match(/class="publication-item"/g)||[]).length,total);
  const search=mounts["pub-filter-search"];
  search.value="FastCREST";search.handlers.input();
  const matching=pubs.filter(p=>[p.title,p.authors,p.journal,p.articleType].join(" ").toLowerCase().includes("fastcrest")).length;
  assert.equal(count.textContent,matching+" of "+total+" publications");
  assert.match(content.innerHTML,/FastCREST: GPU-Accelerated CREST/);
  assert.match(content.innerHTML,/author\.html\?author=supantha-dey&amp;from=publications">Supantha Dey<\/a>/);
  assert.match(content.innerHTML,/author\.html\?author=nilusha-kariyawasam&amp;from=publications">Nilusha Kariyawasam<\/a>/);
  assert.doesNotMatch(content.innerHTML,/Dey, S\. et al\./);
  search.value="Karuna lanthanide";search.handlers.input();
  assert.equal(count.textContent,"2 of "+total+" publications");
  assert.match(content.innerHTML,/Computationally derived structural insights into Rare Earth selectivity in lanmodulin and its variants/);
  assert.match(content.innerHTML,/Selective Separation of the Rare Earth Elements Dysprosium and Neodymium/);
  assert.doesNotMatch(content.innerHTML,/pH Effects in Lanmodulin/);
  search.value="lanthanides Sajeevan";search.handlers.input();
  assert.equal(count.textContent,"2 of "+total+" publications");
  search.value="Not a real publication name xyzzy";search.handlers.input();
  assert.equal(count.textContent,"0 of "+total+" publications");
  assert.match(content.innerHTML,/No publications match/);
  search.value="";search.handlers.input();
  const year=mounts["pub-filter-year"];year.value="2026";year.handlers.change();
  assert.equal(count.textContent,pubs.filter(p=>String(p.year)==="2026").length+" of "+total+" publications");
  year.value="all";year.handlers.change();
  const media=mounts["pub-filter-media"];media.checked=true;media.handlers.change();
  assert.equal(count.textContent,pubs.filter(p=>p.extraLinks?.length).length+" of "+total+" publications");
  media.checked=false;media.handlers.change();
  assert.doesNotMatch(read("publications.html"), /data-type="Patent"/);
  assert.ok(pubs.every(p=>p.articleType!=="Patent"));
  assert.doesNotMatch(content.innerHTML,/Hidden patent test record/);
  const review=chips[2];mounts["pub-filter-type"].handlers.click({target:{closest:()=>review}});
  assert.equal(count.textContent,pubs.filter(p=>p.articleType==="Review Article").length+" of "+total+" publications");
  assert.equal(review.attrs["aria-pressed"],"true");
  assert.equal(chips[0].attrs["aria-pressed"],"false");
});

test("deduplication preserves DOI metadata, author order, media links and distinct papers", () => {
  const pubs=data["assets/data/publications.json"].publications;
  assert.equal(PublicationSearch.dedupePublications(pubs).length,pubs.length);
  assert.ok(pubs.every(p=>p.searchKeywords?.length));
  const merged=PublicationSearch.dedupePublications([
    {title:"Metal chemistry and design",doi:"https://doi.org/10.1000/test",fullAuthors:["A","B"],searchKeywords:["lanthanide"]},
    {title:"Metal chemistry: and design!",link:"https://doi.org/10.1000/TEST",extraLinks:[{url:"https://example.org/media",label:"News"}],searchKeywords:["rare earth"]},
    {title:"Metal chemistry and design in a different enzyme",doi:"10.1000/test2"}
  ]);
  assert.equal(merged.length,2);
  assert.deepEqual(merged[0].fullAuthors,["A","B"]);
  assert.deepEqual(merged[0].searchKeywords,["lanthanide","rare earth"]);
  assert.equal(merged[0].extraLinks[0].url,"https://example.org/media");
});
