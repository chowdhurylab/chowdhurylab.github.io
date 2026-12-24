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

  function renderCollaborationPhase(phase) {
    if (!phase.cells.length) return '<p class="joinus-history-note">No authorship data available yet.</p>';
    var left=48, right=400, top=12, bottom=302;
    var sx=(right-left)/(phase.xMax+1), sy=(bottom-top)/(phase.yMax+1);
    var px=function(n){return left+(n+.5)*sx;}, py=function(n){return bottom-(n+.5)*sy;};
    function ticks(max) {
      var step=Math.max(1,Math.ceil(max/8)), values=[0];
      for(var i=step;i<max;i+=step) if(max-i>=step*.65) values.push(i);
      values.push(max);
      return values;
    }
    var grid=Array.from({length:phase.xMax+2},function(_,i){
      var x=left+i*sx; return '<line x1="'+x+'" y1="'+top+'" x2="'+x+'" y2="'+bottom+'"/>';
    }).join('')+Array.from({length:phase.yMax+2},function(_,i){
      var y=bottom-i*sy; return '<line x1="'+left+'" y1="'+y+'" x2="'+right+'" y2="'+y+'"/>';
    }).join('')+ticks(phase.xMax).map(function(n){
      return '<text x="'+px(n)+'" y="'+(bottom+17)+'" text-anchor="middle">'+n+'</text>';
    }).join('')+ticks(phase.yMax).map(function(n){
      return '<text x="'+(left-8)+'" y="'+(py(n)+4)+'" text-anchor="end">'+n+'</text>';
    }).join('');
    var cells=phase.cells.map(function(cell){
      return '<rect class="joinus-phase-cell" x="'+(left+cell.lead*sx)+'" y="'+(bottom-(cell.co+1)*sy)+'" width="'+sx+'" height="'+sy+'" fill-opacity="'+(cell.count/phase.maxFrequency)+'">'+
        '<title>'+cell.lead+' first-author, '+cell.co+' co-author: '+cell.count+' '+(cell.count===1?'member':'members')+'</title></rect>';
    }).join('');
    var legendValues=Array.from(new Set([1,Math.ceil(phase.maxFrequency/2),phase.maxFrequency]));
    var legend=legendValues.map(function(n){
      return '<span><i aria-hidden="true" style="opacity:'+(n/phase.maxFrequency)+'"></i>'+n+'</span>';
    }).join('');
    return '<figure class="joinus-phase-figure">'+
      '<svg class="joinus-phase-plot" viewBox="0 0 412 347" role="img" aria-labelledby="joinus-phase-title joinus-phase-desc">'+
      '<title id="joinus-phase-title">Collaborative authorship heatmap</title>'+
      '<desc id="joinus-phase-desc">First-author papers, 0 to '+phase.xMax+'; co-author papers, 0 to '+phase.yMax+'. Blue opacity represents members per cell. Current members and alumni with at least one publication are included, including the PI.</desc>'+
      '<g class="joinus-phase-grid">'+grid+'</g>'+cells+
      '<rect class="joinus-phase-axes" x="'+left+'" y="'+top+'" width="'+(right-left)+'" height="'+(bottom-top)+'"/>'+
      '<text class="joinus-phase-label" x="'+((left+right)/2)+'" y="342" text-anchor="middle">First-author papers</text>'+
      '<text class="joinus-phase-label" x="0" y="0" text-anchor="middle" transform="translate(12 '+((top+bottom)/2)+') rotate(-90)">Co-author papers</text>'+
      '</svg><figcaption class="joinus-phase-legend">Members per cell '+legend+'</figcaption></figure>';
  }

  function renderResearchStats(data, publications, members, authors) {
    var mount = document.getElementById('joinus-stats');
    if (!mount) return;
    var directory = window.LabPeople.build(members, (authors || {}).authors || []);
    var s = window.JoinUsStats.compute(publications.publications || [], directory, data.researchStats);
    if (!s.total) { mount.innerHTML = '<p class="joinus-empty">Research metrics are not available yet.</p>'; return; }
    var max = Math.max.apply(null, [1].concat(s.annual.map(function(row){return row.count;})));
    var chart = s.annual.map(function(row){
      return '<div class="joinus-history-row"><span>' + row.year + '</span><span class="joinus-history-track" aria-hidden="true"><span style="width:' + (row.count/max*100) + '%"></span></span><strong>' + row.count + '</strong></div>';
    }).join('');
    var portfolio = Object.keys(s.topics).sort(function(a,b){return s.topics[b]-s.topics[a];}).map(function(topic){
      var percent = 100*s.topics[topic]/s.total;
      return '<div class="joinus-portfolio-row"><span>' + escapeHtml(topic) + '</span><span class="joinus-history-track" aria-hidden="true"><span style="width:' + percent + '%"></span></span><strong>' + Math.round(percent) + '%</strong></div>';
    }).join('');
    var phase = renderCollaborationPhase(s.collaborationPhase);
    mount.innerHTML = '<section class="joinus-section-block joinus-stats"><h2 class="joinus-block-title">Research productivity</h2>' +
      '<div class="joinus-history-grid"><div><h3 class="joinus-history-heading">Papers and preprints by year</h3><div class="joinus-history-chart" role="group" aria-label="Annual publication counts">' + chart +
      '</div></div><div><h3 class="joinus-history-heading">Research portfolio</h3><div class="joinus-history-chart" role="group" aria-label="Percentage of papers by research area">' + portfolio + '</div></div></div>' +
      '<div class="joinus-history-metrics"><div class="joinus-history-metric"><strong>' + s.total + '</strong><span>Research articles</span><a class="joinus-action joinus-action-secondary joinus-publications-button" href="/publications">Publications</a></div>' +
      '<div class="joinus-history-metric"><strong>' + s.undergraduateCoauthored + '</strong><span>Papers co-authored by undergrads / REUs</span></div>' +
      '<div class="joinus-phase"><h3 class="joinus-history-heading">Collaborative index</h3>' + phase + '</div></div></section>';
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
