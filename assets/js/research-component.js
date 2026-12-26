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
    var image = '<img src="' + esc(t.image) + '" alt="' + esc(t.alt) + '" loading="lazy" decoding="async">';
    // The PixF composite contains original fluorescence channels above white chart panels.
    // Preserve the microscopy colors and apply the dark conversion only to the plots.
    if (t.image === 'assets/images/research/pixf-fluorescence.png') {
      size += ' research-figure-fluorescence';
      image = '<div class="research-fluorescence-composite">' + image +
        '<img class="research-fluorescence-plots" src="' + esc(t.image) +
        '" alt="" aria-hidden="true" loading="lazy" decoding="async"></div>';
    }
    return '<figure class="' + cls + size + '">' + image +
      (t.credit ? '<figcaption>' + esc(t.credit) + '</figcaption>' : '') + '</figure>';
  }
  function chartMarkup(c) {
    if (!c || !Array.isArray(c.catlog) || !Array.isArray(c.brenda) || c.catlog.length !== c.brenda.length) return '';
    var span = c.yearsPerPeriod || 5, count = c.visiblePeriods || 8;
    // Eight fixed five-year slots; extend the input arrays, not the plot.
    // After the reserved horizon, roll forward by whole periods.
    var offset = Math.max(0, Math.ceil(c.catlog.length / span) - count) * span;
    var periods = Array.from({length:count}, function(_, i) {
      var start = offset + i * span, stop = start + span;
      var cat = c.catlog.slice(start,stop), bre = c.brenda.slice(start,stop);
      var sum = function(arr) { return arr.reduce(function(total,n){return total + n;},0); };
      return {start:c.startYear+start, end:c.startYear+stop-1, n:cat.length, catlog:sum(cat), brenda:sum(bre)};
    });
    var max = Math.max(20000, Math.ceil(Math.max.apply(null,periods.map(function(p){return Math.max(p.catlog,p.brenda);})) / 20000) * 20000);
    var groups = periods.map(function(p) {
      var partial = p.n > 0 && p.n < span, future = !p.n;
      var range = p.start + '–' + p.end;
      var label = range + ': ' + (future ? 'No data yet' : 'CatLog ' + p.catlog.toLocaleString('en-US') + '; BRENDA ' + p.brenda.toLocaleString('en-US') + ' kinetic values' + (partial ? ' (through ' + (p.start+p.n-1) + '; partial period)' : ''));
      return '<div class="research-bar-pair' + (partial ? ' is-partial' : future ? ' is-future' : '') +
        '" role="img" aria-label="' + esc(label) + '" title="' + esc(label) + '">' +
        '<span class="research-bar research-bar-brenda" style="--bar-height:' + (p.brenda/max*100) + '%"></span>' +
        '<span class="research-bar research-bar-catlog" style="--bar-height:' + (p.catlog/max*100) + '%"></span>' +
        (future ? '<span class="research-future-mark" aria-hidden="true">–</span>' : '') +
        '<span class="research-chart-year"><span>' + p.start + '</span><span>–' + String(p.end).slice(-2) + (partial ? '*' : '') + '</span></span></div>';
    }).join('');
    var ticks = [max,max*.75,max*.5,max*.25,0].map(function(n){return '<span>' + (n ? n/1000+'k' : '0') + '</span>';}).join('');
    var partialPeriod = periods.find(function(p){return p.n > 0 && p.n < span;});
    var note = partialPeriod ? '* Current period includes data through ' + (partialPeriod.start+partialPeriod.n-1) + '. ' : '';
    if (periods.some(function(p){return !p.n;})) note += 'Blank periods are reserved for future data. ';
    return '<figure class="research-comparison" aria-label="CatLog and BRENDA kinetic values, summed by five-year publication period">' +
      '<figcaption class="research-chart-heading"><span>Enzyme kinetic values · 5-year totals</span>' +
      '<span class="research-chart-legend"><span><i class="research-legend-brenda"></i>BRENDA</span>' +
      '<span><i class="research-legend-catlog"></i>CatLog</span></span></figcaption>' +
      '<div class="research-chart-frame"><div class="research-chart-y" aria-hidden="true">' + ticks + '</div>' +
      '<div class="research-chart-plot" style="--chart-cols:' + count + '">' + groups + '</div></div>' +
      '<div class="research-chart-note">' + esc(note + c.note) + ' ' +
      link(c.source, 'Figure 16', 'research-plain-link') + ' · ' + esc(c.asOf) + '</div></figure>';
  }
  function featureMarkup(f) {
    if (!f) return '';
    return '<section class="research-dataset-feature" aria-label="' + esc(f.title) + '">' +
      '<div class="research-feature-heading"><h4>' + esc(f.title) + '</h4><span>' + esc(f.tag) + '</span></div>' +
      '<p>' + esc(f.text) + '</p>' + chartMarkup(f.chart) + '</section>';
  }
  function featureResourcesMarkup(f) {
    if (!f) return '';
    return '<section class="research-feature-recognition" aria-label="CatLog resources"><p>' + esc(f.recognition) + '</p><div class="research-reference-links">' +
      f.links.map(function(t){return link(t.url,t.name,'research-reference-link');}).join('') + '</div></section>';
  }
  function papersMarkup(papers, tools, feature) {
    return '<div class="research-theme-papers"><h4>Selected papers</h4><ul>' +
      papers.map(paperMarkup).join('') + '</ul>' + toolsMarkup(tools) + featureResourcesMarkup(feature) + '</div>';
  }
  function projectsMarkup(projects) {
    if (!projects || !projects.length) return '';
    return '<div class="research-quantum-projects">' + projects.map(function(p) {
      return '<div class="research-quantum-project"><div class="research-project-heading"><h4>' +
        (p.url ? link(p.url, p.name, 'research-quantum-link') : esc(p.name)) + '</h4>' +
        statusMarkup(p.status) + '</div><p>' + esc(p.text) + '</p></div>';
    }).join('') + '</div>';
  }
  function themeMarkup(t) {
    var wide = t.cardType === 'feature' || t.cardType === 'wide';
    return '<article class="research-theme research-card' + (wide ? ' research-card-wide' : '') +
      (t.cardType === 'quantum' ? ' research-quantum-focus' : '') + '">' +
      '<h3>' + esc(t.title) + '</h3><div class="research-card-content"><div class="research-theme-copy"><p>' + esc(t.text) +
      '</p>' + featureMarkup(t.feature) + projectsMarkup(t.projects) +
      '</div>' + papersMarkup(t.papers, t.tools, t.feature) +
      figureMarkup(t, 'research-theme-figure') +
      (t.projects || []).map(function(p){return figureMarkup(p, 'research-theme-figure');}).join('') + '</div></article>';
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
      var res = await fetch('assets/data/research.json?v=research-figure-layout-20261225');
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