import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const data=JSON.parse(read("assets/data/moments.json"));
test("summit invitation is separate and feature stays pinned through both filters",async()=>{
 const html=read("moments.html");
 assert.ok(html.indexOf('id="moments-filters"')<html.indexOf('id="moments-featured"'));
 assert.ok(html.indexOf('id="moments-featured"')<html.indexOf('id="moments-collage"'));
 const elements={};
 const mock=()=>({innerHTML:"",textContent:"",handlers:{},addEventListener(n,fn){this.handlers[n]=fn;},querySelectorAll(){return [];}});
 for(const id of ["moments-collage","moments-filters","moments-count","moments-featured"])elements[id]=mock();
 elements["moments-collage"].clientWidth=800;
 const dialog={...mock(),setAttribute(){},querySelector(){return {...mock(),removeAttribute(){}};}};
 const document={getElementById:id=>elements[id],createElement:()=>dialog,body:{appendChild(){}},addEventListener(n,fn){this.init=fn;}};
 const context={document,window:{addEventListener(){}},fetch:async()=>({ok:true,json:async()=>data}),console};
 vm.runInNewContext(read("assets/js/moments-component.js"),context);
 await document.init();
 const feature=elements["moments-featured"].innerHTML;
 assert.match(feature,/Summit panel, UC Davis/);
 assert.match(feature,/class="moments-featured-invited">Invited by Global Methane Hub<\/span>/);
 assert.match(feature,/role="img" aria-label="Pinned feature"/);
 assert.doesNotMatch(feature,/<button[^>]*[Pp]in/);
 assert.doesNotMatch(feature,/<h2[^>]*>[^<]*Invited by/);
 for(const group of ["We are","Having fun","Having fun"]){
 elements["moments-filters"].handlers.click({target:{closest:()=>({dataset:{category:group}})}});
 assert.equal(elements["moments-featured"].innerHTML,feature);
 }
 assert.match(read("assets/css/nav-top-navbar.css"),/color: #000 !important/);
 assert.match(read("assets/css/components-joinus.css"),/body\.joinus-page #top-navbar #top-menu > ul > li > \.top-nav-dropdown-toggle\s*\{\s*color: #fff !important/);
});
