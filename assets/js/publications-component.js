(function () {
  var allPublications = [];
  var activeType = 'all';
  var directory = null;

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeSearchText(text) {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/,?\s*ph\.?d\.?/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function buildSearchVariants(name) {
    var normalized = normalizeSearchText(name);
    if (!normalized) return [];

    var parts = normalized.split(/\s+/).filter(Boolean);
    var variants = [normalized];
    var shortParts = parts.filter(function (part) {
      return part.length > 1;
    });

    if (parts.length >= 2) {
      variants.push(parts[0] + ' ' + parts[parts.length - 1]);
      variants.push(parts[parts.length - 1] + ' ' + parts[0]);
    }

    if (shortParts.length >= 2) {
      variants.push(shortParts.join(' '));
    }

    return variants.filter(function (value, index, arr) {
      return value && arr.indexOf(value) === index;
    });
  }

  function publicationMatchesAuthorQuery(pub, normalizedQuery) {
    if (!normalizedQuery) return false;

    var authorVariants = [];

    (pub.fullAuthors || []).forEach(function (name) {
      buildSearchVariants(name).forEach(function (variant) {
        if (authorVariants.indexOf(variant) === -1) authorVariants.push(variant);
      });
    });

    (pub.labMemberAuthors || []).concat((pub._labPeople || []).map(function (person) { return person.name; })).forEach(function (name) {
      buildSearchVariants(name).forEach(function (variant) {
        if (authorVariants.indexOf(variant) === -1) authorVariants.push(variant);
      });
    });

    return authorVariants.some(function (variant) {
      if (variant === normalizedQuery) return true;
      if (normalizedQuery.length < 3) return false;
      return variant.indexOf(normalizedQuery) === 0;
    });
  }

  function renderExtraLinks(pub) {
    if (!pub.extraLinks || !pub.extraLinks.length) return '';

    var links = pub.extraLinks
      .map(function (link) {
        return '<a href="' + escapeHtml(link.url) + '" target="_blank" rel="noopener noreferrer" class="publication-extra-link">' + escapeHtml(link.label) + '</a>';
      })
      .join('<span class="publication-sep">|</span>');

    return (
      '<div class="publication-extra-links">' +
      '  <span class="icon solid fa-quote-left publication-extra-icon" aria-hidden="true"></span>' +
      '  ' + links +
      '</div>'
    );
  }

  // Lab members on the paper, in author order. The PI is never listed; papers
  // with no other lab member show just the journal.
  function renderLabAuthors(pub) {
    var shown = (pub._labPeople || []).filter(function (person) { return !person.isPI; });
    if (!shown.length) return '';

    return (
      '    <span class="publication-meta-sep" aria-hidden="true">—</span>' +
      '<span class="publication-people">' +
      shown
        .map(function (person) {
          if (person.isActive) {
            return '<a class="publication-person" href="' + escapeHtml(directory.statsUrl(person, 'publications')) + '">' + escapeHtml(person.name) + '</a>';
          }
          return '<span class="publication-person is-alumni" title="Lab alum">' + escapeHtml(person.name) + '</span>';
        })
        .join('') +
      '</span>'
    );
  }

  function renderPublication(pub) {
    return (
      '<article class="publication-item">' +
      '  <div class="publication-meta">' +
      '    <span class="publication-journal">' + escapeHtml(pub.journal) + '</span>' +
      renderLabAuthors(pub) +
      '  </div>' +
      '  <h3 class="publication-title">' + escapeHtml(pub.title) + '</h3>' +
      '  <div class="publication-links-row">' +
      '    <a href="' + escapeHtml(pub.link) + '" target="_blank" rel="noopener noreferrer" class="publication-main-link">' +
      '      <span class="icon solid fa-chevron-circle-right" aria-hidden="true"></span>' +
      '      <span>' + escapeHtml(pub.articleType || 'Article') + '</span>' +
      '    </a>' +
      renderExtraLinks(pub) +
      '  </div>' +
      '</article>'
    );
  }

  function groupByYear(publications) {
    var grouped = {};
    publications.forEach(function (pub) {
      var year = pub.year || 'Unknown';
      if (!grouped[year]) grouped[year] = [];
      grouped[year].push(pub);
    });
    return grouped;
  }

  function renderPublications(publications, container) {
    if (!publications || !publications.length) {
      container.innerHTML = '<p class="publications-empty">No publications match the current filters.</p>';
      return;
    }

    var grouped = groupByYear(publications);
    var years = Object.keys(grouped).sort(function (a, b) {
      return Number(b) - Number(a);
    });

    container.innerHTML = years
      .map(function (year) {
        var items = grouped[year].map(renderPublication).join('');
        return (
          '<section class="publication-year-group">' +
          '  <h2 class="publication-year-heading">' + escapeHtml(year) + '</h2>' +
          '  <div class="publication-year-list">' + items + '</div>' +
          '</section>'
        );
      })
      .join('');
  }

  function populateYearFilter(publications) {
    var select = document.getElementById('pub-filter-year');
    if (!select) return;

    var years = Array.from(
      new Set(
        publications
          .map(function (p) { return p.year; })
          .filter(function (y) { return y !== undefined && y !== null && y !== ''; })
      )
    ).sort(function (a, b) {
      return Number(b) - Number(a);
    });

    select.innerHTML = '<option value="all">All years</option>' +
      years.map(function (y) {
        return '<option value="' + escapeHtml(String(y)) + '">' + escapeHtml(String(y)) + '</option>';
      }).join('');
  }

  function applyFilters() {
    var container = document.getElementById('publications-container');
    var yearSelect = document.getElementById('pub-filter-year');
    var searchInput = document.getElementById('pub-filter-search');
    var mediaOnly = document.getElementById('pub-filter-media');

    if (!container) return;

    var yearValue = yearSelect ? yearSelect.value : 'all';
    var query = (searchInput && searchInput.value ? searchInput.value : '').trim().toLowerCase();
    var normalizedQuery = normalizeSearchText(query);
    var mediaOnlyChecked = !!(mediaOnly && mediaOnly.checked);

    var filtered = allPublications.filter(function (pub) {
      if (yearValue !== 'all' && String(pub.year) !== yearValue) return false;
      if (activeType !== 'all' && (pub.articleType || '') !== activeType) return false;
      if (mediaOnlyChecked && !(pub.extraLinks && pub.extraLinks.length)) return false;

      if (query) {
        var haystack = [pub.title, pub.authors, pub.journal, pub.articleType]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        var textMatch = haystack.indexOf(query) !== -1;
        var authorMatch = publicationMatchesAuthorQuery(pub, normalizedQuery);
        if (!textMatch && !authorMatch) return false;
      }

      return true;
    });

    var count = document.getElementById('publication-count');
    if (count) {
      count.textContent = filtered.length === allPublications.length
        ? allPublications.length + (allPublications.length === 1 ? ' publication' : ' publications')
        : filtered.length + ' of ' + allPublications.length + ' publications';
    }
    renderPublications(filtered, container);
  }

  function bindFilters() {
    var yearSelect = document.getElementById('pub-filter-year');
    var searchInput = document.getElementById('pub-filter-search');
    var mediaOnly = document.getElementById('pub-filter-media');
    var typeWrap = document.getElementById('pub-filter-type');

    if (yearSelect) yearSelect.addEventListener('change', applyFilters);
    if (searchInput) searchInput.addEventListener('input', applyFilters);
    if (mediaOnly) mediaOnly.addEventListener('change', applyFilters);

    if (typeWrap) {
      typeWrap.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-type]');
        if (!btn) return;

        activeType = btn.getAttribute('data-type') || 'all';
        var chips = typeWrap.querySelectorAll('[data-type]');
        chips.forEach(function (chip) {
          chip.classList.toggle('is-active', chip === btn);
          chip.setAttribute('aria-pressed', String(chip === btn));
        });

        applyFilters();
      });
    }
  }

  async function loadPublications() {
    var container = document.getElementById('publications-container');
    if (!container) return;

    try {
      var results = await Promise.all([
        fetch('assets/data/publications.json').then(function (res) { return res.json(); }),
        fetch('assets/data/members.json').then(function (res) { return res.json(); }),
        fetch('assets/data/authors.json').then(function (res) { return res.json(); }).catch(function () { return { authors: [] }; })
      ]);

      allPublications = results[0].publications || [];
      directory = window.LabPeople.build(results[1], results[2].authors || []);
      allPublications.forEach(function (pub) {
        pub._labPeople = directory.labAuthors(pub);
      });

      populateYearFilter(allPublications);
      bindFilters();
      applyFilters();
    } catch (err) {
      console.error('Publications load error:', err);
      container.innerHTML = '<p class="publications-empty">Could not load publications.</p>';
    }
  }

  document.addEventListener('DOMContentLoaded', loadPublications);
})();
