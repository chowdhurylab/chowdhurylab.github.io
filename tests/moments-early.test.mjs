import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const component=require("../assets/js/moments-component.js");
const data=JSON.parse(fs.readFileSync(new URL("../assets/data/moments.json",import.meta.url),"utf8"));
test("early lab memories have correct dates, assets, and captions",()=>{
 const rows=[
 ["lab-inside-fall-2024.jpg","Fall 2024","Randy's leg","Having fun"],
 ["brooklyn-farewell-summer-2023.jpg","Summer 2023","Bibek and Karuna co-mentored her","Having fun"],
 ["first-group-fall-2022.jpg","Fall 2022","Hakeem (Wang lab)","We are"]
 ];
 for(const [name,date,caption,group] of rows){
 const matches=data.gallery.filter(p=>p.src.endsWith(name));
 assert.equal(matches.length,1);
 const [p]=matches;
 assert.equal(p.date,date);
 assert.ok(p.caption.includes(caption));
 assert.equal(p.group,group);
 assert.ok(fs.statSync(new URL("../"+p.src,import.meta.url)).size>0);
 for(const width of [360,760,1200]) assert.ok(component.buildGallery(component.photos(data,group),width).includes(p.src));
 }
 assert.ok(data.gallery.at(-1).src.endsWith("first-group-fall-2022.jpg"));
});
