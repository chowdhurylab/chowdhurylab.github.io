(function () {
  function escapeHtml(value) {
    return String(value || '').replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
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
        ' and affiliated to the ' + cbe +
        ' department at ' + iastate +
        ', and ' + ames + ' (' + cmi + ')';
    }

    var links = affiliations.map(function (item) {
      return affiliationLink(item);
    });

    if (links.length === 1) return links[0];
    if (links.length === 2) return links[0] + ' and affiliated to the ' + links[1];
    if (links.length === 3) return links[0] + ' and affiliated to the ' + links[1] + ' department at ' + links[2];

    return links.join(', ');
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
    var affiliationPrefix = hero.affiliationsText ? hero.affiliationsText + ' ' : '';
    var affiliationSuffix = hero.affiliationsSuffix || '';
    var externalLogos = [
      { src: 'images/us-department-of-energy.png', alt: 'U.S. Department of Energy', href: 'https://www.energy.gov/' },
      { src: 'images/national-science-foundation.png', alt: 'National Science Foundation', href: 'https://www.nsf.gov/' },
      { src: 'images/global-methane-hub.png', alt: 'Global Methane Hub', href: 'https://globalmethanehub.org/' },
      { src: 'images/nih-logo.png', alt: 'National Institutes of Health', href: 'https://www.nih.gov/' },
      { src: 'images/iowa-economic-development.png', alt: 'Iowa Economic Development', href: 'https://iowaeda.com/' }
    ];
    var externalLogosMarkup = externalLogos.map(function (logo) {
      return '<a class="home-external-logo-link" href="' + logo.href + '" target="_blank" rel="noopener noreferrer" aria-label="' + logo.alt + '"><img class="home-external-logo" src="' + logo.src + '" alt="' + logo.alt + '" loading="lazy" /></a>';
    }).join('');

    mount.innerHTML = '' +
      '<header class="home-hero-branding">' +
      '  <img class="home-hero-wordmark" src="images/chowdhury-lab-wordmark.png" alt="Chowdhury Lab" />' +
      '</header>' +
      '<p class="home-hero-description">' + description + '</p>' +
      '<p class="home-hero-affiliations">' + affiliationPrefix + affiliationBody + affiliationSuffix + '</p>' +
      '<ul class="actions">' +
      '  <li><a href="' + escapeHtml(cta.href || '#') + '" class="home-hero-cta" target="_blank" rel="noopener noreferrer">' +
      '<span class="home-hero-cta-label">' + escapeHtml(cta.label || 'Learn more') + '</span>' +
      (cta.subtitle ? '<span class="home-hero-cta-subtitle">' + escapeHtml(cta.subtitle) + '</span>' : '') + '</a></li>' +
      '</ul>' +
      '<div class="home-hero-external"><span class="home-hero-external-label">External Funding:</span><div class="home-hero-external-logos">' + externalLogosMarkup + '</div></div>';

    imageMount.innerHTML = '<img src="' + (image.src || '') + '" alt="' + (image.alt || '') + '" />';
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
