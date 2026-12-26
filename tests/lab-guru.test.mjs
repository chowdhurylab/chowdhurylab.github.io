import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {answer,lookupPaper}=require('../assets/js/lab-guru.js');
const data=Object.fromEntries(['members','home','research','joinus','outreach','moments','publications'].map(p=>[p,require('../assets/data/'+p+'.json')]));
test('lab questions return source-linked website facts',()=>{
 for(const [question,regex] of [['How do I join the lab?',/CV/],['Who is the PI?',/Ratul Chowdhury/],['What is CatLog?',/enzyme kinetics/],['How many alumni?',/34 former members/],['What is ai4ia?',/high school/],['Who is Sean Yang?',/Quantum chemistry/],['What does the lab do?',/computational structural biology/]]){
 const a=answer(question,data);assert.match(a.text,regex,question);assert.ok(a.links.length,question);
 }
});
test('unrelated or private queries return no factual answer',()=>{
 for(const q of ['What is the weather in Ames?','Who is the president?','What is Ratul private address?','Tell me a joke','How to apply for a passport?','Papers about Shakespeare','What does the lab know about football?']){
 const a=answer(q,data);assert.equal(a.links.length,0,q);assert.match(a.text,/only answer questions/);
 }
});
test('public paper data is matched first; internet lookup validates exact DOI only',async()=>{
 const a=answer('What is the latest paper on Lanmodulin?',data);assert.match(a.text,/lanmodulin/i);assert.ok(a.doi);
 const lookup=await lookupPaper(a.doi,async url=>({ok:true,json:async()=>({message:{DOI:a.doi,title:['Verified title'],published:{'date-parts':[[2026]]}}})}));assert.equal(lookup.year,2026);
 assert.equal(await lookupPaper(a.doi,async()=>({ok:true,json:async()=>({message:{DOI:'10.0000/other'}})})),null);
});

test('natural research questions recognize short member names and aliases',()=>{
 for(const [question,regex] of [['What does Noor work on?',/PTMs in protein interactions/],['What is Noor working on?',/PTMs in protein interactions/],['What does Mohammed Sakib Noor study?',/PTMs in protein interactions/],['What does VK work on?',/Vaskur Kanti Roy/],['What does Rahil Salehi work on?',/Ella Salehi/]]){
 const a=answer(question,data);assert.match(a.text,regex,question);assert.ok(a.links.length,question);
 }
});

test('member answers are descriptive, grounded, and capped at 100 words',()=>{
 const a=answer('What does Noor work on?',data);
 assert.match(a.text,/focuses on PTMs in protein interactions/);
 assert.match(a.text,/A relevant publication they coauthored/);
 assert.ok(a.links.some(x=>x.label==='Example paper'));
 for(const q of ['How do I join the lab?','What does the lab do?','What is CatLog?','What does Noor work on?','What is the latest paper on Lanmodulin?','What is ai4ia?']){
   const r=answer(q,data);assert.ok(r.text.split(/\s+/).length<=100,q);
 }
 const oversized={research:{introParagraphs:['word '.repeat(130)]}};
 assert.equal(answer('What does the lab do?',oversized).text.split(/\s+/).length,100);
});

test('research connections use both profiles and exact shared authorship',()=>{
 const a=answer("How does Randy and Noor's work connect?",data);
 assert.match(a.text,/Randy Aryee focuses on Enzyme engineering/);
 assert.match(a.text,/Mohammed Sakib Noor focuses on PTMs/);
 assert.match(a.text,/post-translational modifications/);
 assert.match(a.text,/2 shared publications/);
 assert.match(a.text,/CatRange/);
 assert.equal(a.links.filter(x=>x.label.startsWith('Shared paper')).length,2);
 assert.doesNotMatch(a.text,/joined|member of Chowdhury Lab/);
 assert.ok(a.text.split(/\s+/).length<=100);
 const b=answer('Which papers did Mohammed Sakib Noor and Randy publish together?',data);
 assert.match(b.text,/2 shared publications/);
 assert.match(b.text,/Structural and Metabolic Characterization/);
 assert.match(b.text,/CatRange/);
 assert.doesNotMatch(b.text,/focuses on/);
 const c=answer('How does Randy and Brandon work connect?',data);
 assert.match(c.text,/No shared publication is listed/);
 assert.match(c.text,/not evidence of coauthorship/);
});

test('answer clears only the submitted question and keeps popup open for the next question',async()=>{
 const vm=await import('node:vm'),fs=await import('node:fs');
 function el(){return {value:'',textContent:'',disabled:false,events:{},children:[],addEventListener(n,h){this.events[n]=h;},focus(){},replaceChildren(){this.children=[];},appendChild(x){this.children.push(x);}};}
 const input=el(),form=el(),output=el(),sources=el(),submit=el(),close=el(),open=el(),root=el();
 form.reset=()=>{input.value='';};
 root.querySelector=s=>({form,input,'.guru-answer':output,'.guru-sources':sources,'[type=submit]':submit,'.guru-close':close})[s];
 root.showModal=()=>{root.open=true;};root.close=()=>{root.open=false;root.events.close();};
 const doc={getElementById:id=>id==='lab-guru-dialog'?root:open,createElement:el,addEventListener(n,h){h();}};
 const context={document:doc,window:{matchMedia:()=>({matches:true,addEventListener(){}})},AbortController,setTimeout,clearTimeout,fetch:async url=>({ok:true,json:async()=>data[url.split('/').at(-1).replace('.json','')]})};
 vm.runInNewContext(fs.readFileSync(new URL('../assets/js/lab-guru.js',import.meta.url),'utf8'),context);
 open.events.click();input.value="How does Randy and Noor's work connect?";
 await form.events.submit({preventDefault(){}});
 assert.equal(input.value,'');assert.equal(root.open,true);assert.equal(submit.disabled,false);assert.match(output.textContent,/2 shared publications/);
 input.value='What does Noor work on?';await form.events.submit({preventDefault(){}});
 assert.equal(input.value,'');assert.equal(root.open,true);assert.match(output.textContent,/focuses on PTMs/);
 assert.doesNotMatch(output.textContent,/2 shared publications/);
});
