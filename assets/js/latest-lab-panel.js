/*
  Latest in Lab panel extracted from navbar-component.js
*/
(function () {
  var latestLoaded = false;
  var latestData = null;
  var activeFilter = 'all';
  var featured = [], featureIndex = 0, featureTimer = null, featurePaused = false;
  var panelOpen = false, loading = false, featureCleanupTimer = null;
  var FEATURE_DWELL_MS = 1500, FEATURE_SWIPE_MS = 300;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mouseHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  var phoneView = window.matchMedia('(max-width: 600px) and (pointer: coarse), (max-height: 500px) and (max-width: 950px) and (pointer: coarse)');
  var phoneKeyboard = false;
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
  function featureCard(item) {
    var meta = item.type === 'publication'
      ? (item.journal ? '<span class="latest-feature-journal">' + escapeHtml(item.journal) + '</span>' : '') +
        (item.journal && item.year ? ' · ' : '') + (item.year ? '<span class="latest-feature-year">' + escapeHtml(item.year) + '</span>' : '')
      : escapeHtml(item.meta);
    return '<a class="latest-feature-card" href="' + escapeHtml(safeLink(item.link)) + '"' +
      (/^https?:/i.test(item.link)?' target="_blank" rel="noopener noreferrer"':'') + '>' +
      featurePixels(item.type) + '<span class="latest-feature-copy"><span class="latest-feature-label">' +
      escapeHtml(item.label) + '</span><span class="latest-feature-title">' + escapeHtml(item.title) +
      '</span><span class="latest-feature-meta">' + meta + '</span></span></a>';
  }
  function renderFeature(announce, previousIndex, direction) {
    var mount = document.getElementById('latest-feature-slide');
    var controls = document.getElementById('latest-feature-controls');
    var progress = document.getElementById('latest-feature-progress');
    if (!mount || !controls || !progress) return;
    if (featureCleanupTimer !== null) window.clearTimeout(featureCleanupTimer);
    featureCleanupTimer = null;
    controls.hidden = featured.length < 2;
    if (!featured.length) {
      mount.textContent = 'No featured updates yet.';
      return;
    }
    var animate = !reducedMotion.matches && previousIndex !== undefined && previousIndex !== featureIndex;
    mount.setAttribute('aria-live',announce?'polite':'off');
    var card = featureCard(featured[featureIndex]);
    if (animate) {
      var reverse = direction < 0 ? ' is-backward' : '';
      mount.innerHTML = '<div class="latest-feature-frame is-outgoing' + reverse + '" aria-hidden="true" inert>' +
        featureCard(featured[previousIndex]) + '</div><div class="latest-feature-frame is-incoming' + reverse + '">' + card + '</div>';
      featureCleanupTimer = window.setTimeout(function(){
        var outgoing = mount.querySelector('.is-outgoing');
        if (outgoing) outgoing.remove();
        featureCleanupTimer = null;
      }, FEATURE_SWIPE_MS);
    } else {
      mount.innerHTML = '<div class="latest-feature-frame">' + card + '</div>';
    }
    progress.innerHTML = featured.map(function(_,i){
      return '<span class="' + (i===featureIndex?'is-current':'') + '"></span>';
    }).join('');
  }
  function stopFeatureTimer() {
    if (featureTimer !== null) window.clearTimeout(featureTimer);
    featureTimer = null;
  }
  function startFeatureTimer(afterSwipe) {
    stopFeatureTimer();
    if (!panelOpen || featurePaused || reducedMotion.matches || featured.length < 2) return;
    featureTimer = window.setTimeout(function(){
      featureTimer = null;
      var feature = document.getElementById('latest-feature');
      // Touch browsers can keep :hover and focus after a tap. Only a real
      // mouse hover or keyboard-visible focus should suspend rotation.
      var focus = document.activeElement;
      var keyboardFocus = focus && feature && feature.contains(focus) && focus.matches(':focus-visible');
      // Phone tap focus can persist even when :focus-visible matches. Do not
      // let it freeze autoplay; deliberate keyboard navigation still pauses.
      var interactionPause = phoneView.matches
        ? (phoneKeyboard && keyboardFocus)
        : ((mouseHover.matches && feature.matches(':hover')) || keyboardFocus);
      if (!feature || interactionPause || document.hidden) {
        startFeatureTimer(false);
        return;
      }
      changeFeature(1, false);
    }, FEATURE_DWELL_MS + (afterSwipe ? FEATURE_SWIPE_MS : 0));
  }
  function changeFeature(direction, announce) {
    if (featured.length < 2) return;
    var previousIndex = featureIndex;
    featureIndex = (featureIndex + direction + featured.length) % featured.length;
    renderFeature(announce !== false, previousIndex, direction);
    startFeatureTimer(true);
  }


  var featureTouch = null, lastFeatureGesture = 0, suppressFeatureClickUntil = 0;
  document.addEventListener('wheel', function(event) {
    if (!event.target.closest('#latest-feature-slide')) return;
    var dx = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    var dy = event.shiftKey ? 0 : event.deltaY;
    if (event.ctrlKey || Math.abs(dx) < 4 || Math.abs(dx) <= Math.abs(dy)) return;
    if (event.cancelable !== false) event.preventDefault();
    if (Date.now() - lastFeatureGesture < FEATURE_SWIPE_MS) return;
    lastFeatureGesture = Date.now();
    changeFeature(dx > 0 ? 1 : -1);
  }, {passive:false});
  document.addEventListener('touchstart', function(event) {
    if (phoneView.matches) phoneKeyboard = false;
    if (!event.target.closest('#latest-feature-slide') || event.touches.length !== 1) return;
    featureTouch = {x:event.touches[0].clientX,y:event.touches[0].clientY};
    suppressFeatureClickUntil = 0;
    stopFeatureTimer();
  }, {passive:true});
  document.addEventListener('touchend', function(event) {
    if (!featureTouch) return;
    var origin = featureTouch;
    featureTouch = null;
    var end = event.changedTouches[0];
    if (end) {
      var dx = end.clientX - origin.x, dy = end.clientY - origin.y;
      if (Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        suppressFeatureClickUntil = Date.now() + 500;
        changeFeature(dx < 0 ? 1 : -1);
        return;
      }
    }
    startFeatureTimer(false);
  }, {passive:true});
  document.addEventListener('touchcancel', function() {
    if (featureTouch) { featureTouch = null; startFeatureTimer(false); }
  }, {passive:true});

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
    return items.filter(function (item) {
      var category = inferCategory(item);
      return category !== 'publications' && category !== 'publication' && (filter === 'all' || category === filter);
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
        var link = safeLink(item.link) && item.linkText ? ' <a href="' + escapeHtml(safeLink(item.link)) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(item.linkText) + '</a>' : '';
        var media = item.media && item.media.url
          ? renderAudioControl(item.media, index)
          : '';
        var icon = item.icon && !media ? ' <span class="latest-lab-icon icon fa solid ' + escapeHtml(item.icon) + '" aria-hidden="true"></span>' : '';
        return '<article class="latest-lab-row"><div class="latest-lab-date">' + (item.date || '') + '</div><div class="latest-lab-text">' + (item.text || '') + link + media + icon + '</div>' + '</article>';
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
      loadJson('assets/data/latest.json?v=lime-sidebar-20261225'),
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

  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', function(){ renderFeature(false); startFeatureTimer(false); });
  document.addEventListener('visibilitychange', function() {
    if (phoneView.matches && !document.hidden) startFeatureTimer(false);
  });
  window.addEventListener('pageshow', function() {
    if (phoneView.matches) startFeatureTimer(false);
  });
  document.addEventListener('keydown', function(event){
    if (phoneView.matches && ['Tab','ArrowLeft','ArrowRight'].includes(event.key)) phoneKeyboard = true;
    if (['ArrowLeft','ArrowRight'].includes(event.key) && event.target.closest('#latest-feature-slide')) {
      event.preventDefault(); changeFeature(event.key === 'ArrowRight' ? 1 : -1); return;
    }
    if (event.key === 'Escape' && panelOpen) {
      setPanelOpen(false);
      var toggle = document.getElementById('latest-lab-toggle');
      if (toggle) toggle.focus();
    }
  });

  document.addEventListener('click', function (event) {
    if (Date.now() < suppressFeatureClickUntil && event.target.closest('#latest-feature-slide')) { event.preventDefault(); return; }
    if (event.target.closest('#latest-lab-toggle')) {
      var panel = document.getElementById('latest-lab-panel');
      var willOpen = panel && panel.classList.contains('is-collapsed');
      setPanelOpen(!!willOpen);
      return;
    }

    // Capture real clicks/taps outside the panel without blocking the page action.
    // Listening for click rather than touchstart leaves vertical scrolling alone.
    if (panelOpen && !event.target.closest('#latest-lab-panel')) {
      setPanelOpen(false);
      return;
    }

    if (event.target.closest('#latest-lab-close')) {
      setPanelOpen(false);
      return;
    }

    var featureBtn = event.target.closest('[data-feature]');
    if (featureBtn && featureBtn.closest('#latest-feature')) {
      var action = featureBtn.getAttribute('data-feature');
      if (action === 'previous' || action === 'next') {
        featureTouch = null;
        phoneKeyboard = false;
        changeFeature(action === 'next' ? 1 : -1, true);
      } else if (action === 'pause') {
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
  }, true);
})();
