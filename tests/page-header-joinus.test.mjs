import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const LabPeople = require("../assets/js/lab-people.js");
const JoinUsStats = require("../assets/js/joinus-stats.js");

const read = path => fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");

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
  assert.match(mounts["joinus-stats"].innerHTML, /joinus-index-numberline/);
  assert.match(mounts["joinus-stats"].innerHTML, /on a scale of 0 to 10/);
  assert.match(mounts["joinus-stats"].innerHTML, /Research articles/);
  assert.match(mounts["joinus-stats"].innerHTML, /joinus-action-secondary joinus-publications-button" href="publications\.html"/);
  assert.match(mounts["joinus-stats"].innerHTML, /Collaborative index/);
  assert.doesNotMatch(mounts["joinus-stats"].innerHTML, /How these numbers are calculated|latest listed year|n =/);
  assert.match(mounts["joinus-hero"].innerHTML, /co-affiliated with Iowa State University and Ames National Laboratory/);
  assert.match(mounts["joinus-hero"].innerHTML, /agentic AI for biological dataset curation/);
  assert.match(mounts["joinus-opportunities"].innerHTML, /MS \(self-funded\)/);
  assert.match(mounts["joinus-opportunities"].innerHTML, /Bioinformatics and Computational Biology/);
  assert.doesNotMatch(mounts["joinus-opportunities"].innerHTML, /Microbiology/);
  assert.match(mounts["joinus-hero"].innerHTML, /mailto:ratul@iastate\.edu/);
  assert.match(mounts["joinus-hero"].innerHTML, /href="research\.html"/);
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
  const s = JoinUsStats.compute(pubs,dir,cfg);
  assert.equal(s.total,JoinUsStats.uniquePapers(pubs).length);
  assert.equal(s.annual.reduce((n,r)=>n+r.count,0),s.total);
  assert.equal(Object.values(s.topics).reduce((n,v)=>n+v,0),s.total);
  assert.ok(s.collaborationIndex.min>=0 && s.collaborationIndex.max>=s.collaborationIndex.min && s.collaborationIndex.max<=10);
  assert.ok(s.undergraduateCoauthored<=s.total);
  const duplicate = JoinUsStats.compute(pubs.concat(pubs[0]),dir,cfg);
  assert.deepEqual(duplicate,s);
  const newYear = s.year+1;
  const updated = JoinUsStats.compute(pubs.concat({year:newYear,title:"A new distinct research article",articleType:"Article",fullAuthors:[]}),dir);
  assert.equal(updated.total,s.total+1);
  assert.deepEqual(updated.annual.at(-1),{year:newYear,count:1});
  const historical = LabPeople.build({postdocs:[{name:"New Postdoc"}],graduates:[],undergraduates:[],alumni:[{name:"Past Postdoc",category:"postdoc"},{name:"Past REU",category:"reu"}]},[]);
  const synthetic=[{year:2023,title:"Our distinct research publication",articleType:"Article",fullAuthors:["Past Postdoc","Past REU"]}];
  const out=JoinUsStats.compute(synthetic,historical);
  assert.equal(out.collaborationIndex.min,0);
  assert.equal(out.collaborationIndex.max,10);
  assert.equal(out.collaborationIndex.withoutPapers,1);
  assert.equal(out.undergraduateCoauthored,1);
  const next={year:2024,title:"Lanmodulin metal binding work",articleType:"Article",fullAuthors:["Past REU","Past Postdoc"],searchKeywords:["lanmodulin","rare earth"]};
  const after=JoinUsStats.compute([...synthetic,next,next],historical);
  assert.equal(after.total,2);
  assert.equal(after.collaborationIndex.min,5);
  assert.equal(after.collaborationIndex.max,5);
  assert.equal(after.undergraduateCoauthored,1);
  assert.equal(after.topics["Metals & enzyme design"],1);
});
