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
  function toolsMarkup(items) {
    if (!items || !items.length) return '';
    return '<div class="research-tool-list" aria-label="Projects and tools">' + items.map(function (tool) {
      return tool.url ? link(tool.url, tool.name, 'research-project-pill') :
        '<span class="research-project-pill research-project-label">' + esc(tool.name) + '</span>';
    }).join('') + '</div>';
  }
  function themeMarkup(t) {
    var media = t.image ? '<figure class="research-theme-figure"><img src="' + esc(t.image) +
      '" alt="' + esc(t.alt) + '" loading="lazy" decoding="async">' +
      (t.credit ? '<figcaption>' + esc(t.credit) + '</figcaption>' : '') + '</figure>' : '';
    return '<article class="research-theme' + (media ? '' : ' research-theme-no-image') + '">' +
      media + '<div class="research-theme-copy"><h3>' + esc(t.title) + '</h3><p>' + esc(t.text) +
      '</p>' + toolsMarkup(t.tools) + '</div><div class="research-theme-papers">' +
      '<h4>Selected papers</h4><ul>' + t.papers.map(paperMarkup).join('') + '</ul></div></article>';
  }
  function groupMarkup(g) {
    return '<section class="research-suite research-suite-' + (g.accent === 'blue' ? 'blue' : 'orange') +
      '" aria-label="' + esc(g.name) + '"><div class="research-suite-heading"><h2>' +
      link(g.url, g.name, 'research-suite-link') + '</h2><p>' + esc(g.subtitle) +
      '</p></div><div class="research-theme-list">' + g.themes.map(themeMarkup).join('') + '</div></section>';
  }
  async function loadResearch() {
    var intro = document.getElementById('research-intro');
    var areas = document.getElementById('research-areas');
    if (!intro || !areas) return;
    try {
      var res = await fetch('assets/data/research.json?v=four-themes-20261224');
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