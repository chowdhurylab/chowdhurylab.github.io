import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const component = require("../assets/js/outreach-component.js");
const data = JSON.parse(fs.readFileSync(new URL("../assets/data/outreach.json", import.meta.url), "utf8"));

class FakeElement {
  constructor(data = {}) {
    this.dataset = data;
    this.attrs = {};
    this.handlers = {};
    this.innerHTML = "";
    this.textContent = "";
    this.scrollLeft = 0;
    this.scrollWidth = 800;
    this.clientWidth = 400;
  }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(name, fn) { this.handlers[name] = fn; }
  click() { this.handlers.click?.(); }
  querySelector(selector) { return this.children?.[selector]; }
  querySelectorAll(selector) { return this.collections?.[selector] || []; }
}
function archiveMount() {
  const mount = new FakeElement();
  mount.children = { tbody: new FakeElement(), ".outreach-count": new FakeElement() };
  mount.collections = {};
  let markup = "";
  Object.defineProperty(mount, "innerHTML", {
    get: () => markup, set: value => {
      markup = value;
      mount.collections["[data-year]"] = [...value.matchAll(/data-year="(\d+)"/g)].map(m => new FakeElement({ year: m[1] }));
    }
  });
  return mount;
}
test("year archive defaults to latest year and retains coordinator appointments", () => {
  const mount = archiveMount();
  component.renderTeaching(data.teaching, mount);
  assert.match(mount.children.tbody.innerHTML, /CHE\/BME 4400/);
  assert.match(mount.children.tbody.innerHTML, /Graduate Seminar Coordinator/);
  assert.equal(mount.children[".outreach-count"].textContent, "2 of 9 teaching assignments");
  const buttons = mount.collections["[data-year]"];
  assert.deepEqual(buttons.map(x => x.dataset.year), ["2026", "2025", "2024", "2023", "2022"]);
  buttons[1].click();
  assert.match(mount.children.tbody.innerHTML, /Graduate Seminar Coordinator/);
  buttons[2].click();
  assert.match(mount.children.tbody.innerHTML, /outreach-orange[^>]*>HONS 3210-4/);
  assert.match(mount.children.tbody.innerHTML, /outreach-blue[^>]*>CHE 4400\/5400/);
});
test("training archives show direct resources, portraits and initials", () => {
  const mount = archiveMount();
  component.renderTraining(data.training, mount);
  const html = mount.children.tbody.innerHTML;
  assert.match(html, /href="#ai4ia-section">ai4ia/);
  assert.match(html, /<a class="outreach-funky outreach-orange" href="[^"]+7485004202264424448[^"]*"[^>]*>Show &amp; Tell<\/a>/);
  assert.doesNotMatch(html, /<details class="outreach-show-tell"|outreach-resources/);
  assert.match(html, /Erin%20McBroom%20Reflection\.pdf/);
  assert.match(html, /Halcyon Botvinick-Greenhouse/);
  assert.match(html, /Physics student at/);
  assert.match(html, /Wesleyan University/);
  assert.doesNotMatch(html, /wesleyan.edu\/physics/);
  assert.match(html, /halcyon-pixel-duck\.png/);
  assert.doesNotMatch(html, /halcyon-botvinick-greenhouse-reu\.jpg/);
  assert.ok(fs.existsSync(new URL("../images/halcyon-pixel-duck.png", import.meta.url)));
  assert.match(html, /7485004202264424448/);
  assert.match(html, /https:\/\/www.cbe.iastate.edu\/biomap-reu\//);
  const aarna = html.split("<tr>").find(row => row.includes("Aarna Chary"));
  assert.ok(aarna);
  assert.match(aarna, /<span class="outreach-initials" aria-hidden="true">AC<\/span>/);
  assert.doesNotMatch(aarna, /<img|Show &amp; Tell/);
  assert.equal(mount.children[".outreach-count"].textContent, "3 of 6 mentees");
  mount.collections["[data-year]"][1].click();
  assert.match(mount.children.tbody.innerHTML, /Ali Zahedi/);
  assert.match(mount.children.tbody.innerHTML, /ali-zahedi-reu\.jpg/);
  assert.match(mount.children.tbody.innerHTML, /outreach-cropped-avatar/);
  assert.match(mount.children.tbody.innerHTML, /Show &amp; Tell/);
  assert.match(mount.children.tbody.innerHTML, /University of California, Irvine/);
  assert.match(mount.children.tbody.innerHTML, /2025-ret-participants/);
  assert.match(mount.children.tbody.innerHTML, /7342975826025467904/);
  mount.collections["[data-year]"][2].click();
  assert.match(mount.children.tbody.innerHTML, /Brooklyn Mills/);
  assert.match(mount.children.tbody.innerHTML, /bmills\.png/);
  assert.match(mount.children.tbody.innerHTML, /2023-biomap-reus\/[^>]*>Show &amp; Tell<\/a>/);
  assert.doesNotMatch(mount.children.tbody.innerHTML, /Cohort announcement|biomap-undergrad-research-program-underway/);
});
test("ai4ia feed filters, invitation, seal link and logo", () => {
  const mount = new FakeElement();
  mount.children = {
    ".outreach-carousel": new FakeElement(),
    ".outreach-feed-count": new FakeElement(),
    ".outreach-feed-empty": new FakeElement()
  };
  mount.collections = {
    "[data-filter]": ["all", "update", "activity"].map(filter => new FakeElement({ filter })),
    "[data-direction]": ["-1", "1"].map(direction => new FakeElement({ direction }))
  };
  globalThis.requestAnimationFrame = fn => fn();
  globalThis.window = { addEventListener() {} };
  try {
    component.renderAi4ia(data.ai4ia, mount);
    assert.match(mount.innerHTML, /<h2>Programs<\/h2>/);
    assert.doesNotMatch(mount.innerHTML,/data-direction=|outreach-arrow/);
    assert.match(mount.innerHTML, /outreach-orange[^>]*href="https:\/\/educate\.iowa\.gov\/iowa-stem\/stem-seal-approval\/recipients"[^>]*>ai4ia<\/a>/);
    assert.match(mount.innerHTML, /mailto:ratul@iastate\.edu\?subject=Interested%20in%20participating%20in%20ai4ia%20initiative/);
    assert.match(mount.innerHTML, /outreach-blue[^>]*href="https:\/\/educate\.iowa\.gov\/iowa-stem\/stem-seal-approval\/recipients"/);
    assert.match(mount.innerHTML, /images\/ai4ia-logo\.png/);
    assert.match(mount.children[".outreach-carousel"].innerHTML, /Iowa STEM Seal of Approval/);
    assert.match(mount.children[".outreach-carousel"].innerHTML, /Iowa STEM Summit/);
    assert.equal((mount.children[".outreach-carousel"].innerHTML.match(/class="outreach-feed-media"/g)||[]).length,2);
    assert.equal((mount.children[".outreach-carousel"].innerHTML.match(/class="outreach-feed-body"/g)||[]).length,2);
    const css=fs.readFileSync(new URL("../assets/css/outreach-component.css",import.meta.url),"utf8");
    assert.match(css,/\.outreach-feed-media \{[^}]*aspect-ratio:3 \/ 2/);
    assert.match(css,/@media\(min-width:1024px\) \{ \.outreach-feed-card \{ flex:0 0 390px/);
    mount.collections["[data-filter]"][2].click();
    assert.doesNotMatch(mount.children[".outreach-carousel"].innerHTML, /Iowa STEM Seal of Approval/);
    assert.match(mount.children[".outreach-carousel"].innerHTML, /Iowa STEM Summit/);
    assert.equal(mount.children[".outreach-feed-count"].textContent, "1 item");
    mount.collections["[data-filter]"][1].click();
    assert.match(mount.children[".outreach-carousel"].innerHTML, /Iowa STEM Seal of Approval/);
    assert.doesNotMatch(mount.children[".outreach-carousel"].innerHTML, /Iowa STEM Summit/);
    assert.ok(fs.existsSync(new URL("../images/ai4ia-logo.png", import.meta.url)));
  } finally { delete globalThis.requestAnimationFrame; delete globalThis.window; }
});
