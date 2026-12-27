/*
  Navigation markup injection only.
*/
(function () {
  // GitHub Pages serves root HTML files at their extensionless paths.
  // Normalize old bookmarks in-place, preserving queries and fragments.
  if (typeof window !== 'undefined' && window.location.hostname === 'chowdhurylab.github.io' &&
      /^\/(?:home|members|research|publications|moments|outreach|joinus|author)\.html$/i.test(window.location.pathname)) {
    try {
      window.history.replaceState(window.history.state, '',
        window.location.pathname.replace(/\.html$/i, '') + window.location.search + window.location.hash);
    } catch (_) { /* Old HTML URLs remain functional if history is unavailable. */ }
  }
  var links = `
    <ul>
      <li><a href="/home">Home</a></li>
      <li><a href="/members">Members</a></li>
      <li><a href="/research">Research</a></li>
      <li><a href="/publications">Publications</a></li>
      <li class="top-nav-dropdown">
        <button type="button" class="top-nav-dropdown-toggle" aria-expanded="false">Software</button>
        <div class="top-nav-dropdown-menu" aria-label="Software links">
          <div class="site-viewers-count" style="box-sizing:border-box;background:#e8e8e8;color:#000;font:700 15.6px/1.4 system-ui,-apple-system,sans-serif;padding:6px 9px;border-radius:4px;cursor:default" title="Total visits across Cloudflare-tracked apps; report not yet available">Visits = <span data-site-visits>—</span></div>
          <a href="https://github.com/orgs/chowdhurylab-studio/repositories" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href="https://huggingface.co/chowdhury-lab/protein-binding-affinity" target="_blank" rel="noopener noreferrer">HuggingFace</a>
          <hr>
          <div class="software-suite imaging">
            <button type="button" class="software-suite-toggle" aria-expanded="false">PixF.studio (Imaging) <span aria-hidden="true">›</span></button>
            <div class="software-submenu">
              <a href="https://agrivax.studio/pixf-tools" target="_blank" rel="noopener noreferrer">PixF.studio</a>
              <a href="https://agrivax.studio/pixf-tools/osteoclust/" target="_blank" rel="noopener noreferrer">OsteoClust</a>
            </div>
          </div>
          <div class="software-suite molecular">
            <button type="button" class="software-suite-toggle" aria-expanded="false">StructF.studio (Molecular) <span aria-hidden="true">›</span></button>
            <div class="software-submenu">
              <a href="https://agrivax.studio/structf-tools" target="_blank" rel="noopener noreferrer">StructF.studio</a>
              <hr>
              <a href="https://anionpdb.structf.studio" target="_blank" rel="noopener noreferrer">anionPDB</a>
              <a href="https://bertose.structf.studio/" target="_blank" rel="noopener noreferrer">BERTose</a>
              <a href="https://catlog.structf.studio/" target="_blank" rel="noopener noreferrer">CatLog</a>
              <a href="https://cyclome930.structf.studio" target="_blank" rel="noopener noreferrer">cyclome930</a>
              <a href="/tools/openptm/">openPTM</a>
            </div>
          </div>
        </div>
      </li>
      <li><a href="/moments">Moments</a></li>
      <li><a href="/outreach">Outreach+</a></li>
      <li><a href="/joinus">Join Us</a></li>
    </ul>
  `;

  var legacy = document.getElementById('nav-component');
  if (legacy) {
    legacy.innerHTML = `<nav id="menu"><header class="major"></header>${links}</nav>`;
  }

  if (!document.getElementById('top-navbar')) {
    var top = document.createElement('div');
    top.id = 'top-navbar';
    top.innerHTML = `<nav id="top-menu"><header class="major"></header>${links}</nav>`;
    document.body.appendChild(top);
  }

  // GitHub Actions publishes only the aggregate; no Cloudflare credentials reach browsers.
  fetch('https://raw.githubusercontent.com/chowdhurylab/chowdhurylab.github.io/main/assets/data/site-views.json', {cache:'no-cache'})
    .then(function (res) { if (!res.ok) throw new Error('View count unavailable'); return res.json(); })
    .then(function (data) {
      if (!Number.isSafeInteger(data.visits) || data.visits < 0) return;
      document.querySelectorAll('[data-site-visits]').forEach(function (el) {
        el.textContent = data.visits.toLocaleString('en-US');
        if (data.updatedAt) el.parentElement.title = 'Cloudflare visits across tracked apps' + (data.periodStart && data.periodEnd ? ' · ' + data.periodStart + ' to ' + data.periodEnd + (data.timezone === 'America/Chicago' ? ' CT' : ' UTC') : '') + ' · Updated ' + data.updatedAt.slice(0,10);
      });
    }).catch(function () { /* Never invent a traffic count. */ });

  if (!document.getElementById('mobile-nav-toggle')) {
    var mobileToggle = document.createElement('button');
    mobileToggle.type = 'button';
    mobileToggle.id = 'mobile-nav-toggle';
    mobileToggle.className = 'mobile-nav-toggle';
    mobileToggle.setAttribute('aria-expanded', 'false');
    mobileToggle.setAttribute('aria-controls', 'top-navbar');
    mobileToggle.setAttribute('aria-label', 'Open menu');
    mobileToggle.innerHTML = '<span class="mobile-nav-toggle-lines" aria-hidden="true"><span></span><span></span></span>';
    document.body.appendChild(mobileToggle);
  }

  if (!document.getElementById('latest-lab-panel')) {
    var panel = document.createElement('aside');
    panel.id = 'latest-lab-panel';
    panel.className = 'latest-lab-panel is-collapsed';
    panel.innerHTML = `
      <button type="button" id="latest-lab-toggle" class="latest-lab-toggle" aria-expanded="false" aria-controls="latest-lab-panel-body">Latest in Lab</button>
      <div id="latest-lab-panel-body" class="latest-lab-panel-body">
        <div class="latest-lab-panel-head">
          <button type="button" class="latest-lab-close" id="latest-lab-close" aria-label="Close latest updates">×</button>
          <section class="latest-feature" id="latest-feature" aria-label="Latest publication and software" aria-roledescription="carousel">
            <div class="latest-feature-slide" id="latest-feature-slide" tabindex="0" aria-label="Swipe or use arrow keys for featured updates" aria-live="off">Loading features…</div>
            <div class="latest-feature-controls" id="latest-feature-controls" hidden>
              <button type="button" class="latest-feature-phone-arrow" data-feature="previous" aria-label="Previous featured update">‹</button>
              <span class="latest-feature-progress" id="latest-feature-progress" aria-hidden="true"></span>
              <button type="button" class="latest-feature-phone-arrow" data-feature="next" aria-label="Next featured update">›</button>
              <button type="button" data-feature="pause" aria-label="Pause automatic carousel" aria-pressed="false">Ⅱ</button>
            </div>
          </section>
        </div>
        <div class="latest-lab-filters" id="latest-lab-filters" role="group" aria-label="Filter latest updates">
          <button type="button" class="latest-lab-filter is-active" data-filter="all" aria-pressed="true">All</button>
          <button type="button" class="latest-lab-filter" data-filter="achievements" aria-pressed="false">Achievements</button>
          <button type="button" class="latest-lab-filter" data-filter="members" aria-pressed="false">New Members</button>
        </div>
        <div id="latest-lab-list" class="latest-lab-list">Loading updates…</div>
      </div>
    `;
    document.body.appendChild(panel);
  }
})();
