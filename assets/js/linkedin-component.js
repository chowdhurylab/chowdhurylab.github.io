(function () {
  'use strict';
  function escapeHtml(value) {
    return String(value || '').replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function renderCard(item, duplicate) {
    var hiddenAttr = duplicate ? ' aria-hidden="true"' : '';
    var tabAttr = duplicate ? ' tabindex="-1"' : '';
    var title = escapeHtml(item.title);
    var description = escapeHtml(item.description);
    var href = escapeHtml(item.href || '#');
    var date = String(item.date || '');
    var year = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(0,4) : '';
    var yearLabel = year ? '<time class="linkedin-loop-year" datetime="' + escapeHtml(date) + '">' + year + '</time>' : '';
    return '<a class="linkedin-loop-card" href="' + href + '" target="_blank" rel="noopener noreferrer" aria-label="Open ' + title + '"' + hiddenAttr + tabAttr + ' draggable="false">' +
      yearLabel + '<div class="linkedin-loop-media"><img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.imageAlt || item.title) + '" draggable="false" /></div>' +
      '<div class="linkedin-loop-content"><h3 title="' + title + '">' + title + '</h3>' +
      '<p title="' + description + '">' + description + '</p></div></a>';
  }

  function initContinuousLoop(shell, track, items, renderCard, options) {
  var batchWidth = 0, repetitions = 1;
  var batchClass = options.batchClass, cardSelector = options.cardSelector;
  var previousTime = 0, carry = 0, dragging = false, pointer = null;
  var suppressClick = false, resumeAfter = 0;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Phone-sized portrait or landscape touch displays; tablets retain the desktop loop.
  var phone = window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 500px)');
  var finite = phone.matches, animationId = 0, manualMode = false, touchOrigin = null;
  var manualResumeTimer = null, resumedWhileHovered = false, manualIdleDelay = 3500;

  function renderBatch(duplicate) {
    var cards = '';
    for (var i=0; i<repetitions; i++) {
      cards += items.map(function(item){ return renderCard(item,duplicate || i>0); }).join('');
    }
    return '<div class="' + batchClass + '"' + (duplicate?' aria-hidden="true"':'') + '>' + cards + '</div>';
  }

  function measure() {
    var batch = track.querySelector('.' + batchClass);
    return batch ? batch.getBoundingClientRect().width : 0;
  }

  function buildBatches(position) {
    shell.classList.toggle('is-finite', finite);
    repetitions = 1;
    if (finite) {
      // Exactly one copy: native inertial scrolling can stop at either end.
      track.innerHTML = renderBatch(false);
      batchWidth = 0;
      shell.scrollLeft = Math.max(0, Math.min(position || 0, shell.scrollWidth - shell.clientWidth));
      return;
    }
    track.innerHTML = renderBatch(true) + renderBatch(false) + renderBatch(true);
    batchWidth = measure();
    // Each batch must be wider than the viewport, even with a tiny post
    // collection or an ultrawide display. All three batches stay identical.
    if (batchWidth && batchWidth < shell.clientWidth + 2) {
      repetitions *= Math.ceil((shell.clientWidth + 2)/batchWidth);
      track.innerHTML = renderBatch(true) + renderBatch(false) + renderBatch(true);
      batchWidth = measure();
    }
    shell.scrollLeft = batchWidth * (1 + (position || 0));
  }

  function normalizeScroll() {
    if (finite || !batchWidth) return;
    var left = shell.scrollLeft;
    var shift = left < batchWidth ? batchWidth : left >= 2*batchWidth ? -batchWidth : 0;
    if (shift) {
      shell.scrollLeft = left + shift;
      if (pointer) pointer.left += shift;
    }
  }

  function frame(time) {
    animationId = 0;
    if (finite) return;
    var elapsed = previousTime ? Math.min(80,time-previousTime) : 0;
    previousTime = time;
    if (!reducedMotion.matches && !document.hidden && !dragging && !pointer &&
        (resumedWhileHovered || !shell.matches(':hover')) && (!shell.contains(document.activeElement) || document.activeElement === shell) && time >= resumeAfter) {
      // Accumulate fractional pixels rather than rounding each animation tick.
      carry += elapsed * .055;
      var pixels = Math.floor(carry);
      carry -= pixels;
      if (pixels) {
        shell.scrollLeft += pixels;
        normalizeScroll();
      }
    }
    animationId = window.requestAnimationFrame(frame);
  }

  function enterManualMode() {
    if (finite || !batchWidth) return;
    var batch = track.querySelector('.' + batchClass);
    var cards = batch ? Array.from(batch.children) : [];
    var repeat = cards.length > 1 ? cards.findIndex(function(card, i) {
      return i > 0 && card.getAttribute('aria-label') === cards[0].getAttribute('aria-label');
    }) : -1;
    var cycle = repeat > 0
      ? cards[repeat].getBoundingClientRect().left - cards[0].getBoundingClientRect().left
      : batchWidth;
    var offset = ((shell.scrollLeft % cycle) + cycle) % cycle;
    if (offset < .5 || cycle - offset < .5) offset = 0;
    var hadFocus = shell.contains(document.activeElement);
    manualMode = finite = true;
    if (animationId) window.cancelAnimationFrame(animationId);
    animationId = 0;
    previousTime = carry = 0;
    shell.classList.add('is-manual');
    buildBatches(offset);
    if (hadFocus) shell.focus({preventScroll:true});
    scheduleManualResume();
  }

  function scheduleManualResume() {
    if (!manualMode) return;
    if (manualResumeTimer !== null) window.clearTimeout(manualResumeTimer);
    manualResumeTimer = window.setTimeout(resumeManualLoop, manualIdleDelay);
  }

  function resumeManualLoop() {
    manualResumeTimer = null;
    if (!manualMode) return;
    if (pointer || touchOrigin) {
      scheduleManualResume();
      return;
    }
    var offset = shell.scrollLeft;
    var hadFocus = shell.contains(document.activeElement);
    manualMode = false;
    shell.classList.remove('is-manual');
    if (phone.matches) return; // Phones remain finite.
    finite = false;
    resumedWhileHovered = true;
    previousTime = carry = resumeAfter = 0;
    buildBatches(0);
    shell.scrollLeft = batchWidth + offset;
    if (hadFocus) shell.focus({preventScroll:true});
    syncMode();
  }

  function syncMode() {
    var next = manualMode || phone.matches;
    if (next !== finite) {
      finite = next;
      if (animationId) window.cancelAnimationFrame(animationId);
      animationId = 0;
      previousTime = 0;
      carry = 0;
      resumeAfter = 0;
      pointer = null;
      dragging = false;
      shell.classList.remove('is-dragging');
      buildBatches(0);
    }
    if (!finite && !animationId) animationId = window.requestAnimationFrame(frame);
  }

  function bindControls() {
    shell.addEventListener('scroll', function () { scheduleManualResume(); normalizeScroll(); }, {passive:true});
    shell.addEventListener('mouseleave', function () { resumedWhileHovered = false; });
    // Native touch scrolling retains vertical page gestures and momentum.
    shell.addEventListener('touchstart',function(event){
      resumeAfter=Infinity;
      touchOrigin = event.touches.length === 1 ? {x:event.touches[0].clientX,y:event.touches[0].clientY} : null;
    },{passive:true});
    shell.addEventListener('touchmove',function(event){
      if (finite || !touchOrigin || event.touches.length !== 1) return;
      var dx = event.touches[0].clientX-touchOrigin.x, dy = event.touches[0].clientY-touchOrigin.y;
      if (Math.abs(dx)>8 && Math.abs(dx)>Math.abs(dy)*1.25) enterManualMode();
    },{passive:true});
    function resumeTouch(){touchOrigin=null;resumeAfter=performance.now()+1800;scheduleManualResume();}
    shell.addEventListener('touchend',resumeTouch,{passive:true});
    shell.addEventListener('touchcancel',resumeTouch,{passive:true});
    shell.addEventListener('pointerdown',function(event){
      if(event.pointerType!=='mouse' || event.button!==0) return;
      pointer={id:event.pointerId,x:event.clientX,left:shell.scrollLeft};
      suppressClick=false;
    });
    window.addEventListener('pointermove',function(event){
      if(!pointer || event.pointerId!==pointer.id) return;
      var distance=event.clientX-pointer.x;
      if(!dragging && Math.abs(distance)<5) return;
      if(!dragging){
        enterManualMode();
        pointer.left=shell.scrollLeft;
        dragging=true;
        shell.classList.add('is-dragging');
        shell.setPointerCapture(event.pointerId);
      }
      event.preventDefault();
      shell.scrollLeft=pointer.left-distance;
      scheduleManualResume();
      normalizeScroll();
    });
    function finish(event){
      if(!pointer || event.pointerId!==pointer.id) return;
      suppressClick=dragging;
      pointer=null;
      dragging=false;
      shell.classList.remove('is-dragging');
      resumeAfter=performance.now()+1200;
      scheduleManualResume();
      if(suppressClick) window.setTimeout(function(){suppressClick=false;},0);
    }
    window.addEventListener('pointerup',finish);
    window.addEventListener('pointercancel',finish);
    shell.addEventListener('click',function(event){
      if(suppressClick){event.preventDefault();event.stopPropagation();suppressClick=false;}
    },true);
    shell.addEventListener('wheel',function(event){
      var dx=event.deltaX || (event.shiftKey ? event.deltaY : 0);
      var dy=event.shiftKey ? 0 : event.deltaY;
      if (event.ctrlKey || !dx || Math.abs(dx)<=Math.abs(dy)) return;
      var wasLooping = !finite;
      enterManualMode();
      scheduleManualResume();
      if((wasLooping || (event.shiftKey && !event.deltaX)) && event.cancelable!==false){
        event.preventDefault();
        shell.scrollLeft += dx*(event.deltaMode===1?16:event.deltaMode===2?shell.clientWidth:1);
      }
    },{passive:false});
    shell.addEventListener('keydown',function(event){
      if(event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
      event.preventDefault();
      enterManualMode();
      scheduleManualResume();
      var card=track.querySelector(cardSelector);
      if(card) shell.scrollBy({left:(card.getBoundingClientRect().width+(options.stepGap || 0))*(event.key==='ArrowRight'?1:-1),behavior:reducedMotion.matches?'auto':'smooth'});
    });
    window.addEventListener('resize',function(){
      syncMode();
      if(finite || !batchWidth)return;
      var position=((shell.scrollLeft/batchWidth)%1+1)%1;
      batchWidth=measure();
      if(batchWidth < shell.clientWidth+2) buildBatches(position);
      else shell.scrollLeft=batchWidth*(1+position);
    });
    if (phone.addEventListener) phone.addEventListener('change', syncMode);
    else if (phone.addListener) phone.addListener(syncMode);
    syncMode();
  }

    buildBatches(0);
    bindControls();
  }
  window.initContinuousLoop = initContinuousLoop;

  function renderCarousel(data) {
    var mount = document.getElementById('linkedin-carousel-mount');
    if (!mount) return;
    var items = (data || []).slice().sort(function(a,b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    if (!items.length) {
      mount.innerHTML = '<p class="carousel-empty">No LinkedIn highlights available.</p>';
      return;
    }
    mount.innerHTML = '<div class="linkedin-loop-shell" tabindex="0" role="region" aria-label="LinkedIn lab updates. Scroll or use arrow keys to browse.">' +
      '<div class="linkedin-loop-track" id="linkedinLoopTrack"></div></div>';
    initContinuousLoop(mount.querySelector('.linkedin-loop-shell'), mount.querySelector('.linkedin-loop-track'), items, renderCard, {batchClass:'linkedin-loop-batch',cardSelector:'.linkedin-loop-card',stepGap:16});
  }

  async function loadLinkedInData() {
    try {
      var res = await fetch('assets/data/linkedin.json?v=dated-news-20261226');
      var data = await res.json();
      renderCarousel((data && data.items) || []);
    } catch (err) {
      var mount = document.getElementById('linkedin-carousel-mount');
      if (mount) mount.innerHTML = '<p class="carousel-empty">Could not load LinkedIn highlights.</p>';
      console.error('LinkedIn content load error:', err);
    }
  }
  document.addEventListener('DOMContentLoaded',loadLinkedInData);
})();
