/*
  Latest in Lab panel extracted from navbar-component.js
*/
(function () {
  var latestLoaded = false;
  var latestData = null;
  var activeFilter = 'all';
  var featured = [], featureIndex = 0, featureTimer = null, featurePaused = false;
  var panelOpen = false, loading = false;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var pixelArt = {
    publication: ['0111111000','0100001100','0100001010','0100001110','0100000010','0111110010','0100000010','0111100010','0100000010','0111111110'],
    software: ['0000000000','1111111111','1000000001','1010000001','1001000001','1010011101','1000000001','1111111111','0001100000','0011110000']
  };
  function escapeHtml(value) {
    return String(value || '').replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  function safeLink(value) {
    var url = String(value || '');
    return /^https?:\/\/[^\s\\]+$/i.test(url) || /^\/(?!\/)[^\s\\]*$/.test(url) ? url : '';
  }
  function featureItems(publications, updates) {
    var articles = ((publications || {}).publications || []).filter(function(p) {
      return /^(Article|Review Article)$/i.test(p.articleType || '') && p.title && safeLink(p.link);
    }).sort(function(a,b){return Number(b.year)-Number(a.year);});
    var software = ((updates || {}).softwareReleases || []).filter(function(p){
      return p.title && safeLink(p.link);
    }).sort(function(a,b){return String(b.added || '').localeCompare(String(a.added || ''));});
    var result = [];
    if (articles.length) {
      var p = articles[0];
      result.push({type:'publication',label:'Latest publication',title:p.title,journal:p.journal,year:p.year,link:p.link});
    }
    if (software.length) {
      var s = software[0];
      result.push({type:'software',label:'Latest software',title:s.title,meta:s.description,link:s.link});
    }
    return result;
  }
  function featurePixels(type) {
    return '<span class="latest-feature-pixels" aria-hidden="true">' +
      pixelArt[type].join('').split('').map(function(pixel){
        return '<i class="' + (pixel==='1'?'pixel-on':'pixel-off') + '"></i>';
      }).join('') + '</span>';
  }
  function renderFeature(announce) {
    var mount = document.getElementById('latest-feature-slide');
    var controls = document.getElementById('latest-feature-controls');
    var progress = document.getElementById('latest-feature-progress');
    if (!mount || !controls || !progress) return;
    controls.hidden = featured.length < 2;
    if (!featured.length) {
      mount.textContent = 'No featured updates yet.';
      return;
    }
    var item = featured[featureIndex];
    mount.setAttribute('aria-live',announce?'polite':'off');
    var meta = item.type === 'publication'
      ? (item.journal ? '<span class="latest-feature-journal">' + escapeHtml(item.journal) + '</span>' : '') +
        (item.journal && item.year ? ' · ' : '') + (item.year ? '<span class="latest-feature-year">' + escapeHtml(item.year) + '</span>' : '')
      : escapeHtml(item.meta);
    mount.innerHTML = '<a class="latest-feature-card" href="' + escapeHtml(safeLink(item.link)) + '"' +
      (/^https?:/i.test(item.link)?' target="_blank" rel="noopener noreferrer"':'') + '>' +
      featurePixels(item.type) + '<span class="latest-feature-copy"><span class="latest-feature-label">' +
      escapeHtml(item.label) + '</span><span class="latest-feature-title">' + escapeHtml(item.title) +
      '</span><span class="latest-feature-meta">' + meta + ' <span aria-hidden="true">↗</span></span></span></a>';
    progress.innerHTML = featured.map(function(_,i){
      return '<span class="' + (i===featureIndex?'is-current':'') + '"></span>';
    }).join('');
  }
  function stopFeatureTimer() {
    if (featureTimer !== null) window.clearInterval(featureTimer);
    featureTimer = null;
  }
  function startFeatureTimer() {
    stopFeatureTimer();
    if (!panelOpen || featurePaused || reducedMotion.matches || featured.length < 2) return;
    featureTimer = window.setInterval(function(){
      var feature = document.getElementById('latest-feature');
      if (!feature || feature.matches(':hover') || feature.contains(document.activeElement) || document.hidden) return;
      featureIndex = (featureIndex + 1) % featured.length;
      renderFeature(false);
    }, 2000);
  }
  function changeFeature(direction) {
    if (featured.length < 2) return;
    featureIndex = (featureIndex + direction + featured.length) % featured.length;
    renderFeature(true);
    startFeatureTimer();
  }


  function inferCategory(item) {
    if (item && item.category) return String(item.category).toLowerCase();

    var icon = (item && item.icon) || '';
    if (icon.indexOf('fa-user-plus') !== -1) return 'members';

    var text = ((item && item.text) || '').toLowerCase();
    var publicationHints = ['now out in', 'published', 'publication', 'journal', 'cell systems'];
    for (var i = 0; i < publicationHints.length; i++) {
      if (text.indexOf(publicationHints[i]) !== -1) return 'publications';
    }

    return 'achievements';
  }

  function getFilteredItems(items, filter) {
    if (filter === 'all') return items;
    return items.filter(function (item) {
      return inferCategory(item) === filter;
    });
  }

  function renderLatestList(data) {
    var container = document.getElementById('latest-lab-list');
    if (!container) return;
    var items = (data && data.latestInLab) || [];
    var filtered = getFilteredItems(items, activeFilter);

    if (!items.length) {
      container.innerHTML = '<p>No updates found.</p>';
      return;
    }

    if (!filtered.length) {
      container.innerHTML = '<p>No updates in this filter yet.</p>';
      return;
    }

    stopCurrentAudio();

    container.innerHTML = filtered
      .map(function (item, index) {
        var link = item.link && item.linkText ? ' <a href="' + item.link + '" target="_blank" rel="noopener noreferrer">' + item.linkText + '</a>' : '';
        var media = item.media && item.media.url
          ? renderAudioControl(item.media, index)
          : '';
        var icon = item.icon && !media ? ' <span class="latest-lab-icon icon fa solid ' + item.icon + '" aria-hidden="true"></span>' : '';
        var image = item.image
          ? '<div class="latest-lab-image-wrap"><img class="latest-lab-image" src="' + item.image + '" alt="Latest in Lab update image" loading="lazy"></div>'
          : '';
        return '<article class="latest-lab-row"><div class="latest-lab-date">' + (item.date || '') + '</div><div class="latest-lab-text">' + (item.text || '') + link + media + icon + '</div>' + image + '</article>';
      })
      .join('');

    if (window.InlineAudioControl) window.InlineAudioControl.init(container);
  }

  function renderAudioControl(media, index) {
    if (!window.InlineAudioControl) return '';
    return window.InlineAudioControl.render({
      id: 'latest-lab-audio-' + index,
      label: media.label || 'Play media',
      src: media.url
    });
  }

  function stopCurrentAudio() {
    if (window.InlineAudioControl) window.InlineAudioControl.stopCurrent();
  }

  function setActiveFilter(filter) {
    activeFilter = filter || 'all';

    var buttons = document.querySelectorAll('.latest-lab-filter');
    buttons.forEach(function (btn) {
      var isActive = btn.getAttribute('data-filter') === activeFilter;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    if (latestData) renderLatestList(latestData);
  }

  async function loadLatest() {
    if (latestLoaded || loading) return;
    loading = true;
    function loadJson(path) {
      return fetch(path).then(function(r){
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
    }
    var results = await Promise.allSettled([
      loadJson('assets/data/latest.json'),
      loadJson('assets/data/publications.json')
    ]);
    if (results[0].status === 'fulfilled') {
      latestData = results[0].value;
      renderLatestList(latestData);
    } else {
      var c = document.getElementById('latest-lab-list');
      if (c) c.innerHTML = '<p>Could not load updates.</p>';
      console.error('Latest in Lab load error:', results[0].reason);
    }
    featured = featureItems(results[1].status === 'fulfilled' ? results[1].value : null,latestData);
    featureIndex = 0;
    renderFeature(false);
    latestLoaded = results.every(function(r){return r.status==='fulfilled';});
    loading = false;
    startFeatureTimer();
  }

  function setPanelOpen(open) {
    var panel = document.getElementById('latest-lab-panel');
    var toggle = document.getElementById('latest-lab-toggle');
    if (!panel || !toggle) return;

    panel.classList.toggle('is-collapsed', !open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    panelOpen = open;
    if (!open) { stopCurrentAudio(); stopFeatureTimer(); }
    if (open) { loadLatest(); startFeatureTimer(); }

  }

  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', startFeatureTimer);
  document.addEventListener('keydown', function(event){
    if (event.key === 'Escape' && panelOpen) {
      setPanelOpen(false);
      var toggle = document.getElementById('latest-lab-toggle');
      if (toggle) toggle.focus();
    }
  });

  document.addEventListener('click', function (event) {
    if (event.target.closest('#latest-lab-toggle')) {
      var panel = document.getElementById('latest-lab-panel');
      var willOpen = panel && panel.classList.contains('is-collapsed');
      setPanelOpen(!!willOpen);
      return;
    }

    if (event.target.closest('#latest-lab-close')) {
      setPanelOpen(false);
      return;
    }

    var featureBtn = event.target.closest('[data-feature]');
    if (featureBtn && featureBtn.closest('#latest-feature')) {
      var action = featureBtn.getAttribute('data-feature');
      if (action === 'previous') changeFeature(-1);
      if (action === 'next') changeFeature(1);
      if (action === 'pause') {
        featurePaused = !featurePaused;
        featureBtn.setAttribute('aria-pressed',String(featurePaused));
        featureBtn.setAttribute('aria-label',featurePaused?'Resume automatic carousel':'Pause automatic carousel');
        featureBtn.textContent = featurePaused ? '▶' : 'Ⅱ';
        startFeatureTimer();
      }
      return;
    }
    var filterBtn = event.target.closest('.latest-lab-filter');
    if (filterBtn) setActiveFilter(filterBtn.getAttribute('data-filter') || 'all');
  });
})();
