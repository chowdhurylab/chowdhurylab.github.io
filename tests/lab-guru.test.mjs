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
 assert.match(a.text,/Their research focus is PTMs in protein interactions/);
 assert.match(a.text,/One publication they contributed to/);
 assert.ok(a.links.some(x=>x.label==='Example paper'));
 for(const q of ['How do I join the lab?','What does the lab do?','What is CatLog?','What does Noor work on?','What is the latest paper on Lanmodulin?','What is ai4ia?']){
   const r=answer(q,data);assert.ok(r.text.split(/\s+/).length<=100,q);
 }
 const oversized={research:{introParagraphs:['word '.repeat(130)]}};
 assert.equal(answer('What does the lab do?',oversized).text.split(/\s+/).length,100);
});
