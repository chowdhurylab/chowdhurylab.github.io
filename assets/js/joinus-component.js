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
    // Polar coordinates: linear radius is total publications; angle is the
    // fraction of papers co-authored (0 degrees = first author, 90 = co-author).
    var ox=41, oy=364, extent=320;
    var maxTotal=Math.max.apply(null,phase.cells.map(function(p){return p.lead+p.co;}));
    var rough=maxTotal/4, power=Math.pow(10,Math.floor(Math.log10(Math.max(1,rough))));
    var step=Math.max(1,[1,2,3,5,10].map(function(n){return n*power;}).find(function(n){return n>=rough;}));
    var max=Math.ceil(maxTotal/step)*step;
    var unit=extent/max;
    function point(total,fraction){
      var angle=fraction*Math.PI/2, r=total*unit;
      return {x:ox+r*Math.cos(angle),y:oy-r*Math.sin(angle)};
    }
    var grid='';
    for(var n=step;n<=max;n+=step){
      var r=n*unit;
      grid+='<path d="M'+(ox+r)+' '+oy+' A'+r+' '+r+' 0 0 0 '+ox+' '+(oy-r)+'"/>'+
        '<text x="'+(ox+r)+'" y="'+(oy+28)+'" text-anchor="middle">'+n+'</text>';
    }
    grid+='<text x="'+ox+'" y="'+(oy+28)+'" text-anchor="middle">0</text>';
    [.25,.5,.75].forEach(function(fraction){
      var p=point(max,fraction);
      grid+='<line x1="'+ox+'" y1="'+oy+'" x2="'+p.x.toFixed(3)+'" y2="'+p.y.toFixed(3)+'"/>';
    });
    var sites=phase.cells.map(function(cell){
      var total=cell.lead+cell.co, p=point(total,cell.co/total);
      return {x:p.x,y:p.y,lead:cell.lead,co:cell.co,count:cell.count,
        weight:Math.sqrt(cell.count/phase.maxFrequency)};
    });
    // Larger bubbles on a larger plotting field, with a common scale so
    // area stays proportional to member count even for crowded profiles.
    var scale=24;
    sites.forEach(function(p,i){
      sites.slice(i+1).forEach(function(q){
        scale=Math.min(scale,(Math.hypot(p.x-q.x,p.y-q.y)-1.7)/(p.weight+q.weight));
      });
    });
    scale=Math.max(.1,scale);
    var bubbles=sites.map(function(p){
      var radius=scale*p.weight;
      var title=p.lead+' first-author, '+p.co+' co-author: '+p.count+(p.count===1?' member':' members');
      var inside=radius>=5.8;
      return '<g class="joinus-phase-point"><title>'+title+'</title>'+
        '<circle class="joinus-phase-bubble" cx="'+p.x.toFixed(3)+'" cy="'+p.y.toFixed(3)+'" r="'+radius.toFixed(3)+'"/>'+
        '<text class="joinus-phase-frequency '+(inside?'joinus-phase-frequency-light':'joinus-phase-frequency-outside')+
        '" x="'+(inside?p.x:p.x+radius+3).toFixed(3)+'" y="'+p.y.toFixed(3)+'" text-anchor="'+(inside?'middle':'start')+'" dominant-baseline="central">'+p.count+'</text></g>';
    }).join('');
    var accessibleCounts=sites.map(function(p){
      return p.lead+' first-author, '+p.co+' co-author: '+p.count+' members';
    }).join('; ');
    return '<figure class="joinus-phase-figure">'+
      '<svg class="joinus-phase-plot" viewBox="0 0 410 432" role="img" aria-label="Collaborative Score" aria-describedby="joinus-phase-desc">'+
      '<desc id="joinus-phase-desc">Quarter-circle polar plot. Radial distance is total publications; angle is co-authorship share, from 100% first-author at zero degrees to 100% co-author at 90 degrees. Bubble area represents member count at each exact observed coordinate. The zero-zero origin is excluded. Current and former members with publications, excluding PI. '+accessibleCounts+'.</desc>'+
      '<rect class="joinus-phase-background" width="410" height="432"/>'+
      '<g class="joinus-phase-grid">'+grid+'</g>'+
      '<path class="joinus-phase-axes" d="M'+ox+' '+(oy-extent)+'V'+oy+'H'+(ox+extent)+'"/>'+bubbles+
      '<text class="joinus-phase-label" x="12" y="'+(oy-extent/2)+'" text-anchor="middle" transform="rotate(-90 12 '+(oy-extent/2)+')">100% co-author</text>'+
      '<text class="joinus-phase-label" x="'+(ox+extent/2)+'" y="424" text-anchor="middle">100% first-author</text>'+
      '<text class="joinus-phase-label" x="'+(ox+extent/2)+'" y="408" text-anchor="middle">Total publications</text>'+
      '<text class="joinus-phase-label" x="294" y="116" text-anchor="middle">50 / 50</text>'+
      '</svg><figcaption class="joinus-phase-caption">Distance: total papers · Angle: authorship balance · Bubble area: members</figcaption></figure>';
  }

  function renderResearchStats(data, publications, members, authors, inventory) {
    var mount = document.getElementById('joinus-stats');
    if (!mount) return;
    var directory = window.LabPeople.build(members, (authors || {}).authors || []);
    var s = window.JoinUsStats.compute(publications.publications || [], directory, data.researchStats, inventory);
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
    var conferences = ((data.researchStats || {}).conferences || []).slice().sort(function(a,b){ return a.localeCompare(b,'en',{sensitivity:'base'}); }).map(function(name) {
      return '<li class="joinus-pill joinus-conference-pill">' + escapeHtml(name) + '</li>';
    }).join('');
    var conferenceSection = conferences ? '<div class="joinus-conferences"><h3 class="joinus-history-heading">Conferences we attend</h3><ul class="joinus-conference-pills">' + conferences + '</ul></div>' : '';
    mount.innerHTML = '<section class="joinus-section-block joinus-stats"><h2 class="joinus-block-title">Research productivity</h2>' +
      '<div class="joinus-history-grid"><div><h3 class="joinus-history-heading">Papers and preprints by year</h3><div class="joinus-history-chart" role="group" aria-label="Annual publication counts">' + chart +
      '</div></div><div><h3 class="joinus-history-heading">Research portfolio</h3><div class="joinus-history-chart" role="group" aria-label="Percentage of papers by research area">' + portfolio + '</div></div></div>' +
      '<div class="joinus-history-metrics"><div class="joinus-metric-pair">'+
      '<div class="joinus-metric-column"><div class="joinus-history-metric"><strong>' + s.total + '</strong><span>Research articles</span><a class="joinus-action joinus-action-secondary joinus-publications-button" href="/publications">Publications</a></div>'+
      '</div>'+
      '<div class="joinus-metric-column"><div class="joinus-history-metric"><strong>' + s.undergraduateCoauthored + '</strong><span>Papers co-authored by undergrads / REUs</span></div>'+
      '<div class="joinus-history-metric"><strong id="joinus-studio-tool-count">'+(s.undergraduateTools.count===null?'—':s.undergraduateTools.count)+'</strong><span>Databases &amp; tools built / maintained by undergrads</span>'+
      '<div class="joinus-tool-buttons"><a class="joinus-action joinus-action-secondary joinus-publications-button" href="https://agrivax.studio/pixf-tools" target="_blank" rel="noopener noreferrer">PixF.studio</a>'+
      '<a class="joinus-action joinus-action-primary joinus-publications-button" href="https://agrivax.studio/structf-tools" target="_blank" rel="noopener noreferrer">StructF.studio</a></div></div></div></div>'+
      '<div class="joinus-phase"><h3 class="joinus-history-heading">Collaborative Score</h3>' + phase + '</div>' + conferenceSection + '</div></section>';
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

  async function fetchStudioInventory(url, options) {
    try {
      var res = await fetch(url, options);
      if (res.ok === false) return null;
      var inventory = await res.json();
      return window.JoinUsStats.studioToolCount(inventory) === null ? null : inventory;
    } catch (_) { return null; }
  }

  async function refreshStudioCount() {
    // The raw main-branch snapshot can update even when a bot commit does
    // not trigger a GitHub Pages rebuild. Keep the bundled count on failure.
    var options = {cache: 'no-store'};
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      options.signal = AbortSignal.timeout(4000);
    }
    var inventory = await fetchStudioInventory('https://raw.githubusercontent.com/chowdhurylab/chowdhurylab.github.io/main/assets/data/studio-inventory.json', options);
    var count = window.JoinUsStats.studioToolCount(inventory);
    var mount = document.getElementById('joinus-studio-tool-count');
    if (count !== null && mount) mount.textContent = count;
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
        var statsData = await Promise.all(['publications','members','authors'].map(function(name) { return fetch('assets/data/' + name + '.json?v=canonical-names-20261225').then(function(r) { return r.json(); }); }).concat(fetchStudioInventory('assets/data/studio-inventory.json')));
        renderResearchStats(data, statsData[0], statsData[1], statsData[2], statsData[3]);
        await refreshStudioCount();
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
