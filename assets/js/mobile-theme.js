/* Phone-only, persistent, opt-in theme. Never changes desktop rendering. */
(function () {
  'use strict';
  var key='chowdhurylab-mobile-theme';
  var query=window.matchMedia('(max-width: 767px), (max-height: 500px) and (max-width: 950px) and (pointer: coarse)');
  var root=document.documentElement, toggle;
  var preference='light';
  try { if(window.localStorage.getItem(key)==='dark') preference='dark'; } catch (_) {}
  function sync() {
    var mobile=query.matches, dark=mobile && preference==='dark';
    if(dark) root.setAttribute('data-mobile-theme','dark');
    else root.removeAttribute('data-mobile-theme');
    if(toggle) {
      toggle.hidden=!mobile;
      toggle.setAttribute('aria-pressed', dark?'true':'false');
      toggle.setAttribute('aria-label', dark?'Switch to light mode':'Switch to dark mode');
      toggle.title=dark?'Light mode':'Dark mode';
      var moon=toggle.querySelector('[data-theme-icon="moon"]'), sun=toggle.querySelector('[data-theme-icon="sun"]');
      if(dark) { moon.setAttribute('hidden',''); sun.removeAttribute('hidden'); }
      else { moon.removeAttribute('hidden'); sun.setAttribute('hidden',''); }
    }
  }
  sync();
  if(query.addEventListener) query.addEventListener('change',sync);
  else if(query.addListener) query.addListener(sync);
  function mount() {
    if(document.getElementById('mobile-theme-toggle')) return;
    toggle=document.createElement('button');
    toggle.id='mobile-theme-toggle'; toggle.type='button';
    toggle.innerHTML='<svg data-theme-icon="moon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 14.1A9 9 0 0 1 9.9 3.2 9 9 0 1 0 20.8 14.1Z"/></svg><svg data-theme-icon="sun" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5M19.1 4.9l-1.5 1.5M6.4 17.6l-1.5 1.5"/></svg>';
    toggle.addEventListener('click',function() {
      if(!query.matches)return;
      preference=preference==='dark'?'light':'dark';
      try { window.localStorage.setItem(key,preference); } catch (_) {}
      sync();
    });
    document.body.appendChild(toggle); sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();
