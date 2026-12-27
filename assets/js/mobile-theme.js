/* Responsive, persistent, opt-in theme. Keep the original storage key for existing visitors. */
(function () {
  'use strict';
  var key='chowdhurylab-mobile-theme';
  var root=document.documentElement, toggle;
  var isHome=/^(?:\/?|.*\/home(?:\.html)?\/?|.*\/index\.html)$/.test(window.location.pathname);
  if(isHome) root.setAttribute('data-theme-switch-page','home');
  var preference='light';
  try { if(window.localStorage.getItem(key)==='dark') preference='dark'; } catch (_) {}
  function sync() {
    var dark=preference==='dark';
    if(dark) root.setAttribute('data-site-theme','dark');
    else root.removeAttribute('data-site-theme');
    if(toggle) {
      toggle.setAttribute('aria-pressed', dark?'true':'false');
      toggle.setAttribute('aria-label', dark?'Switch to light mode':'Switch to dark mode');
      toggle.title=dark?'Light mode':'Dark mode';
      toggle.querySelector('[data-theme-icon="moon"]').toggleAttribute('hidden', dark);
      toggle.querySelector('[data-theme-icon="sun"]').toggleAttribute('hidden', !dark);
    }
  }
  sync();
  function mount() {
    if(!isHome || document.getElementById('mobile-theme-toggle')) return;
    toggle=document.createElement('button');
    toggle.id='mobile-theme-toggle'; toggle.type='button';
    toggle.innerHTML='<svg data-theme-icon="moon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 14.1A9 9 0 0 1 9.9 3.2 9 9 0 1 0 20.8 14.1Z"/></svg><svg data-theme-icon="sun" hidden aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5M19.1 4.9l-1.5 1.5M6.4 17.6l-1.5 1.5"/></svg>';
    toggle.addEventListener('click',function() {
      preference=preference==='dark'?'light':'dark';
      try { window.localStorage.setItem(key,preference); } catch (_) {}
      sync();
    });
    document.body.appendChild(toggle); sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();
