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

  // Convex support around the observed integer coordinates. Voronoi clipping
  // gives each measured frequency its own polygon, rather than a uniform grid.
  function phaseHull(points) {
    var sorted=points.slice().sort(function(a,b){return a.x-b.x || a.y-b.y;});
    function cross(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
    function half(list){
      var out=[];
      list.forEach(function(p){
        while(out.length>1 && cross(out[out.length-2],out[out.length-1],p)<=0) out.pop();
        out.push(p);
      });
      return out;
    }
    var lo=half(sorted), hi=half(sorted.slice().reverse());
    return lo.slice(0,-1).concat(hi.slice(0,-1));
  }

  function clipPhasePolygon(poly,a,b,c) {
    var result=[];
    if(!poly.length) return result;
    var prev=poly[poly.length-1], dp=a*prev.x+b*prev.y-c;
    poly.forEach(function(p){
      var d=a*p.x+b*p.y-c;
      if((dp<=0)!==(d<=0)){
        var t=dp/(dp-d);
        result.push({x:prev.x+t*(p.x-prev.x),y:prev.y+t*(p.y-prev.y)});
      }
      if(d<=0) result.push(p);
      prev=p; dp=d;
    });
    return result;
  }

  function renderCollaborationPhase(phase) {
    if (!phase.cells.length) return '<p class="joinus-history-note">No authorship data available yet.</p>';
    // Fixed landscape dimensions; only the scales change when data exceed the bounds.
    var left=48, right=468, top=10, bottom=166;
    var sx=(right-left)/phase.xMax, sy=(bottom-top)/phase.yMax;
    var px=function(n){return left+n*sx;}, py=function(n){return bottom-n*sy;};
    function ticks(max) {
      // Sparse, round tick labels, always including zero and the exact upper limit.
      var rough=max/3, power=Math.pow(10,Math.floor(Math.log10(Math.max(1,rough))));
      var step=[1,2,5,10].map(function(n){return n*power;}).find(function(n){return n>=rough;});
      step=Math.max(1,step);
      var values=[0];
      for(var i=step;i<max;i+=step) if(max-i>=step*.55) values.push(i);
      values.push(max); return values;
    }
    var grid=ticks(phase.xMax).map(function(n){
      return '<line x1="'+px(n)+'" y1="'+top+'" x2="'+px(n)+'" y2="'+bottom+'"/>'+
        '<text x="'+px(n)+'" y="'+(bottom+16)+'" text-anchor="middle">'+n+'</text>';
    }).join('')+ticks(phase.yMax).map(function(n){
      return '<line x1="'+left+'" y1="'+py(n)+'" x2="'+right+'" y2="'+py(n)+'"/>'+
        '<text x="'+(left-8)+'" y="'+(py(n)+3)+'" text-anchor="end">'+n+'</text>';
    }).join('');
    var sites=phase.cells.map(function(cell){
      return {x:px(cell.lead),y:py(cell.co),lead:cell.lead,co:cell.co,count:cell.count};
    });
    var pad=Math.min(6,sx*.3,sy*.35), extended=[];
    sites.forEach(function(p){
      [-pad,pad].forEach(function(dx){
        [-pad,pad].forEach(function(dy){
          extended.push({x:Math.max(left,Math.min(right,p.x+dx)),y:Math.max(top,Math.min(bottom,p.y+dy))});
        });
      });
    });
    var hull=phaseHull(extended);
    function pointsAttr(poly){return poly.map(function(p){return p.x.toFixed(2)+','+p.y.toFixed(2);}).join(' ');}
    // Opaque white-to-blue ramp; square-root scaling lifts rare locations
    // without changing their ordering. Zero is white; highest frequency is #007FFF.
    function frequencyColor(n){
      var t=Math.sqrt(n/phase.maxFrequency);
      return 'rgb('+Math.round(255*(1-t))+','+Math.round(255-128*t)+',255)';
    }
    function centroid(poly, fallback) {
      var area2=0, cx=0, cy=0;
      for(var i=0;i<poly.length;i++){
        var a=poly[i], b=poly[(i+1)%poly.length], cross=a.x*b.y-b.x*a.y;
        area2+=cross; cx+=(a.x+b.x)*cross; cy+=(a.y+b.y)*cross;
      }
      return Math.abs(area2)>1e-7 ? {x:cx/(3*area2),y:cy/(3*area2)} : fallback;
    }
    var labels=[];
    var polygons=sites.map(function(p){
      var poly=hull.slice();
      sites.forEach(function(q){
        if(p===q || !poly.length) return;
        poly=clipPhasePolygon(poly,2*(q.x-p.x),2*(q.y-p.y),q.x*q.x+q.y*q.y-p.x*p.x-p.y*p.y);
      });
      var center=centroid(poly,p);
      var dark=Math.sqrt(p.count/phase.maxFrequency)>=.9;
      labels.push('<text class="joinus-phase-frequency '+(dark?'joinus-phase-frequency-light':'joinus-phase-frequency-blue')+
        '" x="'+center.x.toFixed(2)+'" y="'+center.y.toFixed(2)+'" text-anchor="middle" dominant-baseline="central">'+p.count+'</text>');
      return '<polygon class="joinus-phase-region" points="'+pointsAttr(poly)+'" fill="'+frequencyColor(p.count)+'"/>';
    }).join('');
    var accessibleCounts=sites.map(function(p){
      return p.lead+' first-author, '+p.co+' co-author: '+p.count+' members';
    }).join('; ');
    return '<figure class="joinus-phase-figure">'+
      '<svg class="joinus-phase-plot" viewBox="0 0 480 205" role="img" aria-label="Collaborative Score" aria-describedby="joinus-phase-desc">'+
      '<desc id="joinus-phase-desc">First-author papers, 0 to '+phase.xMax+'; co-author papers, 0 to '+phase.yMax+'. The zero-zero origin is excluded. Opaque white-to-blue shading uses square-root-scaled frequency at the nearest observed location. Current and former members with publications, excluding PI. '+accessibleCounts+'.</desc>'+
      '<defs><clipPath id="joinus-phase-bounds"><rect x="'+left+'" y="'+top+'" width="'+(right-left)+'" height="'+(bottom-top)+'"/></clipPath></defs>'+
      '<rect class="joinus-phase-background" x="'+left+'" y="'+top+'" width="'+(right-left)+'" height="'+(bottom-top)+'"/>'+
      '<g class="joinus-phase-grid">'+grid+'</g>'+
      '<g clip-path="url(#joinus-phase-bounds)">'+polygons+'<polygon class="joinus-phase-outline" points="'+pointsAttr(hull)+'"/></g>'+
      '<path class="joinus-phase-axes" d="M'+left+' '+top+'V'+bottom+'H'+right+'"/>'+labels.join('')+
      '<text class="joinus-phase-label" x="'+((left+right)/2)+'" y="201" text-anchor="middle">First-author papers</text>'+
      '<text class="joinus-phase-label" x="0" y="0" text-anchor="middle" transform="translate(12 '+((top+bottom)/2)+') rotate(-90)">Co-author papers</text>'+
      '</svg></figure>';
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
