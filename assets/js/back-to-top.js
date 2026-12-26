(function () {
  var idleDelay = 2000;
  var threshold = 280;
  var hideTimer = null;
  var returnTimer = null;
  var hovered = new Set();
  var returning = false;
  var root = document.documentElement;

  function init() {
    if (document.getElementById('backToTopButton')) return;

    var button = document.createElement('button');
    button.type = 'button';
    button.id = 'backToTopButton';
    button.className = 'back-to-top-button';
    button.setAttribute('aria-label', 'Back to top');
    button.innerHTML = '<span class="icon solid fa-chevron-up" aria-hidden="true"></span>';
    document.body.appendChild(button);

    var controls = [button, document.getElementById('mobile-nav-toggle'),
      document.getElementById('mobile-theme-toggle')].filter(Boolean);
    var nav = document.getElementById('mobile-nav-toggle');

    function menuOpen() {
      return nav && nav.getAttribute('aria-expanded') === 'true';
    }
    function focused() {
      return controls.some(function (control) { return control.matches(':focus-visible'); });
    }
    function engaged() {
      return hovered.size > 0 || focused() || menuOpen();
    }
    function reveal() {
      root.classList.remove('floating-controls-idle');
      button.classList.toggle('is-visible', window.scrollY > threshold && !returning);
    }
    function hide() {
      window.clearTimeout(hideTimer);
      hideTimer = null;
      if (window.scrollY <= threshold || engaged()) { reveal(); return; }
      root.classList.add('floating-controls-idle');
      button.classList.remove('is-visible');
    }
    function scheduleHide() {
      window.clearTimeout(hideTimer);
      hideTimer = null;
      if (window.scrollY <= threshold || engaged() || returning) return;
      hideTimer = window.setTimeout(hide, idleDelay);
    }
    function onScroll() {
      if (window.scrollY <= threshold) returning = false;
      reveal();
      scheduleHide();
    }

    controls.forEach(function (control) {
      control.addEventListener('pointerenter', function (event) {
        if (event.pointerType !== 'mouse') return;
        hovered.add(control);
        reveal();
        window.clearTimeout(hideTimer);
      });
      control.addEventListener('pointerleave', function () {
        hovered.delete(control);
        scheduleHide();
      });
      control.addEventListener('focus', function () {
        reveal();
        scheduleHide();
      });
      control.addEventListener('blur', scheduleHide);
    });
    if (nav && typeof MutationObserver !== 'undefined') {
      new MutationObserver(function () { reveal(); scheduleHide(); })
        .observe(nav, { attributes: true, attributeFilter: ['aria-expanded'] });
    }

    button.addEventListener('click', function () {
      returning = true;
      hovered.delete(button);
      button.blur();
      reveal();
      window.clearTimeout(hideTimer);
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      window.clearTimeout(returnTimer);
      returnTimer = window.setTimeout(function () { returning = false; onScroll(); }, 1000);
    });

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
