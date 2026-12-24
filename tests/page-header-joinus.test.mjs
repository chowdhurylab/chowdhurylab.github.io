import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const LabPeople = require("../assets/js/lab-people.js");
const JoinUsStats = require("../assets/js/joinus-stats.js");

const read = path => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
const inventory = JSON.parse(read("assets/data/studio-inventory.json"));
const totalTools = inventory.pixf.count + inventory.structf.count;

test("all five main pages use the same compact masthead", () => {
  for (const [file, title] of Object.entries({
    members: "Members", research: "Research", publications: "Publications",
    moments: "Moments", outreach: "Outreach+"
  })) {
    const html = read(file + ".html");
    assert.match(html, /<section class="lab-page-top[^"]*">\s*<header class="main lab-page-header">/);
    assert.ok(html.includes(">" + title + "</h1>"));
  }
  const shared = read("assets/css/components-page-header.css");
  assert.match(read("assets/css/main-components.css"), /components-page-header\.css/);
  assert.match(shared, /font-size: clamp\(2\.4rem,4vw,3rem\)/);
  assert.match(shared, /margin: 0 0 \.1125rem/);
  assert.match(shared, /header\.main\.lab-page-header > h1\s*\{[^}]*font-weight: 300/);
  assert.match(shared, /color: #111/);
  assert.match(shared, /color: #777/);
});

test("Join Us keeps campus background, all opportunities and valid contact links", async () => {
  const data = JSON.parse(read("assets/data/joinus.json"));
  const mounts = Object.fromEntries(["hero", "stats", "research-preview", "opportunities", "apply"].map(id => ["joinus-" + id, {innerHTML: ""}]));
  let load;
  const doc = {getElementById: id => mounts[id], addEventListener: (_, callback) => {load = callback;}};
  vm.runInNewContext(read("assets/js/joinus-component.js"), {
    document: doc, window: {LabPeople, JoinUsStats}, fetch: async path => ({json: async () => JSON.parse(read(path))}), console
  });
  await load();
  assert.match(read("joinus.html"), /<header class="main lab-page-header joinus-page-header">[\s\S]*?Join Us<\/h1>[\s\S]*?<\/header>\s*<div class="joinus-content">/);
  assert.doesNotMatch(mounts["joinus-hero"].innerHTML, /<h1/);
  assert.match(mounts["joinus-hero"].innerHTML, /We are always interested in hiring creative graduate students/);
  assert.match(mounts["joinus-stats"].innerHTML, /Research productivity/);
  assert.match(mounts["joinus-stats"].innerHTML, /Papers and preprints by year/);
  assert.match(mounts["joinus-stats"].innerHTML, /Research portfolio/);
  assert.match(mounts["joinus-stats"].innerHTML, /Papers co-authored by undergrads \/ REUs/);
  assert.doesNotMatch(mounts["joinus-stats"].innerHTML, /Co-authorship index|Median papers per member/);
  assert.match(mounts["joinus-stats"].innerHTML, /joinus-phase-plot/);
  assert.match(mounts["joinus-stats"].innerHTML, /<polygon class="joinus-phase-region"/);
  const svg=mounts["joinus-stats"].innerHTML.match(/<svg class="joinus-phase-plot"[\s\S]*?<\/svg>/)[0];
  assert.match(svg,/First-author papers, 0 to \d+; co-author papers, 0 to \d+/);
  assert.match(svg,/clip-path="url\(#joinus-phase-bounds\)"/);
  assert.match(svg,/fill="rgb\(0,127,255\)"/);
  assert.doesNotMatch(svg,/fill-opacity=/);
  assert.match(svg,/joinus-phase-frequency-light/);
  assert.match(svg,/joinus-phase-frequency-blue/);
  assert.match(svg,/dominant-baseline="central">6<\/text>/);
  assert.doesNotMatch(svg,/<title|<circle|joinus-phase-legend/);
  for(const match of svg.matchAll(/<polygon[^>]*points="([^"]+)"/g)){
    for(const pair of match[1].split(" ")){
      const [x,y]=pair.split(",").map(Number);
      assert.ok(x>=48 && x<=468 && y>=10 && y<=166,"polygon remained within actual axes");
    }
  }
  assert.match(mounts["joinus-stats"].innerHTML, /First-author papers/);
  assert.match(mounts["joinus-stats"].innerHTML, /Co-author papers/);
  assert.doesNotMatch(mounts["joinus-stats"].innerHTML, /Members per location|joinus-phase-legend/);
  assert.doesNotMatch(mounts["joinus-stats"].innerHTML, /joinus-index-numberline|First-author papers: 0 \| Co-author papers: 0/);
  assert.match(mounts["joinus-stats"].innerHTML, /Research articles/);
  assert.match(mounts["joinus-stats"].innerHTML, /joinus-action-secondary joinus-publications-button" href="\/publications"/);
  assert.match(mounts["joinus-stats"].innerHTML, /Collaborative Score/);
  assert.doesNotMatch(mounts["joinus-stats"].innerHTML, /Student conference presentations|7\+<\/strong>/);
  assert.match(mounts["joinus-stats"].innerHTML, /Conferences we attend/);
  assert.equal((mounts["joinus-stats"].innerHTML.match(/class="joinus-pill joinus-conference-pill"/g)||[]).length, data.researchStats.conferences.length);
  const shownConferences=[...mounts["joinus-stats"].innerHTML.matchAll(/class="joinus-pill joinus-conference-pill">([^<]+)<\/li>/g)].map(m=>m[1]);
  assert.deepEqual(shownConferences,[...data.researchStats.conferences].sort((a,b)=>a.localeCompare(b,"en",{sensitivity:"base"})));
  for (const name of data.researchStats.conferences) {
    assert.ok(mounts["joinus-stats"].innerHTML.includes(name));
  }
  assert.ok(mounts["joinus-stats"].innerHTML.includes('id="joinus-studio-tool-count">'+totalTools+'</strong><span>Databases &amp; tools built / maintained by undergrads'));
  assert.match(mounts["joinus-stats"].innerHTML, /href="https:\/\/agrivax\.studio\/pixf-tools"/);
  assert.match(mounts["joinus-stats"].innerHTML, /href="https:\/\/agrivax\.studio\/structf-tools"/);
  assert.doesNotMatch(mounts["joinus-stats"].innerHTML, /How these numbers are calculated|latest listed year|n =/);
  assert.match(mounts["joinus-hero"].innerHTML, /co-affiliated with Iowa State University and Ames National Laboratory/);
  assert.match(mounts["joinus-hero"].innerHTML, /agentic AI for biological dataset curation/);
  assert.match(mounts["joinus-opportunities"].innerHTML, /MS \(self-funded\)/);
  assert.match(mounts["joinus-opportunities"].innerHTML, /Bioinformatics and Computational Biology/);
  assert.doesNotMatch(mounts["joinus-opportunities"].innerHTML, /Microbiology/);
  assert.match(mounts["joinus-hero"].innerHTML, /mailto:ratul@iastate\.edu/);
  assert.match(mounts["joinus-hero"].innerHTML, /href="\/research"/);
  for (const opportunity of data.opportunities) {
    assert.ok(mounts["joinus-opportunities"].innerHTML.includes(opportunity.title));
    for (const link of Object.values(opportunity.links)) {
      assert.ok(mounts["joinus-opportunities"].innerHTML.includes(link.href));
    }
  }
  assert.equal((mounts["joinus-opportunities"].innerHTML.match(/<article class="joinus-card">/g)||[]).length, data.opportunities.length);
  assert.match(mounts["joinus-apply"].innerHTML, /mailto:ratul@iastate\.edu/);
  assert.match(read("assets/css/components-joinus.css"), /url\('\.\.\/\.\.\/images\/isucampus2\.jpg'\)/);
  assert.ok(fs.existsSync(new URL("../images/isucampus2.jpg", import.meta.url)));
});

test("Join Us uses an edge-to-edge fixed photo and a formal button press", () => {
  assert.match(read("joinus.html"), /<body class="is-preload joinus-page">/);
  const css = read("assets/css/components-joinus.css");
  assert.match(css, /body\.joinus-page::before\s*\{[^}]*position: fixed;[^}]*inset: 0;[^}]*isucampus2\.jpg/);
  assert.match(css, /\.joinus-action:active\s*\{[^}]*translateY\(4px\)[^}]*box-shadow: inset/);
  assert.doesNotMatch(css, /rotate\(/);
  assert.match(css, /body\.joinus-page #top-navbar #top-menu\s*\{[^}]*isucampus2\.jpg[^}]*background-attachment: fixed/);
  assert.match(css, /body\.joinus-page #top-navbar #top-menu > ul > li > \.top-nav-dropdown-toggle\s*\{[^}]*color: #fff !important/);
  assert.match(css, /\.joinus-lead strong\s*\{[^}]*color: var\(--join-orange\)/);
});

test("historical stats incorporate alumni roles and update with new publication data", () => {
  const pubs = JSON.parse(read("assets/data/publications.json")).publications;
  const members = JSON.parse(read("assets/data/members.json"));
  const authors = JSON.parse(read("assets/data/authors.json")).authors;
  const dir = LabPeople.build(members,authors);
  const cfg = JSON.parse(read("assets/data/joinus.json")).researchStats;
  const s = JoinUsStats.compute(pubs,dir,cfg,inventory);
  assert.equal(s.total,JoinUsStats.uniquePapers(pubs).length);
  assert.deepEqual(s.studentConferencePresentations,{count:7,complete:false});
  assert.deepEqual(s.undergraduateTools,{count:totalTools,complete:true});
  assert.equal(s.annual.reduce((n,r)=>n+r.count,0),s.total);
  assert.equal(Object.values(s.topics).reduce((n,v)=>n+v,0),s.total);
  const phase=s.collaborationPhase;
  assert.ok(phase.cells.every(c=>c.lead+c.co>0 && c.count>0));
  assert.equal(phase.xMax,Math.max(5,...phase.cells.map(c=>c.lead>5?c.lead+1:c.lead)));
  assert.equal(phase.yMax,Math.max(10,...phase.cells.map(c=>c.co>10?c.co+1:c.co)));
  assert.equal(phase.maxFrequency,Math.max(0,...phase.cells.map(c=>c.count)));
  assert.ok(phase.cells.every(c=>Object.keys(c).sort().join(",")==="co,count,lead"));
  assert.ok(s.undergraduateCoauthored<=s.total);
  const duplicate = JoinUsStats.compute(pubs.concat(pubs[0]),dir,cfg,inventory);
  assert.deepEqual(duplicate,s);
  const newYear = s.year+1;
  const updated = JoinUsStats.compute(pubs.concat({year:newYear,title:"A new distinct research article",articleType:"Article",fullAuthors:[]}),dir);
  assert.equal(updated.total,s.total+1);
  assert.deepEqual(updated.annual.at(-1),{year:newYear,count:1});
  const historical = LabPeople.build({postdocs:[{name:"New Postdoc"}],graduates:[],undergraduates:[],alumni:[{name:"Past Postdoc",category:"postdoc"},{name:"Past REU",category:"reu"}]},[]);
  const synthetic=[{year:2023,title:"Our distinct research publication",articleType:"Article",fullAuthors:["Past Postdoc","Past REU"]}];
  const out=JoinUsStats.compute(synthetic,historical);
  assert.deepEqual(out.collaborationPhase,{xMax:5,yMax:10,maxFrequency:1,cells:[{lead:0,co:1,count:1},{lead:1,co:0,count:1}]});
  assert.equal(out.undergraduateCoauthored,1);
  const next={year:2024,title:"Lanmodulin metal binding work",articleType:"Article",fullAuthors:["Past REU","Past Postdoc"],searchKeywords:["lanmodulin","rare earth"]};
  const after=JoinUsStats.compute([...synthetic,next,next],historical);
  assert.equal(after.total,2);
  assert.deepEqual(after.collaborationPhase,{xMax:5,yMax:10,maxFrequency:2,cells:[{lead:1,co:1,count:2}]});
  assert.equal(after.undergraduateCoauthored,1);
  assert.equal(after.topics["Metals & enzyme design"],1);
});

test("phase excludes PI and zero/zero members, includes alumni",()=>{
  const dir=LabPeople.build({pi:[{name:"Lab Director"}],postdocs:[{name:"No Papers"}],alumni:[{name:"Past Author"}]},[]);
  const result=JoinUsStats.compute([{year:2023,title:"A test contribution",articleType:"Article",fullAuthors:["Past Author","Lab Director"]}],dir);
  assert.deepEqual(result.collaborationPhase,{xMax:5,yMax:10,maxFrequency:1,cells:[{lead:1,co:0,count:1}]});
  assert.deepEqual(JoinUsStats.compute([],dir).collaborationPhase,{xMax:5,yMax:10,maxFrequency:0,cells:[]});
});

test("axes expand only when the default range is exceeded",()=>{
  const dir=LabPeople.build({postdocs:[{name:"Lead Author"},{name:"Other Author"}]},[]);
  const papers=Array.from({length:11},(_,i)=>({year:2024,title:"Research paper number "+i,articleType:"Article",fullAuthors:["Lead Author","Other Author"]}));
  const p=JoinUsStats.compute(papers,dir).collaborationPhase;
  assert.equal(p.xMax,12); assert.equal(p.yMax,12);
  assert.deepEqual(p.cells,[{lead:0,co:11,count:1},{lead:11,co:0,count:1}]);
});
