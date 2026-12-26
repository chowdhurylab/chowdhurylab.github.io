(function () {
  var idleDelay = 2000;
  var threshold = 280;
  var hideTimer = null;
  var returnTimer = null;
  var hovered = false;
  var returning = false;

  function init() {
    if (document.getElementById('backToTopButton')) return;

    var button = document.createElement('button');
    button.type = 'button';
    button.id = 'backToTopButton';
    button.className = 'back-to-top-button';
    button.setAttribute('aria-label', 'Back to top');
    button.innerHTML = '<span class="icon solid fa-chevron-up" aria-hidden="true"></span>';
    document.body.appendChild(button);

    function hide() {
      window.clearTimeout(hideTimer);
      hideTimer = null;
      button.classList.remove('is-visible');
    }

    function scheduleHide() {
      window.clearTimeout(hideTimer);
      if (hovered || document.activeElement === button) return;
      hideTimer = window.setTimeout(hide, idleDelay);
    }

    function onScroll() {
      if (window.scrollY <= threshold) {
        returning = false;
        hide();
        return;
      }
      if (returning) return;
      button.classList.add('is-visible');
      scheduleHide();
    }

    button.addEventListener('pointerenter', function (event) {
      if (event.pointerType !== 'mouse') return;
      hovered = true;
      window.clearTimeout(hideTimer);
    });
    button.addEventListener('pointerleave', function () {
      hovered = false;
      if (button.classList.contains('is-visible')) scheduleHide();
    });
    button.addEventListener('focus', function () { window.clearTimeout(hideTimer); });
    button.addEventListener('blur', function () {
      if (button.classList.contains('is-visible')) scheduleHide();
    });
    button.addEventListener('click', function () {
      returning = true;
      hovered = false;
      button.blur();
      hide();
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      window.clearTimeout(returnTimer);
      returnTimer = window.setTimeout(function () { returning = false; }, 1000);
    });

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
