import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import fs from "node:fs";
const require=createRequire(import.meta.url);
const {sortBySeniority}=require("../assets/js/members-component.js");
test("seniority sorts by ascending joining year, preserving ties and putting unknowns last",()=>{
 const rows=[{name:"C",joinedYear:2026},{name:"A",joinedYear:2023},{name:"unknown"},{name:"B",joinedYear:2023}];
 assert.deepEqual(sortBySeniority(rows).map(x=>x.name),["A","B","C","unknown"]);
 assert.equal(rows[0].name,"C");
 const data=JSON.parse(fs.readFileSync(new URL("../assets/data/members.json",import.meta.url),"utf8"));
 for(const key of ["postdocs","graduates","undergraduates","remoteInterns"]) assert.deepEqual(data[key],sortBySeniority(data[key]));
});
