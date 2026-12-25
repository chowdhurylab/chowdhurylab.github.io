import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
const component=require("../assets/js/moments-component.js");
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("both award photos appear once in We are and the fellowship story is linked",()=>{
  const data=JSON.parse(read("assets/data/moments.json"));
  const gallery=component.photos(data,"We are");
  const awards=gallery.filter(p=>/hannah-cmi-winter-award|ratul-black-veatch-fellowship/.test(p.src));
  assert.equal(awards.length,2);
  for(const p of awards)assert.ok(fs.statSync(new URL("../"+p.src,import.meta.url)).size>0);
  assert.ok(awards[0].caption.includes("Best 3-Minute Oral Presentation"));
  assert.equal(awards[1].date,"Fall 2024");
  assert.match(awards[1].url,/news\.engineering\.iastate\.edu/);
  assert.equal(component.photos(data,"Having fun").filter(p=>awards.includes(p)).length,0);
  for(const width of [360,760,1200]) {
    const html=component.buildGallery(gallery,width);
    for(const p of awards) assert.ok(html.includes(p.src));
    assert.ok(html.includes(awards[1].url));
  }
});
