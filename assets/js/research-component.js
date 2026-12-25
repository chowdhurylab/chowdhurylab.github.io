(function () {
  'use strict';
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
    });
  }
  function link(url, label, cls, title) {
    var external = /^https:\/\//i.test(url);
    return '<a class="' + cls + '" href="' + esc(url) + '"' +
      (external ? ' target="_blank" rel="noopener noreferrer"' : '') +
      (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(label) + '</a>';
  }
  function paperMarkup(p) {
    return '<li>' + link(p.link, p.label, 'research-paper-link', p.title) +
      '<span class="research-paper-meta"><strong>' + esc(p.journal) + '</strong> ' +
      esc(p.year) + (p.preprint ? ' · Preprint' : '') + '</span></li>';
  }
  function statusMarkup(status) {
    return status ? '<span class="research-status">' + esc(status) + '</span>' : '';
  }
  function toolsMarkup(items) {
    if (!items || !items.length) return '';
    var icons = ['database','chart-line','circle-notch','project-diagram','atom','code-branch','shield-alt','th','microscope'];
    return '<div class="research-tool-list" aria-label="Projects and tools">' + items.map(function (t) {
      var icon = icons.indexOf(t.icon) >= 0 ? t.icon : 'database';
      var info = '<span class="research-app-icon" aria-hidden="true"><i class="fas fa-' + icon + '"></i></span>' +
        '<span class="research-app-name">' + esc(t.name) + '</span>' +
        (t.detail || t.status ? '<span class="research-app-detail">' + esc(t.detail || t.status) + '</span>' : '');
      if (!t.url) return '<span class="research-app">' + info + '</span>';
      return '<a class="research-app" href="' + esc(t.url) + '"' +
        (/^https:\/\//i.test(t.url) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + info + '</a>';
    }).join('') + '</div>';
  }
  function figureMarkup(t, cls) {
    if (!t.image) return '';
    var size = t.figureSize === 'matched' ? ' research-figure-matched' : t.figureSize === 'wide' ? ' research-figure-wide' : '';
    return '<figure class="' + cls + size + '"><img src="' + esc(t.image) + '" alt="' + esc(t.alt) +
      '" loading="lazy" decoding="async">' +
      (t.credit ? '<figcaption>' + esc(t.credit) + '</figcaption>' : '') + '</figure>';
  }
  function chartMarkup(c) {
    if (!c || c.catlog.length !== c.brenda.length) return '';
    var max = Math.max(20000, Math.ceil(Math.max.apply(null, c.catlog.concat(c.brenda)) / 5000) * 5000);
    var groups = c.catlog.map(function (value, i) {
      var year = c.startYear + i, b = c.brenda[i];
      var label = year + ': CatLog ' + value.toLocaleString('en-US') + '; BRENDA ' + b.toLocaleString('en-US') + ' kinetic values';
      return '<div class="research-bar-pair' + (year >= 2020 ? ' is-recent' : '') +
        '" role="img" aria-label="' + esc(label) + '" title="' + esc(label) + '">' +
        '<span class="research-bar research-bar-brenda" style="--bar-height:' + (b/max*100) + '%"></span>' +
        '<span class="research-bar research-bar-catlog" style="--bar-height:' + (value/max*100) + '%"></span>' +
        (i % 5 === 0 || i === c.catlog.length-1 ? '<span class="research-chart-year">' + year + '</span>' : '') + '</div>';
    }).join('');
    var ticks = [max,max*.75,max*.5,max*.25,0].map(function(n){return '<span>' + (n ? n/1000+'k' : '0') + '</span>';}).join('');
    return '<figure class="research-comparison" aria-label="CatLog and BRENDA kinetic values by publication year">' +
      '<figcaption class="research-chart-heading"><span>Enzyme kinetic values per publication year</span>' +
      '<span class="research-chart-legend"><span><i class="research-legend-brenda"></i>BRENDA</span>' +
      '<span><i class="research-legend-catlog"></i>CatLog</span></span></figcaption>' +
      '<div class="research-chart-frame"><div class="research-chart-y" aria-hidden="true">' + ticks + '</div>' +
      '<div class="research-chart-plot" style="--chart-cols:' + c.catlog.length + '">' + groups + '</div></div>' +
      '<div class="research-chart-note">' + esc(c.note) + ' ' +
      link(c.source, 'Figure 16', 'research-plain-link') + ' · ' + esc(c.asOf) + '</div></figure>';
  }
  function featureMarkup(f) {
    if (!f) return '';
    return '<section class="research-dataset-feature" aria-label="' + esc(f.title) + '">' +
      '<div class="research-feature-heading"><h4>' + esc(f.title) + '</h4><span>' + esc(f.tag) + '</span></div>' +
      '<p>' + esc(f.text) + '</p>' + chartMarkup(f.chart) +
      '<div class="research-feature-recognition"><p>' + esc(f.recognition) + '</p><div class="research-reference-links">' +
      f.links.map(function(t){return link(t.url,t.name,'research-reference-link');}).join('') + '</div></div></section>';
  }
  function papersMarkup(papers, tools) {
    return '<div class="research-theme-papers"><h4>Selected papers</h4><ul>' +
      papers.map(paperMarkup).join('') + '</ul>' + toolsMarkup(tools) + '</div>';
  }
  function projectsMarkup(projects) {
    if (!projects || !projects.length) return '';
    return '<div class="research-quantum-projects">' + projects.map(function(p) {
      return '<div class="research-quantum-project"><div class="research-project-heading"><h4>' +
        (p.url ? link(p.url, p.name, 'research-quantum-link') : esc(p.name)) + '</h4>' +
        statusMarkup(p.status) + '</div><p>' + esc(p.text) + '</p>' +
        figureMarkup(p, 'research-theme-figure') + '</div>';
    }).join('') + '</div>';
  }
  function themeMarkup(t) {
    var wide = t.cardType === 'feature' || t.cardType === 'wide';
    return '<article class="research-theme research-card' + (wide ? ' research-card-wide' : '') +
      (t.cardType === 'quantum' ? ' research-quantum-focus' : '') + '">' +
      '<h3>' + esc(t.title) + '</h3><div class="research-card-content"><div class="research-theme-copy"><p>' + esc(t.text) +
      '</p>' + featureMarkup(t.feature) + projectsMarkup(t.projects) +
      figureMarkup(t, 'research-theme-figure') + '</div>' + papersMarkup(t.papers, t.tools) + '</div></article>';
  }
  function groupMarkup(g) {
    return '<section class="research-suite research-suite-' + (g.accent === 'blue' ? 'blue' : 'orange') +
      '" aria-label="' + esc(g.name) + '"><div class="research-suite-heading"><div><h2>' +
      esc(g.subtitle) + '</h2><p>' + esc(g.description) + '</p></div>' +
      link(g.url, g.name, 'research-suite-link') +
      '</div><div class="research-theme-list">' + g.themes.map(themeMarkup).join('') + '</div></section>';
  }
  async function loadResearch() {
    var intro = document.getElementById('research-intro');
    var areas = document.getElementById('research-areas');
    if (!intro || !areas) return;
    try {
      var res = await fetch('assets/data/research.json?v=card-links-20261225');
      if (res.ok === false) throw new Error('Research data unavailable');
      var data = await res.json();
      intro.innerHTML = data.introParagraphs.map(function(p) {
        return '<p class="research-intro-paragraph">' + esc(p) + '</p>';
      }).join('');
      areas.innerHTML = data.groups.map(groupMarkup).join('');
    } catch (err) {
      console.error('Research load error:', err);
      intro.innerHTML = '<p class="research-empty">Research overview could not be loaded.</p>';
      areas.innerHTML = '<p class="research-empty">Explore our <a href="publications.html">publications</a>.</p>';
    }
  }
  document.addEventListener('DOMContentLoaded', loadResearch);
})();