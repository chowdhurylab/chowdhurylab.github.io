import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const members = JSON.parse(await read('../assets/data/members.json'));
const component = await read('../assets/js/members-component.js');
const css = await read('../assets/css/components-members.css');
const LabPeople = createRequire(import.meta.url)('../assets/js/lab-people.js');

test('roles and crop data are consistent', () => {
  for (const group of ['pi','postdocs','graduates','undergraduates']) {
    for (const member of members[group]) {
      const p = member.portrait;
      assert.ok(p.zoom >= 1 && p.zoom <= 5, member.name);
      assert.ok(Math.abs(p.shiftX) <= (p.zoom - 1)*50 + 1e-8, member.name);
      assert.ok(Math.abs(p.shiftY) <= (p.zoom - 1)*50 + 1e-8, member.name);
    }
  }
  assert.equal(members.pi[0].image, 'images/ratul-green-dp.jpeg');
  assert.match(css, /postdocs \{ --portrait-wash: 0, 127, 255/);
  assert.match(css, /graduates \{ --portrait-wash: 255, 131, 0/);
  assert.match(css, /undergraduates \{ --portrait-wash: 0, 0, 0/);
});

test('members renderer groups all alumni by descending joining term', async () => {
  const containers = Object.fromEntries(['pi-container','postdocs-container','graduates-container','undergraduates-container','remoteinterns-container','alumni-container'].map(id => [id,{innerHTML:''}]));
  let start;
  vm.runInNewContext(component, {
    window: { LabPeople }, console,
    document: { getElementById: id => containers[id], addEventListener: (name,fn) => { start=fn; } },
    fetch: async path => ({json: async () => path.endsWith('members.json') ? members : { authors: [] }})
  });
  await start();
  assert.match(containers['pi-container'].innerHTML, /ratul-green-dp.jpeg/);
  assert.match(containers['postdocs-container'].innerHTML, /members-portrait--postdocs/);
  assert.match(containers['graduates-container'].innerHTML, /members-portrait--graduates/);
  assert.match(containers['undergraduates-container'].innerHTML, /members-portrait--undergraduates/);
  assert.doesNotMatch(containers['graduates-container'].innerHTML, /Avishek Bhattacharya/);
  const alumni = containers['alumni-container'].innerHTML;
  assert.match(alumni, /Avishek Bhattacharya/);
  assert.match(alumni, /PhD student, Computer Science, Iowa State/);
  const terms = [...alumni.matchAll(/members-alumni-title">([^<]+)</g)].map(m=>m[1]);
  assert.deepEqual(terms, ['Fall 2025','Summer 2025','2025 (term unspecified)','Fall 2024','Summer 2024','Spring 2024','Fall 2023','Summer 2023','Spring 2023','Fall 2022','Summer 2022']);
  assert.equal((alumni.match(/members-alumni-entry/g)||[]).length,members.alumni.length);
  const directory = LabPeople.build(members, []);
  assert.equal(directory.match('Avishek Bhattacharya').isActive,false);
});
