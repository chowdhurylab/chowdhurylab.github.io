import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync(new URL('../assets/js/back-to-top.js',import.meta.url),'utf8');
function harness(width,reduced=false){
 const classes=new Set(),events={},handlers={},timers=new Map();let id=0,scrollRequest;
 const b={classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v)},setAttribute(){},addEventListener:(n,f)=>handlers[n]=f,blur(){doc.activeElement=null;handlers.blur?.();}};
 let button;
 const doc={body:{appendChild(v){button=v;}},activeElement:null,getElementById(){return button;},createElement(){return b;},addEventListener(n,f){events[n]=f;}};
 const w={innerWidth:width,scrollY:0,addEventListener(n,f){events[n]=f;},setTimeout(f,ms){timers.set(++id,{f,ms});return id;},clearTimeout(i){timers.delete(i);},matchMedia(){return {matches:reduced};},scrollTo(o){scrollRequest=o;}};
 vm.runInNewContext(js,{window:w,document:doc});events.DOMContentLoaded();
 return {b,w,doc,handlers,classes,timers,scroll(n){w.scrollY=n;events.scroll();},expire(){for(const [i,t] of [...timers]){timers.delete(i);t.f();}},get request(){return scrollRequest;}};
}
test('mobile and desktop show on scrolling and hide after two seconds idle',()=>{
 for(const width of [375,768,1440]){const h=harness(width);assert.ok(!h.classes.has('is-visible'));h.scroll(400);assert.ok(h.classes.has('is-visible'));assert.equal([...h.timers.values()][0].ms,2000);h.scroll(500);assert.equal(h.timers.size,1);h.expire();assert.ok(!h.classes.has('is-visible'));h.scroll(600);assert.ok(h.classes.has('is-visible'));h.scroll(0);assert.ok(!h.classes.has('is-visible'));}
});
test('hover or keyboard focus pauses auto hide; click returns to top',()=>{
 const h=harness(1440);h.scroll(400);h.handlers.pointerenter({pointerType:'mouse'});assert.equal(h.timers.size,0);h.handlers.pointerleave();assert.equal(h.timers.size,1);h.doc.activeElement=h.b;h.handlers.focus();assert.equal(h.timers.size,0);h.handlers.click();assert.equal(h.request.top,0);assert.equal(h.request.behavior,'smooth');assert.ok(!h.classes.has('is-visible'));h.scroll(300);assert.ok(!h.classes.has('is-visible'));
});
test('reduced motion uses instant scroll and all eight pages include the script',()=>{
 const h=harness(375,true);h.scroll(400);h.handlers.click();assert.equal(h.request.behavior,'auto');
 for(const page of ['home','members','research','publications','moments','outreach','joinus','author'])assert.match(readFileSync(new URL('../'+page+'.html',import.meta.url),'utf8'),/back-to-top\.js\?v=autohide-scroll/);
});
