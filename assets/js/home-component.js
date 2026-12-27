(function () {
  function escapeHtml(value) {
    return String(value || '').replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  // Keep each adjacent word independently animatable without reflowing the paragraph.
  function affiliationWords(text) {
    return String(text || '').split(/(\s+)/).map(function(part) {
      if (!part || /^\s+$/.test(part)) return part;
      if (!/[\p{L}\p{N}]/u.test(part)) return escapeHtml(part);
      return '<span class="home-affiliation-word">' + escapeHtml(part) + '</span>';
    }).join('');
  }
  function affiliationLink(item) {
    return '<a class="home-affiliation-link" href="' + escapeHtml(item.href) +
      '" target="_blank" rel="noopener noreferrer">' + escapeHtml(item.label) + '</a>';
  }
  function buildAffiliations(hero) {
    var affiliations = hero.affiliations || [];
    if (!affiliations.length) return '';

    var findLink = function (label) {
      var item = affiliations.find(function (entry) { return entry.label === label; });
      if (!item) return '';
      return affiliationLink(item);
    };

    var nanovaccine = findLink('Nanovaccine Institute');
    var cbe = findLink('Chemical & Biological Engineering');
    var iastate = findLink('Iowa State');
    var ames = findLink('Ames National Laboratory');
    var cmi = findLink('Critical Mineral Innovation Hub');

    if (nanovaccine && cbe && iastate && ames && cmi) {
      return nanovaccine +
        affiliationWords(' and affiliated to the ') + cbe +
        affiliationWords(' department at ') + iastate +
        affiliationWords(', and ') + ames + ', ' + cmi;
    }

    var links = affiliations.map(function (item) {
      return affiliationLink(item);
    });

    if (links.length === 1) return links[0];
    if (links.length === 2) return links[0] + affiliationWords(' and affiliated to the ') + links[1];
    if (links.length === 3) return links[0] + affiliationWords(' and affiliated to the ') + links[1] + affiliationWords(' department at ') + links[2];

    return links.join(', ');
  }

  function renderFundingLogo(logo, duplicate) {
    var attrs = duplicate ? ' aria-hidden="true" tabindex="-1"' : '';
    var size = logo.width && logo.height ? ' width="' + logo.width + '" height="' + logo.height + '"' : '';
    return '<a class="home-external-logo-link" href="' + escapeHtml(logo.href) +
      '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(logo.alt) +
      '" draggable="false"' + attrs + '><img class="home-external-logo" src="' +
      escapeHtml(logo.src) + '" alt="' + escapeHtml(logo.alt) + '" draggable="false"' + size + ' /></a>';
  }

  function initFundingCarousel(mount, logos) {
    var viewport = mount.querySelector('.home-hero-external-logos');
    var track = mount.querySelector('.home-funding-track');
    if (!viewport || !track || !window.initContinuousLoop) return;
    // Measure the real logo aspect ratios before assembling identical loop batches.
    var images = Array.from(track.querySelectorAll('img'));
    Promise.all(images.map(function (img, i) {
      var ready = img.complete ? Promise.resolve() : new Promise(function (resolve) {
        img.addEventListener('load', resolve, {once:true});
        img.addEventListener('error', resolve, {once:true});
      });
      return ready.then(function () {
        logos[i].width = img.naturalWidth; logos[i].height = img.naturalHeight;
      });
    })).then(function () {
      window.initContinuousLoop(viewport, track, logos, renderFundingLogo,
        {batchClass:'home-funding-batch',cardSelector:'.home-external-logo-link'});
    });
  }

  function renderHero(data) {
    var mount = document.getElementById('home-hero-content');
    var imageMount = document.getElementById('home-hero-image');
    if (!mount || !imageMount) return;

    var hero = (data && data.hero) || {};
    var cta = hero.cta || {};
    var image = hero.image || {};
    var description = String(hero.description || '').replace(/<(strong|b)>(.*?)<\/\1>/gi, '<span class="home-hero-highlight">$2</span>');

    var affiliationBody = buildAffiliations(hero);
    var affiliationPrefix = hero.affiliationsText ? affiliationWords(hero.affiliationsText + ' ') : '';
    var affiliationSuffix = affiliationWords(hero.affiliationsSuffix || '');
    var externalLogos = [
      { src: 'images/us-department-of-energy.png', alt: 'U.S. Department of Energy', href: 'https://www.energy.gov/' },
      { src: 'images/national-science-foundation.png', alt: 'National Science Foundation', href: 'https://www.nsf.gov/' },
      { src: 'images/global-methane-hub.png', alt: 'Global Methane Hub', href: 'https://globalmethanehub.org/' },
      { src: 'images/nih-logo.png', alt: 'National Institutes of Health', href: 'https://www.nih.gov/' },
      { src: 'images/iowa-economic-development.png', alt: 'Iowa Economic Development', href: 'https://iowaeda.com/' },
      { src: 'images/emsl-logo.png', alt: 'Environmental Molecular Sciences Laboratory (EMSL)', href: 'https://www.emsl.pnnl.gov/' }
    ];
    var externalLogosMarkup = externalLogos.map(function (logo) { return renderFundingLogo(logo, false); }).join('');

    mount.innerHTML = '' +
      '<header class="home-hero-branding">' +
      '  <img class="home-hero-wordmark home-wordmark-fallback" src="images/chowdhury-lab-wordmark.png" alt="Iowa State University Chowdhury Lab" />' +
      '  <canvas class="home-hero-wordmark home-wordmark-canvas" width="488" height="126" role="img" aria-label="Iowa State University Chowdhury Lab" hidden></canvas>' +
      '</header>' +
      '<p class="home-hero-description">' + description + '</p>' +
      '<p class="home-hero-affiliations">' + affiliationPrefix + affiliationBody + affiliationSuffix + '</p>' +
      '<ul class="actions">' +
      '  <li><a href="' + escapeHtml(cta.href || '#') + '" class="home-hero-cta" target="_blank" rel="noopener noreferrer">' +
      '<span class="home-hero-cta-label">' + escapeHtml(cta.label || 'Learn more') + '</span>' +
      (cta.subtitle ? '<span class="home-hero-cta-subtitle">' + escapeHtml(cta.subtitle) + '</span>' : '') + '</a></li>' +
      '</ul>' +
      '<section class="home-hero-external" aria-label="External funding logos" aria-roledescription="carousel">' +
      '<div class="home-funding-header"><span class="home-hero-external-label">External Funding</span></div>' +
      '<div class="home-hero-external-logos" tabindex="0" aria-label="Funding organizations"><div class="home-funding-track"><div class="home-funding-batch">' + externalLogosMarkup + '</div></div></div></section>';

    if (typeof window !== 'undefined' && window.HomeWordmark) window.HomeWordmark.init(mount);
    initFundingCarousel(mount, externalLogos);
    imageMount.innerHTML = '<img class="home-protein-original" src="' + escapeHtml(image.src || '') + '" alt="' + escapeHtml(image.alt || '') + '" />' +
      '<canvas class="home-protein-canvas" role="img" aria-label="Rotating protein structure morphing into binary code" hidden></canvas>';
    if (typeof window !== 'undefined' && window.HomeProtein) window.HomeProtein.init(imageMount);
  }

  function renderResearchAreas(data) {
    var mount = document.getElementById('home-research-areas');
    if (!mount) return;

    var areas = (data && data.researchAreas) || [];
    mount.innerHTML = areas.map(function (area) {
      var items = (area.items || []).map(function (item) {
        return '<li>' + item + '</li>';
      }).join('');

      return '' +
        '<article>' +
        '  <span class="icon solid ' + (area.icon || 'fa-star') + '"></span>' +
        '  <div class="content">' +
        '    <h3 class="home-research-title">' + (area.title || '') + '</h3>' +
        '    <ul class="home-research-list">' + items + '</ul>' +
        '  </div>' +
        '</article>';
    }).join('');
  }

  async function loadHomeData() {
    try {
      var res = await fetch('assets/data/home.json');
      var data = await res.json();
      renderHero(data);
      renderResearchAreas(data);
    } catch (err) {
      console.error('Home content load error:', err);
    }
  }

  document.addEventListener('DOMContentLoaded', loadHomeData);
})();
