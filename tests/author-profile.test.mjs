import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {build}=require("../assets/js/lab-people.js");
const author=require("../assets/js/author-component.js");
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const directory=build(JSON.parse(read("assets/data/members.json")),JSON.parse(read("assets/data/authors.json")).authors);
const publications=JSON.parse(read("assets/data/publications.json")).publications;
for(const pub of publications)pub._labPeople=directory.labAuthors(pub);
test("all active Research Stats profiles show compact details, existing contacts, linked coauthors and no redundant author notes",()=>{
 for(const person of directory.people.filter(p=>p.isActive)){
   const mount={},profile=author.profileFor(person),papers=author.computeAuthorPapers(person,publications,directory);
   author.renderAuthorPage(profile,papers,author.summarizeExpertise(papers),mount,person,directory);
   const html=mount.innerHTML;
   assert.match(html,/class="author-back-link" href="\/members"[^>]*>.*?Back to Members Page/);
   assert.doesNotMatch(html,/Papers are matched to lab members|Lab members:/);
   if(profile.research) assert.match(html,/<p class="author-bio"><strong>Research focus:<\/strong>/);
   if(profile.loves) assert.match(html,/<\/p><p class="author-loves">Loves: /);
   if(person.id==="ella-salehi") assert.doesNotMatch(html,/Loves: cooking|class="author-loves"/i);
   for(const key of ["scholar","linkedin","twitter"]) if(/^https?:\/\//i.test(profile.links[key]||"")) assert.ok(html.includes(profile.links[key].replace(/&/g,"&amp;")));
   if(profile.email && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(profile.email)) assert.ok(html.includes('class="author-link-chip author-email-chip" href="mailto:'+profile.email+'"'));
   for(const pub of [...papers.firstAuthor,...papers.coAuthor]){
     const entry=author.renderPaperList([pub],person,directory);
     for(const name of pub.fullAuthors||[]){
       const other=directory.match(name);
       if(other===person) assert.ok(entry.includes('class="author-paper-subject"'));
       else if(other?.isActive) assert.ok(entry.includes(directory.statsUrl(other,"members").replace(/&/g,"&amp;")));
       else if(other) assert.match(entry,/<span class="author-paper-author author-paper-colleague">/);
     }
   }
 }
 const css=read("assets/css/components-author.css");
 assert.match(css,/\.author-back-link:visited \{[^}]*color: #000 !important;[^}]*font-weight: 200/);
 assert.match(css,/\.author-link-chip.author-email-chip \{[^}]*--author-pill-ink: #000;[^}]*--author-pill-hover: #000/);
 assert.match(css,/\.author-paper-person-link:focus-visible \{ transform: scale\(1.04\)/);
 assert.match(css,/transform: scaleX\(\.95\)/);
});
