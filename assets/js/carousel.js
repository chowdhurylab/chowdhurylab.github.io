(function () {
  var wrapper = null;
  var track = null;
  var cards = [];
  var batchCopies = 5;
  var scrollDuration = 950;
  var stepWidth = 0;
  var currentVirtualIndex = 0;
  var isAnimating = false;
  var recenterTimer = null;
  var lastKnownScrollLeft = 0;
  var autoplayTimer = null;
  var autoplayPaused = false;
  var reducedMotion = null;
  var shell = null;
  var activeChoice = null;
  var activeTrigger = null;
  var touchOrigin = null;
  var touchCooldown = 0;
  var suppressTouchClickUntil = 0;
  var mobileViewport = null;
  var nativeScroll = false;
  var finiteViewport = null;
  var finiteScroll = false;
  var manualMode = false, manualResumeTimer = null, resumedWhileHovered = false;
  var manualIdleDelay = 3500;
  var dragPointer = null, dragging = false;
  var animationTimer = null;
  var visibleFirst = -1, visibleEnd = -1;

  function escapeHtml(value) {
    return String(value || '').replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function captionLines(description) {
    var words = String(description || '').trim().split(/\s+/).filter(Boolean);
    var midpoint = Math.ceil(words.length / 2);
    return [words.slice(0,midpoint), words.slice(midpoint)].map(function(line){
      return '<span>' + escapeHtml(line.join(' ')) + '</span>';
    }).join('');
  }

  function renderCard(card, hidden, index) {
    var hiddenAttr = hidden ? ' aria-hidden="true" inert' : '';
    var title = escapeHtml(card.title);
    var chooser = card.paperLink && card.link;
    var choiceLabel = card.choiceLabel || 'Database';
    var journalLine = card.journal ? '<p class="carousel-card-journal"><strong>' + escapeHtml(card.journal) + (card.year ? ' ' + escapeHtml(card.year) : '') + '</strong></p>' : '';
    var hostLine = card.host ? 'Hosted on ' + escapeHtml(card.host) : '';
    return `
      <div class="card-wrapper"${hiddenAttr}>
        <a class="card-inner carousel-card-target" href="${escapeHtml(card.link || '#')}" target="_blank" rel="noopener noreferrer" aria-label="${chooser ? 'Choose paper or ' + choiceLabel.toLowerCase() + ' for ' : 'Open '}${title}"${chooser ? ' data-database-choice="' + index + '" aria-expanded="false"' : ''}>
          <header class="carousel-card-header">
            <div class="carousel-card-header-main">
              <div class="journal-header">${title}</div>
              <div class="journal-category">${escapeHtml(card.category)}</div>
            </div>
          </header>

          <div class="carousel-card-media">
            <img src="${escapeHtml(card.image)}" alt="${escapeHtml(card.imageAlt || card.title || 'carousel image')}"${card.imageCredit ? ' title="' + escapeHtml(card.imageCredit) + '"' : ''} draggable="false">
          </div>

          <div class="carousel-card-body">
            <p class="carousel-card-description">${captionLines(card.description)}</p>
            ${journalLine}
            ${hostLine ? '<p class="carousel-card-host">' + hostLine + '</p>' : ''}
          </div>
        </a>
        ${chooser ? renderChoice(card) : ''}
      </div>
    `;
  }

  function renderChoice(card) {
    return `<div class="highlight-database-choice" role="group" aria-label="Choose a destination for ${escapeHtml(card.title)}" hidden>
      <div class="highlight-choice-panel">
        <div class="highlight-choice-links">
          <a data-choice-paper href="${escapeHtml(card.paperLink)}" target="_blank" rel="noopener noreferrer">Paper</a>
          <a data-choice-database href="${escapeHtml(card.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(card.choiceLabel || "Database")}</a>
          ${card.paperType ? '<span class="highlight-choice-note">' + escapeHtml(card.paperType) + '</span>' : ''}
        </div>
      </div>
    </div>`;
  }

  function updateMeasurements() {
    if (!track || !cards.length) return;
    var card = track.querySelector('.card-wrapper');
    if (!card) return;
    var style = window.getComputedStyle(track);
    var gap = parseFloat(style.columnGap || style.gap || '0') || 0;
    stepWidth = card.offsetWidth + gap;
  }

  function getMiddleBatchStart() {
    return finiteScroll ? 0 : cards.length * Math.floor(batchCopies / 2);
  }

  function syncVisibleCards() {
    if (finiteScroll || !track || !stepWidth) return;
    var first = nativeScroll ? Math.floor(wrapper.scrollLeft / stepWidth) : currentVirtualIndex;
    var end = nativeScroll ? Math.ceil((wrapper.scrollLeft + wrapper.clientWidth) / stepWidth) :
      first + Math.max(1, Math.ceil(wrapper.clientWidth / stepWidth));
    if (first === visibleFirst && end === visibleEnd) return;
    visibleFirst = first; visibleEnd = end;
    track.querySelectorAll('.card-wrapper').forEach(function(card, i) {
      var visible = i >= first && i < end;
      if (visible) {
        card.removeAttribute('aria-hidden');
        card.removeAttribute('inert');
      } else {
        card.setAttribute('aria-hidden', 'true');
        card.setAttribute('inert', '');
      }
    });
  }

  function startAutoplay() {
    if (autoplayTimer !== null) window.clearInterval(autoplayTimer);
    autoplayTimer = null;
    if (finiteScroll || cards.length < 2) return;
    autoplayTimer = window.setInterval(function () {
      if (autoplayPaused || activeChoice || touchOrigin || dragPointer || Date.now() < touchCooldown || (reducedMotion && reducedMotion.matches) || document.hidden ||
          (shell && ((!resumedWhileHovered && !nativeScroll && shell.matches(':hover')) || (shell.contains(document.activeElement) && document.activeElement !== wrapper)))) return;
      window.scrollCarousel(1);
    }, 2000);
  }

  function setPositionForVirtualIndex(index, behavior) {
    if (!track || !stepWidth) return;
    if (finiteScroll) index = Math.max(0, Math.min(cards.length - 1, index));
    currentVirtualIndex = index;
    lastKnownScrollLeft = currentVirtualIndex * stepWidth;
    if (finiteScroll) lastKnownScrollLeft = Math.min(lastKnownScrollLeft, Math.max(0, wrapper.scrollWidth - wrapper.clientWidth));
    if (nativeScroll) {
      track.style.transition = 'none';
      track.style.transform = 'none';
      if (behavior === 'smooth') wrapper.scrollTo({left:lastKnownScrollLeft,behavior:'smooth'});
      else wrapper.scrollLeft = lastKnownScrollLeft;
    } else {
      track.style.transition = behavior === 'smooth' ? 'transform ' + scrollDuration + 'ms cubic-bezier(.32,.04,.19,1)' : 'none';
      track.style.transform = 'translate3d(' + (-lastKnownScrollLeft) + 'px, 0, 0)';
    }
    syncVisibleCards();
  }

  function getVisibleIndex() {
    if (!stepWidth) return currentVirtualIndex;
    return Math.round((nativeScroll ? wrapper.scrollLeft : lastKnownScrollLeft) / stepWidth);
  }

  function recenterIfNeeded() {
    if (finiteScroll || !cards.length || !stepWidth || activeChoice || (nativeScroll && (touchOrigin || isAnimating))) return;

    var visibleIndex = getVisibleIndex();
    var middleBatchStart = getMiddleBatchStart();
    var safeMin = cards.length;
    var safeMax = cards.length * (batchCopies - 1) - 1;

    currentVirtualIndex = visibleIndex;

    if (visibleIndex < safeMin || visibleIndex > safeMax) {
      var offsetWithinBatch = ((visibleIndex % cards.length) + cards.length) % cards.length;
      var normalizedIndex = middleBatchStart + offsetWithinBatch;
      if (nativeScroll) {
        // Preserve the exact fractional scroll offset when recycling batches.
        wrapper.scrollLeft += (normalizedIndex - visibleIndex) * stepWidth;
        currentVirtualIndex = normalizedIndex;
        syncVisibleCards();
      } else setPositionForVirtualIndex(normalizedIndex, 'auto');
    }
  }

  function queueRecentering() {
    if (finiteScroll) return;
    if (recenterTimer) {
      window.clearTimeout(recenterTimer);
    }
    recenterTimer = window.setTimeout(function () {
      recenterTimer = null;
      recenterIfNeeded();
    }, nativeScroll ? 180 : 40);
  }

  function renderCards(nextCards, logicalIndex, logicalOffset) {
    if (!wrapper) return;

    cards = nextCards || [];
    visibleFirst = -1; visibleEnd = -1;
    wrapper.classList.toggle('is-finite', finiteScroll);
    var pause = document.querySelector('[data-highlight-pause]');
    if (pause) pause.hidden = finiteScroll;
    currentVirtualIndex = getMiddleBatchStart() + (logicalIndex || 0);
    stepWidth = 0;
    lastKnownScrollLeft = 0;

    if (!cards.length) {
      wrapper.innerHTML = '<p class="carousel-empty">No highlights available.</p>';
      return;
    }

    var html = '';
    var copies = finiteScroll ? 1 : batchCopies;
    for (var copy = 0; copy < copies; copy += 1) {
      var hidden = !finiteScroll && copy !== Math.floor(batchCopies / 2);
      html += cards.map(function (card, index) {
        return renderCard(card, hidden, index);
      }).join('');
    }

    wrapper.innerHTML = '<div class="carousel-track">' + html + '</div>';
    track = wrapper.querySelector('.carousel-track');

    updateMeasurements();
    if (typeof logicalOffset === 'number') {
      var position = finiteScroll
        ? Math.max(0, Math.min(logicalOffset, wrapper.scrollWidth - wrapper.clientWidth))
        : getMiddleBatchStart() * stepWidth + logicalOffset;
      currentVirtualIndex = Math.round(position / stepWidth);
      lastKnownScrollLeft = position;
      track.style.transition = 'none';
      if (nativeScroll) {
        track.style.transform = 'none';
        wrapper.scrollLeft = position;
      } else {
        wrapper.scrollLeft = 0;
        track.style.transform = 'translate3d(' + (-position) + 'px, 0, 0)';
      }
      syncVisibleCards();
    } else {
      setPositionForVirtualIndex(getMiddleBatchStart() + (logicalIndex || 0), 'auto');
    }
    startAutoplay();
  }

  function enterManualMode() {
    if (finiteScroll || !cards.length || !stepWidth) return;
    var position = nativeScroll ? wrapper.scrollLeft : lastKnownScrollLeft;
    if (!nativeScroll) {
      var transform = window.getComputedStyle(track).transform;
      var matrix = transform && transform.match(/^matrix(3d)?\((.+)\)$/);
      if (matrix) position = -(matrix[2].split(',').map(Number)[matrix[1] ? 12 : 4] || 0);
    }
    var cycle = cards.length * stepWidth;
    var offset = ((position % cycle) + cycle) % cycle;
    if (offset < .5 || cycle - offset < .5) offset = 0;
    var hadFocus = wrapper.contains(document.activeElement);
    closeChoice(false);
    if (animationTimer !== null) window.clearTimeout(animationTimer);
    if (recenterTimer !== null) window.clearTimeout(recenterTimer);
    if (autoplayTimer !== null) window.clearInterval(autoplayTimer);
    autoplayTimer = animationTimer = recenterTimer = null;
    isAnimating = false;
    manualMode = finiteScroll = nativeScroll = true;
    wrapper.classList.add('is-manual');
    renderCards(cards, 0, offset);
    if (hadFocus) wrapper.focus({preventScroll:true});
    scheduleManualResume();
  }

  // Restart the countdown for every manual gesture, including at the soft ends.
  function scheduleManualResume() {
    if (!manualMode) return;
    if (manualResumeTimer !== null) window.clearTimeout(manualResumeTimer);
    manualResumeTimer = window.setTimeout(resumeManualLoop, manualIdleDelay);
  }

  function resumeManualLoop() {
    manualResumeTimer = null;
    if (!manualMode) return;
    if (dragPointer || touchOrigin || activeChoice) {
      scheduleManualResume();
      return;
    }
    var offset = wrapper.scrollLeft;
    var hadFocus = wrapper.contains(document.activeElement);
    manualMode = false;
    wrapper.classList.remove('is-manual');
    if (finiteViewport.matches) return; // Phones remain finite.
    if (animationTimer !== null) window.clearTimeout(animationTimer);
    animationTimer = null;
    isAnimating = false;
    finiteScroll = false;
    nativeScroll = mobileViewport.matches;
    resumedWhileHovered = true;
    touchCooldown = 0;
    renderCards(cards, 0, offset);
    if (hadFocus) wrapper.focus({preventScroll:true});
    // Paint the preserved position before the first automatic step.
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        if (!finiteScroll && !autoplayPaused && !activeChoice && !dragPointer && !touchOrigin &&
            !(reducedMotion && reducedMotion.matches) && !document.hidden) window.scrollCarousel(1);
      });
    });
  }

  async function loadCarouselData() {
    try {
      var res = await fetch('assets/data/carousel.json?v=astramev-20261226');
      var data = await res.json();
      renderCards((data && data.cards) || []);
    } catch (err) {
      if (wrapper) {
        wrapper.innerHTML = '<p class="carousel-empty">Could not load highlights.</p>';
      }
      console.error('Carousel load error:', err);
    }
  }

  window.scrollCarousel = function (direction) {
    if (!cards.length || !stepWidth || isAnimating) return;
    closeChoice(false);

    var nextIndex = getVisibleIndex() + direction;
    if (finiteScroll) {
      var maxScroll = Math.max(0, wrapper.scrollWidth - wrapper.clientWidth);
      if ((direction < 0 && wrapper.scrollLeft <= 1) || (direction > 0 && wrapper.scrollLeft >= maxScroll - 1)) return;
      nextIndex = Math.max(0, Math.min(cards.length - 1, nextIndex));
    }
    isAnimating = true;
    currentVirtualIndex = nextIndex;
    if (reducedMotion && reducedMotion.matches) {
      setPositionForVirtualIndex(currentVirtualIndex, 'auto');
      isAnimating = false;
      recenterIfNeeded();
      return;
    }
    setPositionForVirtualIndex(currentVirtualIndex, 'smooth');

    animationTimer = window.setTimeout(function () {
      animationTimer = null;
      isAnimating = false;
      queueRecentering();
    }, scrollDuration + 30);
  };

  function closeChoice(restoreFocus) {
    if (!activeChoice) return;
    activeChoice.hidden = true;
    activeTrigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) activeTrigger.focus({preventScroll:true});
    activeChoice = null;
    activeTrigger = null;
  }

  function bindDatabaseChooser() {
    wrapper.addEventListener('click', function(event) {
      var target = event.target;
      if (Date.now() < suppressTouchClickUntil) { event.preventDefault(); return; }
      if (target === activeChoice) {
        closeChoice(true);
        return;
      }
      if (target.closest('[data-choice-paper], [data-choice-database]')) {
        closeChoice(true);
        return;
      }
      var cardLink = target.closest('[data-database-choice]');
      if (!cardLink || event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      var card = cards[Number(cardLink.getAttribute('data-database-choice'))];
      var choice = cardLink.parentElement.querySelector('.highlight-database-choice');
      if (!card || !card.paperLink || !card.link || !choice) return;
      event.preventDefault();
      if (activeChoice === choice) { closeChoice(true); return; }
      closeChoice(false);
      activeChoice = choice;
      activeTrigger = cardLink;
      cardLink.setAttribute('aria-expanded', 'true');
      choice.hidden = false;
      choice.querySelector('[data-choice-paper]').focus({preventScroll:true});
    });
    document.addEventListener('click', function(event) {
      if (activeChoice && !event.target.closest('.highlight-database-choice, [data-database-choice]')) closeChoice(false);
    });
    document.addEventListener('keydown', function(event) {
      if (activeChoice && event.key === 'Escape') {
        event.preventDefault();
        closeChoice(true);
      }
    });
  }

  function bindControls() {
    bindDatabaseChooser();
    var pause = document.querySelector('[data-highlight-pause]');
    if (pause) pause.addEventListener('click', function () {
      autoplayPaused = !autoplayPaused;
      pause.setAttribute('aria-pressed', String(autoplayPaused));
      pause.setAttribute('aria-label', autoplayPaused ? 'Resume Lab Highlights carousel' : 'Pause Lab Highlights carousel');
      pause.textContent = autoplayPaused ? '▶' : 'Ⅱ';
    });
    if (wrapper) {
      if (shell) shell.addEventListener('mouseleave', function () { resumedWhileHovered = false; });
      // A deliberate horizontal gesture exits the loop; vertical page scrolling does not.
      wrapper.addEventListener('wheel', function (event) {
        var dx = event.deltaX || (event.shiftKey ? event.deltaY : 0);
        var dy = event.shiftKey ? 0 : event.deltaY;
        if (event.ctrlKey || !dx || Math.abs(dx) <= Math.abs(dy)) return;
        var wasLooping = !finiteScroll;
        enterManualMode();
        scheduleManualResume();
        if ((wasLooping || (event.shiftKey && !event.deltaX)) && event.cancelable !== false) {
          event.preventDefault();
          wrapper.scrollLeft += dx * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? wrapper.clientWidth : 1);
        }
      }, { passive: false });
      wrapper.addEventListener('pointerdown', function(event) {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        dragPointer = {id:event.pointerId, x:event.clientX, y:event.clientY, left:wrapper.scrollLeft};
      });
      window.addEventListener('pointermove', function(event) {
        if (!dragPointer || event.pointerId !== dragPointer.id) return;
        var dx = event.clientX - dragPointer.x;
        if (!dragging && (Math.abs(dx) < 5 || Math.abs(dx) <= Math.abs(event.clientY - dragPointer.y))) return;
        if (!dragging) {
          enterManualMode();
          if (!finiteScroll) return;
          dragPointer.left = wrapper.scrollLeft;
          dragging = true;
          wrapper.classList.add('is-dragging');
          wrapper.setPointerCapture(event.pointerId);
        }
        event.preventDefault();
        wrapper.scrollLeft = dragPointer.left - dx;
        scheduleManualResume();
      });
      function endDrag(event) {
        if (!dragPointer || event.pointerId !== dragPointer.id) return;
        if (dragging) suppressTouchClickUntil = Date.now() + 300;
        dragPointer = null;
        dragging = false;
        wrapper.classList.remove('is-dragging');
        scheduleManualResume();
      }
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);
      wrapper.addEventListener('scroll', function() {
        if (!nativeScroll || !stepWidth) return;
        scheduleManualResume();
        lastKnownScrollLeft = wrapper.scrollLeft;
        currentVirtualIndex = getVisibleIndex();
        syncVisibleCards();
        if (!isAnimating) {
          touchCooldown = Date.now() + 1200;
          queueRecentering();
        }
      }, {passive:true});
      wrapper.addEventListener('touchstart', function(event) {
        if (event.touches.length !== 1) { touchOrigin = null; return; }
        touchOrigin = {x:event.touches[0].clientX,y:event.touches[0].clientY};
        suppressTouchClickUntil = 0;
        if (nativeScroll && isAnimating) {
          // Cancel scripted momentum so the track immediately follows a finger.
          wrapper.scrollTo({left:wrapper.scrollLeft,behavior:'auto'});
          if (animationTimer !== null) window.clearTimeout(animationTimer);
          animationTimer = null;
          isAnimating = false;
        }
      }, {passive:true});
      wrapper.addEventListener('touchmove', function(event) {
        if (finiteScroll || !touchOrigin || event.touches.length !== 1) return;
        var dx = event.touches[0].clientX - touchOrigin.x;
        var dy = event.touches[0].clientY - touchOrigin.y;
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.25) enterManualMode();
      }, {passive:true});
      wrapper.addEventListener('touchend', function(event) {
        var origin = touchOrigin;
        touchOrigin = null;
        scheduleManualResume();
        touchCooldown = Date.now() + 1200;
        if (nativeScroll) queueRecentering();
        if (!origin || !event.changedTouches.length) return;
        var dx = event.changedTouches[0].clientX - origin.x;
        var dy = event.changedTouches[0].clientY - origin.y;
        if (Math.abs(dx) < 35 || Math.abs(dx) <= Math.abs(dy) * 1.25) return;
        suppressTouchClickUntil = Date.now() + 500;
        if (!nativeScroll) window.scrollCarousel(dx < 0 ? 1 : -1);
      }, {passive:true});
      wrapper.addEventListener('touchcancel', function() { touchOrigin = null; scheduleManualResume(); touchCooldown = Date.now() + 1200; if(nativeScroll)queueRecentering(); }, {passive:true});
      wrapper.addEventListener('keydown', function(event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        enterManualMode();
        scheduleManualResume();
        window.scrollCarousel(event.key === 'ArrowRight' ? 1 : -1);
      });

      window.addEventListener('resize', function () {
        var index = getVisibleIndex();
        var previousMode = nativeScroll;
        var previousFinite = finiteScroll;
        nativeScroll = manualMode || mobileViewport.matches;
        finiteScroll = manualMode || finiteViewport.matches;
        if (previousFinite !== finiteScroll) {
          closeChoice(false);
          if (animationTimer !== null) window.clearTimeout(animationTimer);
          if (recenterTimer !== null) window.clearTimeout(recenterTimer);
          if (autoplayTimer !== null) window.clearInterval(autoplayTimer);
          autoplayTimer = animationTimer = recenterTimer = null;
          isAnimating = false;
          touchOrigin = null;
          wrapper.scrollLeft = 0;
          var logical = cards.length ? ((index % cards.length) + cards.length) % cards.length : 0;
          renderCards(cards, logical);
          return;
        }
        if (previousMode !== nativeScroll) {
          if (animationTimer !== null) window.clearTimeout(animationTimer);
          animationTimer = null; isAnimating = false;
          if (!nativeScroll) wrapper.scrollLeft = 0;
        }
        if (manualMode) { updateMeasurements(); return; }
        updateMeasurements();
        setPositionForVirtualIndex(index, 'auto');
        recenterIfNeeded();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    wrapper = document.getElementById('carouselWrapper');
    if (!wrapper) return;
    shell = wrapper.parentElement;
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    mobileViewport = window.matchMedia('(max-width: 767px), (pointer: coarse)');
    nativeScroll = mobileViewport.matches;
    finiteViewport = window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 500px)');
    finiteScroll = finiteViewport.matches;
    bindControls();
    loadCarouselData();
  });
})();
