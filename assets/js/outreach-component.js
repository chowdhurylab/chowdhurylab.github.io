(function () {
  "use strict";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);
  const termOrder = { Fall: 3, Summer: 2, Spring: 1 };
  function parseTerm(value) {
    const match = String(value || "").match(/^(Spring|Summer|Fall)\s+['’]?(\d{2}|\d{4})$/i);
    if (!match) return null;
    const term = match[1][0].toUpperCase() + match[1].slice(1).toLowerCase();
    const year = Number(match[2]) + (match[2].length === 2 ? 2000 : 0);
    return { term, year };
  }
  function groupByYear(rows) {
    const groups = {};
    rows.forEach(row => {
      const parsed = parseTerm(row.date);
      if (!parsed) return;
      (groups[parsed.year] ||= []).push({ ...row, ...parsed });
    });
    Object.values(groups).forEach(items => items.sort((a, b) => termOrder[b.term] - termOrder[a.term]));
    return groups;
  }
  function link(url, label, color = "orange", extra = "") {
    if (!url) return esc(label);
    const external = /^https?:\/\//i.test(url);
    return '<a class="outreach-funky outreach-' + color + (extra ? ' ' + extra : '') +
      '" href="' + esc(url) + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(label) + '</a>';
  }
  function renderIntro(mount) {
    mount.innerHTML = '<p class="outreach-intro-text">The opportunity to ' +
      link("#teach", "teach", "blue") + ' and ' + link("#train", "train") +
      ' the next generation of scientists is at the heart of what motivates us.</p>';
  }
  function archive(container, groups, headings, rowRenderer, noun) {
    const years = Object.keys(groups).sort((a, b) => Number(b) - Number(a));
    if (!years.length) { container.innerHTML = '<p class="outreach-empty">No entries available yet.</p>'; return; }
    const count = Object.values(groups).reduce((n, rows) => n + rows.length, 0);
    container.innerHTML = '<div class="outreach-tabs" aria-label="Select year">' +
      years.map(year => '<button type="button" class="outreach-pill" data-year="' + year + '" aria-pressed="false">' + year + '</button>').join("") +
      '</div><div class="outreach-table-wrap"><table class="outreach-archive"><thead><tr>' +
      headings.map(label => '<th scope="col">' + esc(label) + '</th>').join("") +
      '</tr></thead><tbody></tbody></table></div><p class="outreach-count" aria-live="polite"></p>';
    const buttons = [...container.querySelectorAll("[data-year]")];
    function select(year) {
      const rows = groups[year];
      buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.year === year)));
      container.querySelector("tbody").innerHTML = rows.map((row, i) => rowRenderer(row, i, rows)).join("");
      container.querySelector(".outreach-count").textContent = rows.length + " of " + count + " " + noun;
    }
    buttons.forEach(button => button.addEventListener("click", () => select(button.dataset.year)));
    select(years[0]);
  }
  function renderTeaching(list, container) {
    const groups = groupByYear((list || []).map(item => {
      const [code, ...rest] = String(item.course || "").split(" // ");
      return { ...item, date: item.term, code, title: rest.join(" // ") || code };
    }));
    archive(container, groups, ["Semester", "Course", "Title / Role"], (row, i, rows) =>
      '<tr><td class="outreach-term">' + (i && rows[i - 1].term === row.term ? "" : esc(row.term)) +
      '</td><td class="outreach-code">' + link(row.link, row.code, /^CHE(?:\b|\/)/i.test(row.code) ? "blue" : "orange") +
      '</td><td>' + esc(row.title) + (row.role ? '<div class="outreach-meta">' + esc(row.role) + '</div>' : "") + '</td></tr>',
      "teaching assignments");
  }
  // Use a square viewport around the face without changing the original photograph.
  function portrait(p) {
    const c = p.portraitCrop;
    const validCrop = c && [c.width, c.height, c.x, c.y, c.size].every(Number.isFinite) &&
      c.x >= 0 && c.y >= 0 && c.size > 0 && c.x + c.size <= c.width && c.y + c.size <= c.height;
    const img = ' src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy"';
    if (!validCrop) return '<img class="outreach-avatar"' + img + '>';
    const percent = n => (n / c.size * 100).toFixed(3) + "%";
    return '<span class="outreach-avatar outreach-cropped-avatar"><img' + img +
      ' style="width:' + percent(c.width) + ';height:' + percent(c.height) +
      ';left:' + percent(-c.x) + ';top:' + percent(-c.y) + '"></span>';
  }
  function renderTraining(list, container) {
    const groups = groupByYear((list || []).flatMap(program =>
      (program.participants || []).map(p => ({ ...p, program, date: p.year || program.year }))));
    // Keep programs together in each year, maintaining the configured program order.
    Object.values(groups).forEach(rows => rows.sort((a, b) => list.indexOf(a.program) - list.indexOf(b.program) || termOrder[b.term] - termOrder[a.term]));
    archive(container, groups, ["Program", "Mentee", "Term"], (p, i, rows) => {
      const program = p.program;
      const label = program.link ? link(program.link, program.program) : '<span class="outreach-independent">' + esc(program.program) + '</span>';
      const showPhoto = ["RET", "REU"].includes(program.type);
      const photo = !showPhoto ? "" : p.image ?
        portrait(p) :
        '<span class="outreach-initials" aria-hidden="true">' + esc(p.initials || p.name.split(/\s+/).map(x => x[0]).slice(0, 2).join("")) + '</span>';
      const resources = p.resources || (p.notes ? [{ label: "Testimonial (PDF)", url: p.notes }] : []);
      const showTell = resources.length ? '<details class="outreach-show-tell"><summary class="outreach-funky outreach-orange">Show &amp; Tell <span class="outreach-chevron" aria-hidden="true">⌄</span></summary><div class="outreach-resources">' +
        resources.map(r => link(r.url, r.label + " ↗")).join("") + '</div></details>' : "";
      return '<tr><td class="outreach-program">' +
        (i && rows[i - 1].program === program ? "" : label + (program.type ? '<div class="outreach-meta">' + esc(program.type) + '</div>' : "")) +
        '</td><td><div class="outreach-person">' + photo + '<div><div class="outreach-name">' + esc(p.name) + '</div>' +
        (p.role ? '<div class="outreach-meta">' + (p.rolePrefix ? esc(p.rolePrefix) + " " : "") + (p.roleLink ? link(p.roleLink, p.role, "blue") : esc(p.role)) + '</div>' : "") + showTell +
        '</div></div></td><td class="outreach-term">' + esc(p.term) + '</td></tr>';
    }, "mentees");
  }
  function renderAi4ia(program, container) {
    if (!program) { container.innerHTML = '<p class="outreach-empty">No ai4ia details available yet.</p>'; return; }
    const contact = program.contact;
    const mail = contact ? "mailto:" + contact.email + "?subject=" + encodeURIComponent(contact.subject) : "";
    container.innerHTML = '<section class="outreach-highlights"><h2>Training highlights</h2><div class="outreach-ai-heading">' +
      (program.logo ? '<img class="outreach-ai-logo" src="' + esc(program.logo) + '" alt="ai4ia logo">' : "") +
      '<div><h3 class="outreach-ai-title">' + link("#ai4ia-section", program.name) + ' — ' + esc(program.title) + '</h3>' +
      '<p class="outreach-meta">' + esc(program.credit) + '</p></div></div>' +
      '<p class="outreach-ai-summary">' + esc(program.summary) + '</p><div class="outreach-ai-actions">' +
      (contact ? link(mail, contact.label, "orange", "outreach-invite") : "") +
      (program.awardLink ? link(program.awardLink, program.awardLabel, "blue") : "") +
      '</div><div class="outreach-feed-header"><div class="outreach-tabs" aria-label="Filter ai4ia feed">' +
      ["all", "update", "activity"].map((key, i) => '<button type="button" class="outreach-pill" data-filter="' + key + '" aria-pressed="false">' + ["All", "Updates", "Activities"][i] + '</button>').join("") +
      '</div><div class="outreach-feed-controls"><span class="outreach-feed-count" aria-live="polite"></span><button type="button" class="outreach-arrow" data-direction="-1" aria-label="Previous cards">‹</button><button type="button" class="outreach-arrow" data-direction="1" aria-label="Next cards">›</button></div></div>' +
      '<div class="outreach-carousel" tabindex="0" aria-label="ai4ia updates and activities"></div><p class="outreach-empty outreach-feed-empty" hidden>No entries in this category yet.</p></section>';
    const feed = container.querySelector(".outreach-carousel");
    const filters = [...container.querySelectorAll("[data-filter]")];
    const arrows = [...container.querySelectorAll("[data-direction]")];
    const entries = program.feed || [];
    function controlState() {
      arrows[0].disabled = feed.scrollLeft <= 2;
      arrows[1].disabled = feed.scrollLeft >= feed.scrollWidth - feed.clientWidth - 2;
    }
    function filter(category) {
      const items = entries.filter(item => category === "all" || item.category === category);
      filters.forEach(btn => btn.setAttribute("aria-pressed", String(btn.dataset.filter === category)));
      feed.innerHTML = items.map(item =>
        '<article class="outreach-feed-card' + (item.image ? "" : " outreach-feed-no-image") + '">' +
        (item.image ? '<img class="outreach-feed-image' + (item.fit === "contain" ? " outreach-contain" : "") + '" src="' + esc(item.image) + '" alt="' + esc(item.imageAlt || item.title) + '" loading="lazy">' : "") +
        '<div><p class="outreach-feed-date">' + (item.category === "update" ? "Update" : "Activity") + ' · ' + esc(item.date) + '</p><h4>' + esc(item.title) + '</h4><p class="outreach-feed-description">' + esc(item.description) + '</p>' +
        (item.link ? link(item.link, (item.linkText || "Read more") + " ↗", item.category === "update" ? "blue" : "orange") : "") + '</div></article>'
      ).join("");
      feed.scrollLeft = 0;
      container.querySelector(".outreach-feed-count").textContent = items.length + (items.length === 1 ? " item" : " items");
      container.querySelector(".outreach-feed-empty").hidden = items.length > 0;
      requestAnimationFrame(controlState);
    }
    filters.forEach(btn => btn.addEventListener("click", () => filter(btn.dataset.filter)));
    arrows.forEach(btn => btn.addEventListener("click", () => {
      const card = feed.querySelector(".outreach-feed-card");
      if (card) feed.scrollBy({ left: Number(btn.dataset.direction) * (card.offsetWidth + 10), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }));
    feed.addEventListener("scroll", controlState, { passive: true });
    window.addEventListener("resize", controlState);
    filter("all");
  }
  async function loadOutreach() {
    const intro = document.getElementById("outreach-intro");
    const teaching = document.getElementById("teaching-container");
    const training = document.getElementById("training-container");
    const ai4ia = document.getElementById("ai4ia-section");
    if (!intro || !teaching || !training || !ai4ia) return;
    try {
      const res = await fetch("assets/data/outreach.json");
      if (!res.ok) throw new Error("Outreach data: HTTP " + res.status);
      const data = await res.json();
      renderIntro(intro);
      renderTeaching(data.teaching, teaching);
      renderTraining(data.training, training);
      renderAi4ia(data.ai4ia, ai4ia);
    } catch (err) {
      console.error("Outreach load error:", err);
      [intro, teaching, training, ai4ia].forEach(mount => {
        mount.innerHTML = '<p class="outreach-empty">Could not load outreach information.</p>';
      });
    }
  }
  if (typeof module === "object" && module.exports) module.exports = { parseTerm, groupByYear, renderIntro, renderTeaching, renderTraining, renderAi4ia, link };
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", loadOutreach);
})();
