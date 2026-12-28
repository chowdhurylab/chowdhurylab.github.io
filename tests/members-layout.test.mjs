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
  assert.equal(members.pi[0].image, 'images/ratul-yellow-dp.jpeg');
  assert.doesNotMatch(css, /--portrait-background|grayscale\(|saturate\(|mask-image:/);
});

test('members renderer groups all alumni by descending joining term', async () => {
  const containers = Object.fromEntries(['pi-container','postdocs-container','graduates-container','undergraduates-container','remoteinterns-container','alumni-container'].map(id => [id,{innerHTML:''}]));
  let start;
  vm.runInNewContext(component, {
    window: { LabPeople }, console,
    document: { getElementById: id => containers[id], addEventListener: (name,fn) => { start=fn; } },
    fetch: async path => ({json: async () => path.includes('members.json') ? members : { authors: [] }})
  });
  await start();
  assert.match(containers['pi-container'].innerHTML, /ratul-yellow-dp.jpeg/);
  assert.match(containers['postdocs-container'].innerHTML, /members-portrait--postdocs/);
  assert.match(containers['graduates-container'].innerHTML, /members-portrait--graduates/);
  assert.match(containers['undergraduates-container'].innerHTML, /members-portrait--undergraduates/);
  assert.doesNotMatch(containers['graduates-container'].innerHTML, /Avishek Bhattacharya/);
  const alumni = containers['alumni-container'].innerHTML;
  assert.match(alumni, /Avishek Bhattacharya/);
  assert.match(alumni, /PhD student, Computer Science, Iowa State/);
  const terms = [...alumni.matchAll(/members-alumni-title">([^<]+)</g)].map(m=>m[1]);
  assert.deepEqual(terms, ['Fall 2025','Summer 2025','Fall 2024','Summer 2024','Spring 2024','Fall 2023','Summer 2023','Spring 2023','Fall 2022','Summer 2022']);
  assert.equal((alumni.match(/members-alumni-entry/g)||[]).length,members.alumni.length);
  const directory = LabPeople.build(members, []);
  assert.equal(directory.match('Avishek Bhattacharya').isActive,false);
});

test('all student and postdoc portraits render one unaltered original image', async () => {
  for (const group of ['postdocs','graduates','undergraduates']) {
    for (const member of members[group]) {
      const mask = member.portrait.foregroundMask;
      assert.equal(mask.source, member.image);
      assert.match(mask.asset, /^images\/member-masks\/[a-z0-9-]+\.(png|svg)$/);
      assert.match(mask.path, /^M[MLQCSZ0-9. ,\\-]+Z$/);
    }
  }
  assert.equal(members.pi[0].portrait.foregroundMask, undefined);
  assert.doesNotMatch(css, /radial-gradient\(ellipse 43%/);
  const containers = Object.fromEntries(['pi-container','postdocs-container','graduates-container','undergraduates-container','remoteinterns-container','alumni-container'].map(id => [id,{innerHTML:''}]));
  let start;
  vm.runInNewContext(component, {
    window: { LabPeople }, console,
    document: { getElementById: id => containers[id], addEventListener: (name,fn) => { start=fn; } },
    fetch: async path => ({json: async () => path.includes('members.json') ? members : { authors: [] }})
  });
  await start();
  for (const group of ['postdocs','graduates','undergraduates']) {
    const html = containers[group+'-container'].innerHTML;
    assert.doesNotMatch(html,/members-portrait--isolated|members-portrait-backdrop|--portrait-mask/);
    assert.equal((html.match(/class="members-avatar"/g)||[]).length,members[group].length);
    for (const member of members[group]) assert.ok(html.includes('src="'+member.image+'"'));
    for (const member of members[group]) assert.ok(html.includes('alt="'+member.name+'"'));
  }
  assert.doesNotMatch(containers['pi-container'].innerHTML,/members-portrait--isolated|members-portrait-backdrop/);
});

test('current cards use joining years, circular mail actions, and compact pills; alumni use known degrees', async () => {
  const containers = Object.fromEntries(['pi-container','postdocs-container','graduates-container','undergraduates-container','remoteinterns-container','alumni-container'].map(id => [id,{innerHTML:''}]));
  let start;
  vm.runInNewContext(component, {
    window: { LabPeople }, console,
    document: { getElementById: id => containers[id], addEventListener: (name,fn) => { start=fn; } },
    fetch: async path => ({json: async () => path.includes('members.json') ? members : { authors: [] }})
  });
  await start();
  for (const group of ['postdocs','graduates','undergraduates']) {
    const html = containers[group+'-container'].innerHTML;
    assert.equal((html.match(/class="member-joined">Joined 20\d\d/g)||[]).length,members[group].length);
    assert.equal((html.match(/members-email-circle/g)||[]).length,members[group].filter(m=>m.email).length);
    assert.doesNotMatch(html,/class="member-email"/);
    assert.equal((html.match(/members-pill members-stats-link/g)||[]).length,members[group].length);
    assert.doesNotMatch(html,/Graduate Research Assistant|Postdoctoral Fellow|Research<\/span> \/\//);
    for (const member of members[group]) {
      if (member.email) {
        assert.ok(html.includes('href="mailto:'+member.email+'"'));
        assert.ok(!html.includes(member.email.replace('@',' /at ')));
      }
    }
  }
  assert.match(containers['pi-container'].innerHTML,/href="mailto:ratul@iastate.edu"/);
  assert.match(containers['pi-container'].innerHTML,/Joined 2022/);
  assert.match(containers['alumni-container'].innerHTML,/Graduate \(MS\)/);
  assert.match(containers['alumni-container'].innerHTML,/Graduate \(PhD\)/);
  assert.match(containers['alumni-container'].innerHTML,/Freshman Honor&#39;s Research Program/);
});

test('member cards put joined, stats, email, education, research, hobbies and socials in order', async () => {
  const containers = Object.fromEntries(['pi-container','postdocs-container','graduates-container','undergraduates-container','remoteinterns-container','alumni-container'].map(id => [id,{innerHTML:''}]));
  let start;
  vm.runInNewContext(component,{window:{LabPeople},console,document:{getElementById:id=>containers[id],addEventListener:(name,fn)=>{start=fn;}},fetch:async path=>({json:async()=>path.includes('members.json')?members:{authors:[]}})});
  await start();
  for (const group of ['postdocs','graduates','undergraduates']) {
    const cards=containers[group+'-container'].innerHTML.split('<article class="members-card">').slice(1);
    assert.equal(cards.length, members[group].length);
    for (let i=0; i<cards.length; i++) {
      const card=cards[i], member=members[group][i];
      const classes=['members-name','member-joined','member-department','member-stats','member-education','member-research','member-loves','members-card-pills'];
      const indices=classes.map(c=>card.indexOf('class="'+c+'"')).filter(n=>n>=0);
      assert.deepEqual(indices,indices.slice().sort((a,b)=>a-b));
      assert.ok(card.includes('Research/'));
      assert.equal(card.includes('class="member-loves"'),Boolean(member.loves));
      assert.ok(card.includes('author='+LabPeople.slugify(member.name)));
      if (member.displayName) assert.ok(card.includes(member.displayName));
    }
  }
  assert.match(containers['graduates-container'].innerHTML,/Rahil Salehi \(Ella\)/);
  assert.match(containers['graduates-container'].innerHTML,/Vaskur Kanti Roy \(VK\)/);
  assert.match(containers['graduates-container'].innerHTML,/Fort Hays State University/);
  assert.equal(members.undergraduates.find(m=>m.name==='Laura Mariana Correa').research,'Enzyme kinetics');
});

test('Scholar icons render only for direct profile links; LinkedIn remains available',async()=>{
  const containers = Object.fromEntries(['pi-container','postdocs-container','graduates-container','undergraduates-container','remoteinterns-container','alumni-container'].map(id => [id,{innerHTML:''}]));
  let start;
  vm.runInNewContext(component,{window:{LabPeople},console,document:{getElementById:id=>containers[id],addEventListener:(name,fn)=>{start=fn;}},fetch:async path=>({json:async()=>path.includes('members.json')?members:{authors:[]}})});
  await start();
  for(const group of ['pi','postdocs','graduates','undergraduates']){
    const html=containers[group+'-container'].innerHTML;
    assert.equal((html.match(/fa-linkedin-in/g)||[]).length,members[group].length);
    assert.equal((html.match(/fa-graduation-cap/g)||[]).length,members[group].filter(m=>m.links?.scholar).length);
    assert.doesNotMatch(html,/members-social-pill/);
  }
  assert.match(containers['postdocs-container'].innerHTML,/Prior postdoc · Aalto University/);
  assert.doesNotMatch(containers['postdocs-container'].innerHTML,/Search Google Scholar/);
  assert.doesNotMatch(containers['graduates-container'].innerHTML,/Search Google Scholar/);
  assert.match(containers['graduates-container'].innerHTML,/class="member-stats"><a class="members-pill members-stats-link"[\s\S]*?<a class="members-pill members-social-circle"/);
  assert.match(containers['postdocs-container'].innerHTML,/Nilusha Kariyawasam<\/h2>/);
  assert.doesNotMatch(containers['postdocs-container'].innerHTML,/Nilusha Kariyawasam, PhD/);
  const directory=LabPeople.build(members,[]);
  assert.equal(directory.find('vashkur-kanti-roy'),directory.find('vaskur-kanti-roy'));
  assert.equal(directory.match('Vashkur Kanti Roy').name,'Vaskur Kanti Roy');
  assert.match(containers['graduates-container'].innerHTML,/brandon-shurdhi-174329228/);
  assert.match(css,/\.member-research \{[\s\S]*?font-size: \.84rem;/);
  assert.match(css,/\.member-loves \{[\s\S]*?font-size: \.84rem;/);
});

test('updated graduate research and concise title-case hobbies use current data',()=>{
  const expected = {"Randy Aryee":"Enzyme engineering (Dry + Wet lab)","Mohammed Sakib Noor":"PTMs in protein interactions","Ella Salehi":"Metal- and drug-protein interactions","Hannah Gates":"Critical mineral separations","Supantha Dey":"Immuno-informatics, Agentic workflows","Vaishnavey SR":"Structural biology, Algorithms","Mohammad Reza Zargar":"Multi-omics metabolic modeling, Algorithms","Madison Ellis":"PTMs in protein complexes (Dry + Wet lab)","Mahbuba Ferdaous":"Transition metal-protein interactions","Vaskur Kanti Roy":"Proteins + electric fields, Agentic workflows","Brandon Shurdhi":"PTMs in protein interactions"};
  for(const member of members.graduates){
    assert.equal(member.research,expected[member.name],member.name);
    assert.equal(member.researchDisplay,undefined,member.name);
  }
  for(const member of [...members.postdocs,...members.graduates,...members.undergraduates]){
    if(!member.loves)continue;
    const words=member.lovesDisplay.match(/[A-Za-z]+/g)||[];
    assert.ok(words.length<=6,member.name);
    assert.ok(words.every(w=>/^[A-Z]/.test(w)),member.name);
  }
  assert.equal(members.graduates.find(m=>m.name==='Mohammed Sakib Noor').lovesDisplay,'Soccer, Movies (LOTR)');
  assert.equal(members.graduates.find(m=>m.name==='Hannah Gates').educationDisplay,'BS, Biochemistry\nFort Hays State University');
  assert.match(members.graduates.find(m=>m.name==='Randy Aryee').affiliation,/University for Development Studies, Ghana/);
  assert.match(css,/\.member-loves \{\s*margin-top: 0;/);
  assert.match(css,/\.members-social-circle \{ opacity: \.76;/);
});

test('Scholar mapping is user-confirmed and email follows the social icons', async() => {
  const expected = {"Athul Suresh":"https://scholar.google.com/citations?hl=en&user=Hbi-rb8AAAAJ","Sean Yang":"https://scholar.google.com/citations?hl=en&user=BhgzelMAAAAJ&view_op=list_works&sortby=pubdate","Randy Aryee":"https://scholar.google.com/citations?hl=en&user=w5K62CoAAAAJ","Mohammed Sakib Noor":"https://scholar.google.com/citations?hl=en&user=l5EMtG4AAAAJ","Ella Salehi":"https://scholar.google.com/citations?hl=en&user=rXVsQFIAAAAJ","Supantha Dey":"https://scholar.google.com/citations?hl=en&user=iQ90q6sAAAAJ","Mohammad Reza Zargar":"https://scholar.google.com/citations?hl=en&user=urUfzgwAAAAJ","Mahbuba Ferdaous":"https://scholar.google.com/citations?hl=en&user=TZrQmpcAAAAJ","Vaskur Kanti Roy":"https://scholar.google.com/citations?hl=en&user=SDgEr6kAAAAJ"};
  for (const member of [...members.postdocs,...members.graduates,...members.undergraduates]) {
    assert.equal(member.links?.scholar,expected[member.name],member.name);
  }
  assert.equal(members.graduates.find(m=>m.name==='Brandon Shurdhi').educationDisplay,'BS, Biochemistry · UIUC');
  const containers = Object.fromEntries(['pi-container','postdocs-container','graduates-container','undergraduates-container','remoteinterns-container','alumni-container'].map(id => [id,{innerHTML:''}]));
  let start;
  vm.runInNewContext(component,{window:{LabPeople},console,document:{getElementById:id=>containers[id],addEventListener:(name,fn)=>{start=fn;}},fetch:async path=>({json:async()=>path.includes('members.json')?members:{authors:[]}})});
  await start();
  for(const group of ['postdocs','graduates','undergraduates']){
    const cards=containers[group+'-container'].innerHTML.split('<article class="members-card">').slice(1);
    for(let i=0;i<cards.length;i++){
      const member=members[group][i],card=cards[i];
      assert.ok(card.indexOf('fa-linkedin-in')<card.indexOf('member-education')||!member.affiliation);
      if(member.email) {
        assert.ok(card.indexOf('fa-envelope')>card.indexOf('fa-linkedin-in'));
        if(member.links?.scholar)assert.ok(card.indexOf('fa-envelope')>card.indexOf('fa-graduation-cap'));
      }else assert.doesNotMatch(card,/fa-envelope/);
    }
  }
  assert.match(css,/\.members-email-circle \{[\s\S]*?--member-pill-ink: #000;/);
});


test('refined masks are attached to all retrievable source portraits',()=>{
  const portraits=[...members.postdocs,...members.graduates,...members.undergraduates].filter(m=>m.portrait?.foregroundMask);
  assert.equal(portraits.filter(m=>m.portrait.foregroundMask.asset.endsWith('-edge-v2.png')).length,15);
  assert.deepEqual(portraits.filter(m=>!m.portrait.foregroundMask.asset.endsWith('-edge-v2.png')).map(m=>m.name),['Sean Yang','Hannah Gates']);
});


test('alumni can be grouped by role, with joining terms sorted newest first in every group', async()=>{
  const containers=Object.fromEntries(['pi-container','postdocs-container','graduates-container','undergraduates-container','remoteinterns-container','alumni-container'].map(id=>[id,{innerHTML:''}]));
  const buttons={};
  for(const id of ['alumni-sort-year','alumni-sort-role']) buttons[id]={attrs:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){this[k]=fn;}};
  let start;
  vm.runInNewContext(component,{window:{LabPeople},console,document:{getElementById:id=>containers[id]||buttons[id],addEventListener:(name,fn)=>{start=fn;}},fetch:async path=>({json:async()=>path.includes('members.json')?members:{authors:[]}})});
  await start();
  assert.equal(buttons['alumni-sort-year'].attrs['aria-pressed'],'true');
  buttons['alumni-sort-role'].click();
  assert.equal(buttons['alumni-sort-role'].attrs['aria-pressed'],'true');
  let html=containers['alumni-container'].innerHTML;
  assert.equal((html.match(/members-alumni-entry/g)||[]).length,members.alumni.length);
  const sections=html.split('<div class="members-alumni-group">').slice(1);
  assert.equal(sections.length,3);
  assert.match(sections[0],/>Postdoc<\/h3>/);
  assert.match(sections[1],/>Graduate<\/h3>/);
  assert.match(sections[2],/>Undergraduate \/ REU<\/h3>/);
  for(const section of sections){
    const terms=[...section.matchAll(/members-alumni-term">(Spring|Summer|Fall) (20\d\d)</g)].map(m=>Number(m[2])*4+({Spring:1,Summer:2,Fall:3}[m[1]]));
    assert.ok(terms.length>0);assert.deepEqual(terms,terms.slice().sort((a,b)=>b-a));
  }
  assert.match(sections[2],/members-alumni-role--reu/);
  buttons['alumni-sort-year'].click();
  assert.equal(buttons['alumni-sort-year'].attrs['aria-pressed'],'true');
  assert.match(containers['alumni-container'].innerHTML,/members-alumni-title">Fall 2025</);
});


test('Research Stats pill orange is consistent across link states',()=>{
  assert.match(css,/\.members-pill\.members-stats-link \{ --member-pill-ink: #ff8300; --member-pill-hover: #ff8300; \}/);
  assert.doesNotMatch(css,/\.members-stats-link:visited/);
});


test('social and email circles have the same diameter as the Research Stats pill height',()=>{
  assert.match(css,/--member-action-size: calc\(1\.14rem \+ 6px\)/);
  assert.match(css,/\.members-pill\.members-stats-link \{ height: var\(--member-action-size\); \}/);
  assert.match(css,/\.members-pill\.members-social-circle \{\s*width: var\(--member-action-size\);\s*height: var\(--member-action-size\);\s*flex: 0 0 var\(--member-action-size\);/);
});


test('alumni names are independent, prominent, and current positions remain readable', async()=>{
  const containers=Object.fromEntries(['pi-container','postdocs-container','graduates-container','undergraduates-container','remoteinterns-container','alumni-container'].map(id=>[id,{innerHTML:''}]));
  let start;
  vm.runInNewContext(component,{window:{LabPeople},console,document:{getElementById:id=>containers[id],addEventListener:(name,fn)=>{start=fn;}},fetch:async path=>({json:async()=>path.includes('members.json')?members:{authors:[]}})});
  await start();
  const html=containers['alumni-container'].innerHTML;
  assert.match(html,/<strong class="members-alumni-entry">Avishek Bhattacharya<\/strong> <span class="members-alumni-program">\(MS, Computer Science\)<\/span> <span class="members-alumni-now"><span class="members-now-label">Now:<\/span> PhD student, Computer Science, Iowa State<\/span>/);
  assert.equal((html.match(/<strong class="members-alumni-entry">/g)||[]).length,members.alumni.length);
  assert.equal((html.match(/class="members-alumni-now"/g)||[]).length,members.alumni.filter(m=>m.now).length);
  assert.match(css,/\.members-alumni-entry \{ color: #000; font-weight: 650;/);
  assert.match(css,/\.members-alumni-role, \.members-alumni-term \{ font-size: 1em; font-weight: 400; \}/);
});
