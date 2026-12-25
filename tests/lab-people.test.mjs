import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";

const LabPeople = createRequire(import.meta.url)("../assets/js/lab-people.js");

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
}

test("printed spellings resolve to the same lab member", () => {
  const same = [
    ["Arunraj B", "B. Arunraj"],
    ["Vaishnavey SR", "SR Vaishnavey"],
    ["Mohammad Reza Zargar", "Mohammad R. Zargar"],
    ["Nilusha Kariyawasam, PhD", "Nilusha L. Kariyawasam"],
    ["Curwen Pei Hong Tan", "Curwen Tan"],
    ["Brisa Lopez Calderon", "Brisa Calderon-Lopez"],
    ["Laura Mariana Correa", "Laura Mariana Santos-Correa"],
  ];
  same.forEach(([a, b]) => assert.ok(LabPeople.sameName(a, b), `${a} / ${b}`));

  const different = [
    ["Sakib Ferdous", "Mohammed Sakib Noor"],
    ["Ratul Chowdhury", "R. Chakraborty"],
    ["Hannah Gates", "Hannah Smith"],
  ];
  different.forEach(([a, b]) => assert.ok(!LabPeople.sameName(a, b), `${a} / ${b}`));
});

test("members.json decides who is active: current members yes, alumni no", () => {
  const directory = LabPeople.build(
    {
      pi: [{ name: "Ratul Chowdhury, PhD" }],
      postdocs: [{ name: "Nilusha Kariyawasam, PhD" }],
      alumni: [{ name: "Karuna Anna Sajeevan, PhD" }],
    },
    [],
  );
  const pub = {
    fullAuthors: ["Supantha Dey", "Karuna A. Sajeevan", "Nilusha L. Kariyawasam", "Outside Collaborator", "Ratul Chowdhury"],
    labMemberAuthors: [],
  };
  const people = directory.labAuthors(pub);
  assert.deepEqual(people.map((person) => person.id), ["karuna-anna-sajeevan", "nilusha-kariyawasam", "ratul-chowdhury"]);
  assert.deepEqual(people.map((person) => person.isActive), [false, true, true]);
  assert.equal(people[2].isPI, true);
  assert.equal(directory.statsUrl(people[1], "publications"), "/author?author=nilusha-kariyawasam&from=publications");
  assert.equal(directory.find("c-chen"), null);
});

test("every hand-curated lab author on the site resolves to a member", async () => {
  const [members, { authors }, { publications }] = await Promise.all([
    readJson("../assets/data/members.json"),
    readJson("../assets/data/authors.json"),
    readJson("../assets/data/publications.json"),
  ]);
  const directory = LabPeople.build(members, authors);

  for (const pub of publications) {
    for (const name of pub.labMemberAuthors || []) {
      assert.ok(directory.match(name), `"${name}" on "${pub.title}" is not in members.json`);
    }
  }

  // Stats links keep their IDs and use clean author URLs.
  for (const entry of authors.filter((author) => author.memberName)) {
    assert.ok(directory.find(entry.id), `${entry.id} no longer resolves`);
  }
});

test("canonical bylines are complete, stable, ordered and do not misidentify external coauthors", async () => {
  const [members, { authors }, { publications }] = await Promise.all([
    readJson("../assets/data/members.json"), readJson("../assets/data/authors.json"), readJson("../assets/data/publications.json"),
  ]);
  const d = LabPeople.build(members, authors);
  for (const name of ["M.R. Zargar", "M. R. Zargar", "Mohammad R. Zargar"]) assert.equal(d.match(name).name, "Mohammad Reza Zargar");
  for (const name of ["N. S. Mohammed", "Noor S. Mohammed", "Mohammed S Noor"]) assert.equal(d.match(name).name, "Mohammed Sakib Noor");
  assert.equal(d.match("Saji Uthaman"), null);
  assert.equal(d.match("Rahil Salehi").id, "ella-salehi");
  assert.equal(d.match("SR Vaishnavey").name, "Vaishnavey Srinivasan Raghunath");
  const ambiguous = LabPeople.build({graduates:[{name:"Alex M. Lee"},{name:"Alex J. Lee"}]}, []);
  assert.equal(ambiguous.match("Alex Lee"), null);
  assert.equal(ambiguous.match("Alex M. Lee").name, "Alex M. Lee");
  for (const pub of publications) {
    assert.deepEqual(pub, d.normalizePublication(pub));
    assert.deepEqual(pub.labMemberAuthors, d.labAuthors(pub).map(p => p.name));
    assert.equal(pub.fullAuthors.length, (pub.sourceFullAuthors || pub.fullAuthors).length);
    (pub.sourceFullAuthors || pub.fullAuthors).forEach((name,i) => assert.equal(pub.fullAuthors[i], d.canonicalName(name)));
  }
  const methane = publications.find(p=>p.title.includes("Ni(I)-inhibitors"));
  assert.equal(methane.fullAuthors[0],"Randy Aryee");
  assert.equal(methane.fullAuthors[1],"Mohammad Reza Zargar");
  assert.equal(methane.fullAuthors[4],"Mohammed Sakib Noor");
  const colitis=publications.find(p=>p.title.includes("Ulcerative Colitis"));
  assert.equal(colitis.fullAuthors[0],"Saji Uthaman");
  assert.ok(d.labAuthors(colitis).some(p=>p.name==="Karuna Anna Sajeevan"));
  assert.equal(publications.filter(p=>d.labAuthors(p).includes(d.find("mohammad-reza-zargar"))).length,5);
});
