import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read = p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("root index redirects to home with the original query and fragment",()=>{
  const script=read("index.html").match(/<script>([\s\S]*?)<\/script>/)[1];
  let destination;
  vm.runInNewContext(script,{location:{protocol:"https:",search:"?campaign=lab",hash:"#banner",replace(p){destination=p}}});
  assert.equal(destination,"/home?campaign=lab#banner");
  assert.match(read("home.html"),/id="home-hero-content"/);
  assert.match(read("home.html"),/assets\/js\/home-component\.js/);
});
test("legacy routes strip .html while preserving author identity and anchors",()=>{
  const script=read("assets/js/navbar-component.js");
  const els={};
  const document={getElementById:id=>els[id]||null,createElement:()=>({setAttribute(){},innerHTML:""}),body:{appendChild(e){els[e.id]=e}}};
  let destination;
  const window={location:{hostname:"chowdhurylab.github.io",pathname:"/author.html",search:"?author=supantha-dey&from=members",hash:"#papers"},history:{state:null,replaceState(_,__,href){destination=href}}};
  vm.runInNewContext(script,{window,document});
  assert.equal(destination,"/author?author=supantha-dey&from=members#papers");
  const nav=els["top-navbar"].innerHTML;
  for(const route of ["home","members","research","publications","moments","outreach","joinus"]){
    assert.ok(nav.includes('href="/'+route+'"'));
    assert.doesNotMatch(nav,new RegExp('href="'+route+'\\.html"'));
  }
  assert.match(read("assets/js/top-navbar.js"),/currentPath === '\/index'/);
});
