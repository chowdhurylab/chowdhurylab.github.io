/*
  Top navbar behavior: always visible on desktop, collapses to hamburger on smaller screens.
*/
(function ($) {
  var $body = $('body'),
    $topNavbar = $('#top-navbar');

  if (!$topNavbar.length) return;

  var mobileToggle = document.getElementById('mobile-nav-toggle');
  var mobileQuery = window.matchMedia('(max-width: 900px)');

  function isMobileNav() {
    return mobileQuery.matches;
  }

  function syncToggleState() {
    if (!mobileToggle) return;
    var isOpen = $body.hasClass('top-navbar-open');
    mobileToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    mobileToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
  }

  function openTopNav() {
    if (!isMobileNav()) return;
    $body.addClass('top-navbar-open');
    syncToggleState();
  }

  function closeTopNav() {
    $body.removeClass('top-navbar-open');
    closeDropdowns();
    syncToggleState();
  }

  function syncViewportMode() {
    if (!isMobileNav()) {
      $body.removeClass('top-navbar-open');
    }
    closeDropdowns();
    syncToggleState();
  }

  if (mobileToggle) {
    mobileToggle.addEventListener('click', function () {
      if (!isMobileNav()) return;
      if ($body.hasClass('top-navbar-open')) closeTopNav();
      else openTopNav();
    });
  }

  $(document).on('click.topnav-mobile', function (event) {
    if (!isMobileNav()) return;
    var target = event.target;
    if (target.closest('#mobile-nav-toggle') || target.closest('#top-navbar')) return;
    if ($body.hasClass('top-navbar-open')) closeTopNav();
  });

  if (typeof mobileQuery.addEventListener === 'function') {
    mobileQuery.addEventListener('change', syncViewportMode);
  } else if (typeof mobileQuery.addListener === 'function') {
    mobileQuery.addListener(syncViewportMode);
  }

  var $menu = $('#top-menu');

  function setExpanded(element, selector, expanded) {
    element.classList.toggle('is-open', expanded);
    var toggle = element.querySelector(selector);
    if (toggle) toggle.setAttribute('aria-expanded', String(expanded));
  }

  function closeSuite(suite) {
    setExpanded(suite, '.software-suite-toggle', false);
  }

  function closeDropdown(dropdown) {
    dropdown.querySelectorAll('.software-suite').forEach(closeSuite);
    setExpanded(dropdown, '.top-nav-dropdown-toggle', false);
  }

  function closeDropdowns() {
    document.querySelectorAll('.top-nav-dropdown').forEach(closeDropdown);
  }

  function openDropdown(dropdown) {
    document.querySelectorAll('.top-nav-dropdown').forEach(function (other) {
      if (other !== dropdown) closeDropdown(other);
    });
    setExpanded(dropdown, '.top-nav-dropdown-toggle', true);
  }

  function openSuite(suite) {
    suite.parentElement.querySelectorAll('.software-suite').forEach(function (other) {
      if (other !== suite) closeSuite(other);
    });
    setExpanded(suite, '.software-suite-toggle', true);
  }

  function desktopMouse(event) {
    return !isMobileNav() && event.pointerType === 'mouse';
  }

  var hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

  document.querySelectorAll('.top-nav-dropdown').forEach(function (dropdown) {
    var toggle = dropdown.querySelector('.top-nav-dropdown-toggle');
    dropdown.addEventListener('pointerenter', function (event) {
      if (desktopMouse(event)) openDropdown(dropdown);
    });
    dropdown.addEventListener('pointerleave', function (event) {
      if (desktopMouse(event)) closeDropdown(dropdown);
    });
    toggle.addEventListener('click', function (event) {
      if (!isMobileNav() && hoverQuery.matches && event.detail > 0) {
        openDropdown(dropdown);
      } else if (dropdown.classList.contains('is-open')) {
        closeDropdown(dropdown);
      } else {
        openDropdown(dropdown);
      }
    });

    dropdown.querySelectorAll('.software-suite').forEach(function (suite) {
      var suiteToggle = suite.querySelector('.software-suite-toggle');
      suite.addEventListener('pointerenter', function (event) {
        if (desktopMouse(event)) openSuite(suite);
      });
      suite.addEventListener('pointerleave', function (event) {
        if (desktopMouse(event)) closeSuite(suite);
      });
      suiteToggle.addEventListener('click', function (event) {
        if (!isMobileNav() && hoverQuery.matches && event.detail > 0) {
          openSuite(suite);
        } else if (suite.classList.contains('is-open')) {
          closeSuite(suite);
        } else {
          openSuite(suite);
        }
      });
      suite.addEventListener('focusout', function (event) {
        if (!suite.contains(event.relatedTarget) && !suite.matches(':hover')) closeSuite(suite);
      });
    });

    dropdown.addEventListener('focusout', function (event) {
      if (!dropdown.contains(event.relatedTarget) && !dropdown.matches(':hover')) closeDropdown(dropdown);
    });
    dropdown.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      var suite = event.target.closest('.software-suite.is-open');
      if (suite) {
        closeSuite(suite);
        suite.querySelector('.software-suite-toggle').focus();
      } else {
        closeDropdown(dropdown);
        toggle.focus();
      }
      event.preventDefault();
      event.stopPropagation();
    });
  });

  $(document).on('click.topnav-dropdown-outside', function (event) {
    if (!event.target.closest('.top-nav-dropdown')) closeDropdowns();
  });

  syncViewportMode();

  var currentPath = window.location.pathname.replace(/\/+$/, '').replace(/\.html$/i, '').toLowerCase() || '/home';
  if (currentPath === '/index') currentPath = '/home';
  $menu.find('a[href]').each(function () {
    var $a = $(this),
      href = ($a.attr('href') || '').toLowerCase();
    if (!href || href === '#' || href.indexOf('http') === 0) return;
    if (href === currentPath) $a.addClass('active').attr('aria-current', 'page');
  });
})(jQuery);
