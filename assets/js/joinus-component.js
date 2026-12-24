(function () {
  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderBodyWithLinks(text, links) {
    var html = escapeHtml(text || '');
    Object.keys(links || {}).forEach(function (key) {
      var item = links[key];
      var token = '{' + key + '}';
      var anchor = '<a href="' + escapeHtml(item.href) + '"' +
        (item.href.indexOf('mailto:') === 0 ? '' : ' target="_blank" rel="noopener noreferrer"') +
        '><b>' + escapeHtml(item.label) + '</b></a>';
      html = html.replace(token, anchor);
    });
    return html;
  }

  function renderHero(data) {
    var mount = document.getElementById('joinus-hero');
    if (!mount) return;

    var hero = (data && data.hero) || {};
    var intro = (hero.intro || []).map(function (paragraph) {
      return '<p class="joinus-intro-paragraph">' + escapeHtml(paragraph) + '</p>';
    }).join('');

    var actions = (hero.actions || []).map(function (action) {
      var isExternal = (action.href || '').indexOf('mailto:') !== 0 && (action.href || '').indexOf('http') === 0;
      return '<a class="joinus-action joinus-action-' + escapeHtml(action.variant || 'secondary') + '" href="' + escapeHtml(action.href || '#') + '"' +
        (isExternal ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + escapeHtml(action.label || 'Learn more') + '</a>';
    }).join('');

    mount.innerHTML = '' +
      '<div class="joinus-hero-panel">' +
      '  <h2 class="joinus-section-title">' + escapeHtml(hero.heading || '') + '</h2>' +
      '  <div class="joinus-intro">' + (hero.lead ? '<p class="joinus-lead"><strong>' + escapeHtml(hero.lead) + '</strong></p>' : '') + intro + '</div>' +
      '  <div class="joinus-actions">' + actions + '</div>' +
      '</div>';
  }

  function renderResearchStats(data, publications, members, authors) {
    var mount = document.getElementById('joinus-stats');
    if (!mount) return;
    var directory = window.LabPeople.build(members, (authors || {}).authors || []);
    var s = window.JoinUsStats.compute(publications.publications || [], directory, data.researchStats);
    if (!s.total) { mount.innerHTML = '<p class="joinus-empty">Research metrics are not available yet.</p>'; return; }
    var number = function (n) { return Number(n).toFixed(1); };
    var pct = function (n, total) { return total ? Math.round(n / total * 100) + '%' : '—'; };
    var bar = function (label, n, total) {
      return '<div class="joinus-stat-bar"><span>' + escapeHtml(label) + '</span><span class="joinus-stat-bar-track"><span style="width:' + (total ? n / total * 100 : 0) + '%"></span></span><span>' + escapeHtml(String(n)) + ' · ' + pct(n,total) + '</span></div>';
    };
    var tile = function (title, body) {
      return '<article class="joinus-stat"><h3>' + escapeHtml(title) + '</h3>' + body + '</article>';
    };
    var figure = function (value, caption) {
      return '<strong class="joinus-stat-value">' + escapeHtml(String(value)) + '</strong><p class="joinus-stat-caption">' + escapeHtml(caption) + '</p>';
    };
    var annual = s.annual.map(function(row) { return '<span>' + row.year + ' <b>' + row.count + '</b></span>'; }).join('');
    var cohorts = '<table class="joinus-stat-table"><thead><tr><th scope="col">Role (n)</th><th scope="col">Median</th><th scope="col">σ</th><th scope="col">Co-auth. μ</th></tr></thead><tbody>' +
      s.cohorts.map(function(row) { return '<tr><th scope="row">' + escapeHtml(row.label) + ' (' + row.n + ')</th><td>' + (row.n ? number(row.median) : '—') + '</td><td>' + (row.n ? number(row.sd) : '—') + '</td><td>' + (row.n ? number(row.meanCo) : '—') + '</td></tr>'; }).join('') + '</tbody></table>';
    var modes = bar('Experiment-backed',s.modes.experiment,s.portfolioTotal) + bar('Model / tool-led',s.modes.model,s.portfolioTotal) +
      (s.modes.unclassified ? bar('Awaiting review',s.modes.unclassified,s.portfolioTotal) : '');
    var topics = Object.keys(s.topics).sort(function(a,b) { return s.topics[b]-s.topics[a]; }).map(function(topic) { return bar(topic,s.topics[topic],s.portfolioTotal); }).join('');
    var modeNames = {experiment:'Experiment-backed',model:'Model / tool-led',unclassified:'Awaiting review'};
    var evidence = s.evidence.map(function(paper) {
      return '<li><a href="' + escapeHtml(paper.link) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(paper.title) + '</a> — ' + escapeHtml(modeNames[paper.mode]) + ' · ' + escapeHtml(paper.topic) + ': ' + escapeHtml(paper.note) + '</li>';
    }).join('');
    mount.innerHTML = '<section class="joinus-section-block joinus-stats"><h2 class="joinus-block-title">Research opportunities in numbers</h2>' +
      '<p class="joinus-stat-intro">From our <a href="publications.html">publication archive</a> and <a href="members.html">Research Stats</a> — ' + s.year + ' latest listed year.</p><div class="joinus-stats-grid">' +
      tile('Annual research output',figure(s.total,s.year + ' listed papers / preprints') + '<p class="joinus-stat-caption">' + s.journalPapers + ' journal-listed · ' + s.preprints + ' preprints</p><div class="joinus-year-counts">' + annual + '</div>' + (s.annual.length > 1 ? '<p class="joinus-stat-caption">Prior years: median ' + number(s.priorMedian) + ' · σ ' + number(s.priorSD) + '</p>' : '')) +
      tile('Papers per current trainee · ' + s.year,cohorts + '<p class="joinus-stat-caption">Co-auth. μ = mean non-first-author papers.</p>') +
      tile('Co-authorship index · ' + s.year,figure(number(s.meanCo),'mean non-first-author papers per current trainee') + '<p class="joinus-stat-caption">Median ' + number(s.medianCo) + ' · n = ' + s.trainees + '</p>') +
      tile('Team science · ' + s.year,figure(pct(s.multi,s.total),s.multi + ' of ' + s.total + ' outputs with ≥2 non-PI lab authors') + '<p class="joinus-stat-caption">' + s.first + ' outputs with a non-PI lab member listed first (including alumni).</p>') +
      tile('Research modes · ' + s.portfolioYear,modes) +
      tile('Research portfolio · ' + s.portfolioYear,topics) +
      '</div><details class="joinus-stat-method"><summary>How these numbers are calculated</summary>' +
      '<p>Unique article and review titles from 2023 onward (first full calendar year of the lab); includes preprints and excludes patents. Preprints are identified by their server name as listed in the archive. Latest year is a year-to-date archive snapshot. Annual median and population standard deviation (σ) use preceding listed calendar years. Role groups use the current membership roster, include zero-paper members, and are not adjusted for appointment duration. First authorship follows recorded author order (co-first authorship is not encoded). Co-authorship means a listed paper on which the member is not the first author. Team science includes current members and alumni, excludes the PI.</p>' +
      '<p>Research mode and portfolio use a manually reviewed classification of ' + s.portfolioYear + ' outputs. Experiment-backed means study-reported measurements, including collaborator experiments; model / tool-led identifies the remaining reviewed computation, model or resource-led studies, which may use previously measured data. Each paper has one primary topic. Percentages are rounded; new records without tags are shown as unclassified.</p>' +
      '<ul class="joinus-stat-evidence">' + evidence + '</ul></details></section>';
  }

  function renderResearchPreview(data) {
    var mount = document.getElementById('joinus-research-preview');
    if (!mount) return;

    var section = (data && data.researchPreview) || {};
    var items = section.items || [];
    if (!items.length) {
      mount.innerHTML = '';
      return;
    }

    mount.innerHTML = '' +
      '<div class="joinus-section-block joinus-section-block-accent">' +
      '  <h2 class="joinus-block-title">' + escapeHtml(section.title || 'What you could work on') + '</h2>' +
      '  <div class="joinus-pill-grid">' +
      items.map(function (item) {
        return '<span class="joinus-pill">' + escapeHtml(item) + '</span>';
      }).join('') +
      '  </div>' +
      '</div>';
  }

  function renderOpportunities(data) {
    var mount = document.getElementById('joinus-opportunities');
    if (!mount) return;

    var opportunities = (data && data.opportunities) || [];
    if (!opportunities.length) {
      mount.innerHTML = '<p class="joinus-empty">No openings listed yet.</p>';
      return;
    }

    mount.innerHTML = '' +
      '<div class="joinus-section-block">' +
      '  <h2 class="joinus-block-title">Open pathways</h2>' +
      '  <div class="joinus-grid">' + opportunities.map(function (item) {
        return '' +
          '<article class="joinus-card">' +
          '  <div class="joinus-card-top">' +
          '    <span class="joinus-card-tag">' + escapeHtml(item.tag || '') + '</span>' +
          '    <h3 class="joinus-card-title">' + escapeHtml(item.title || '') + '</h3>' +
          '  </div>' +
          '  <p class="joinus-card-summary">' + escapeHtml(item.summary || '') + '</p>' +
          '  <p>' + renderBodyWithLinks(item.body || '', item.links || {}) + '</p>' +
          '</article>';
      }).join('') + '</div>' +
      '</div>';
  }

  function renderApply(data) {
    var mount = document.getElementById('joinus-apply');
    if (!mount) return;

    var section = (data && data.apply) || {};
    var steps = section.steps || [];
    if (!steps.length) {
      mount.innerHTML = '';
      return;
    }

    mount.innerHTML = '' +
      '<div class="joinus-section-block joinus-apply-block">' +
      '  <div class="joinus-apply-copy">' +
      '    <h2 class="joinus-block-title">' + escapeHtml(section.title || 'How to apply') + '</h2>' +
      '    <ol class="joinus-apply-steps">' +
      steps.map(function (step) {
        return '<li>' + escapeHtml(step) + '</li>';
      }).join('') +
      '    </ol>' +
      '  </div>' +
      '  <div class="joinus-apply-card">' +
      '    <p class="joinus-apply-label">Primary contact</p>' +
      '    <a class="joinus-apply-email" href="mailto:' + escapeHtml(section.email || '') + '">' + escapeHtml(section.email || '') + '</a>' +
      '    <p class="joinus-apply-note">A short, thoughtful note plus your CV is a great place to start.</p>' +
      '  </div>' +
      '</div>';
  }

  async function loadJoinUs() {
    var heroMount = document.getElementById('joinus-hero');
    var statsMount = document.getElementById('joinus-stats');
    var previewMount = document.getElementById('joinus-research-preview');
    var opportunitiesMount = document.getElementById('joinus-opportunities');
    var applyMount = document.getElementById('joinus-apply');
    if (!heroMount || !statsMount || !previewMount || !opportunitiesMount || !applyMount) return;

    try {
      var res = await fetch('assets/data/joinus.json');
      var data = await res.json();
      renderHero(data);
      renderResearchPreview(data);
      renderOpportunities(data);
      renderApply(data);
      try {
        var statsData = await Promise.all(['publications','members','authors'].map(function(name) { return fetch('assets/data/' + name + '.json').then(function(r) { return r.json(); }); }));
        renderResearchStats(data, statsData[0], statsData[1], statsData[2]);
      } catch (statsError) {
        console.error('Join Us stats load error:', statsError);
        statsMount.innerHTML = '<p class="joinus-empty">Research metrics are temporarily unavailable.</p>';
      }
    } catch (err) {
      console.error('Join Us load error:', err);
      heroMount.innerHTML = '<p class="joinus-empty">Could not load Join Us overview.</p>';
      statsMount.innerHTML = '';
      previewMount.innerHTML = '';
      opportunitiesMount.innerHTML = '<p class="joinus-empty">Could not load opportunities.</p>';
      applyMount.innerHTML = '';
    }
  }

  document.addEventListener('DOMContentLoaded', loadJoinUs);
})();
