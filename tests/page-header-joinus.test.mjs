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
  assert.match(shared, /margin: 0 0 \.225rem/);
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
  assert.match(mounts["joinus-stats"].innerHTML, /Research opportunities in numbers/);
  assert.equal((mounts["joinus-stats"].innerHTML.match(/<article class="joinus-stat">/g)||[]).length,6);
  assert.match(mounts["joinus-stats"].innerHTML, /Experiment-backed/);
  assert.match(mounts["joinus-stats"].innerHTML, /How these numbers are calculated/);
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
});

test("research stats count unique papers, include zero-paper members, and retain unreviewed records", () => {
  const pubs = JSON.parse(read("assets/data/publications.json")).publications;
  const members = JSON.parse(read("assets/data/members.json"));
  const authors = JSON.parse(read("assets/data/authors.json")).authors;
  const config = JSON.parse(read("assets/data/joinus.json")).researchStats;
  const dir = LabPeople.build(members,authors);
  const s = JoinUsStats.compute(pubs,dir,config);
  assert.equal(s.total,JoinUsStats.uniquePapers(pubs).filter(p=>Number(p.year)===s.year).length);
  assert.equal(s.cohorts.reduce((n,r)=>n+r.n,0),members.postdocs.length+members.graduates.length+members.undergraduates.length);
  assert.equal(s.modes.experiment+s.modes.model+s.modes.unclassified,s.portfolioTotal);
  assert.equal(Object.values(s.topics).reduce((a,b)=>a+b,0),s.portfolioTotal);
  assert.equal(dir.match("R. Aryee").name,"Randy Aryee");
  const known = JoinUsStats.compute(pubs.concat({year:config.portfolioYear,title:"New unreviewed research output",articleType:"Article",fullAuthors:[]}),dir,config);
  assert.equal(known.modes.unclassified,s.modes.unclassified+1);
  const duplicate = JoinUsStats.compute(pubs.concat(pubs[0]),dir,config);
  assert.equal(duplicate.total,s.total);
  assert.ok(s.multi<=s.total);
  assert.ok(s.first<=s.total);
});
