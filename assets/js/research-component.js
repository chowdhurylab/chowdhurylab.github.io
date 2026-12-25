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
    return '<div class="research-tool-list" aria-label="Projects and tools">' + items.map(function (tool) {
      var label = tool.name + (tool.status ? ' · ' + tool.status : '');
      return tool.url ? link(tool.url, label, 'research-project-pill') :
        '<span class="research-project-pill research-project-label">' + esc(label) + '</span>';
    }).join('') + '</div>';
  }
  function figureMarkup(t, cls) {
    if (!t.image) return '';
    var img = '<img src="' + esc(t.image) + '" alt="' + esc(t.alt) + '" loading="lazy" decoding="async">';
    if (t.imageLink) img = '<a class="research-figure-link" href="' + esc(t.imageLink) + '" target="_blank" rel="noopener noreferrer">' + img + '</a>';
    return '<figure class="' + cls + '">' + img +
      (t.credit ? '<figcaption>' + esc(t.credit) + '</figcaption>' : '') + '</figure>';
  }
  function featureMarkup(f) {
    if (!f) return '';
    return '<section class="research-dataset-feature" aria-label="' + esc(f.title) + '">' +
      '<div class="research-feature-heading"><h4>' + esc(f.title) + '</h4><span>' + esc(f.tag) + '</span></div>' +
      '<p>' + esc(f.text) + '</p>' + figureMarkup(f, 'research-dataset-figure') +
      '<div class="research-feature-recognition"><p>' + esc(f.recognition) + '</p>' + toolsMarkup(f.links) + '</div></section>';
  }
  function papersMarkup(papers) {
    return '<div class="research-theme-papers"><h4>Selected papers</h4><ul>' +
      papers.map(paperMarkup).join('') + '</ul></div>';
  }
  function focusMarkup(f) {
    if (!f) return '';
    return '<section class="research-quantum-focus" aria-label="' + esc(f.title) + '"><div class="research-theme-copy">' +
      '<h3>' + esc(f.title) + '</h3><p>' + esc(f.text) + '</p>' +
      '<div class="research-quantum-projects">' + f.projects.map(function(p) {
        return '<div class="research-quantum-project"><div class="research-project-heading"><h4>' +
          (p.url ? link(p.url, p.name, 'research-quantum-link') : esc(p.name)) + '</h4>' +
          statusMarkup(p.status) + '</div><p>' + esc(p.text) + '</p>' +
          figureMarkup(p, 'research-theme-figure') + '</div>';
      }).join('') + '</div></div>' + papersMarkup(f.papers) + '</section>';
  }
  function themeMarkup(t) {
    return '<article class="research-theme' + (t.image ? '' : ' research-theme-no-image') + '">' +
      '<div class="research-theme-copy"><h3>' + esc(t.title) + '</h3><p>' + esc(t.text) +
      '</p>' + toolsMarkup(t.tools) + featureMarkup(t.feature) +
      figureMarkup(t, 'research-theme-figure') + '</div>' + papersMarkup(t.papers) + '</article>' + focusMarkup(t.focus);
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
      var res = await fetch('assets/data/research.json?v=editorial-20261224');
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