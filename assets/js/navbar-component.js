/*
  Navigation markup injection only.
*/
(function () {
  var links = `
    <ul>
      <li><a href="index.html">Home</a></li>
      <li><a href="members.html">Members</a></li>
      <li><a href="research.html">Research</a></li>
      <li><a href="publications.html">Publications</a></li>
      <li class="top-nav-dropdown">
        <button type="button" class="top-nav-dropdown-toggle" aria-expanded="false">Software</button>
        <div class="top-nav-dropdown-menu" aria-label="Software links">
          <a href="https://github.com/orgs/chowdhurylab-studio/repositories" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href="https://huggingface.co/chowdhury-lab/protein-binding-affinity" target="_blank" rel="noopener noreferrer">HuggingFace</a>
          <hr>
          <div class="software-suite imaging">
            <button type="button" class="software-suite-toggle" aria-expanded="false">PixF.studio (Imaging) <span aria-hidden="true">›</span></button>
            <div class="software-submenu">
              <a href="https://pixf.studio" target="_blank" rel="noopener noreferrer">PixF.studio</a>
              <a href="https://agrivax.studio/pixf-tools/osteoclust/" target="_blank" rel="noopener noreferrer">OsteoClust</a>
            </div>
          </div>
          <div class="software-suite molecular">
            <button type="button" class="software-suite-toggle" aria-expanded="false">StructF.studio (Molecular) <span aria-hidden="true">›</span></button>
            <div class="software-submenu">
              <a href="https://structf.studio" target="_blank" rel="noopener noreferrer">StructF.studio</a>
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
      <li><a href="moments.html">Moments</a></li>
      <li><a href="outreach.html">Outreach+</a></li>
      <li><a href="joinus.html">Join Us</a></li>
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
          <h3>Latest in Lab</h3>
          <button type="button" class="latest-lab-close" id="latest-lab-close" aria-label="Close">✕</button>
        </div>
        <div class="latest-lab-filters" id="latest-lab-filters" role="group" aria-label="Filter latest updates">
          <button type="button" class="latest-lab-filter is-active" data-filter="all">All</button>
          <button type="button" class="latest-lab-filter" data-filter="achievements">Achievements</button>
          <button type="button" class="latest-lab-filter" data-filter="members">New Members</button>
        </div>
        <div id="latest-lab-list" class="latest-lab-list">Loading updates…</div>
      </div>
    `;
    document.body.appendChild(panel);
  }
})();
