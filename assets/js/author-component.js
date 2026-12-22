(function () {
  var PIE_COLORS = ['#ff8300', '#BE531C', '#f59e0b', '#f97316', '#fbbf24'];

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getQueryParam(name) {
    var params = new URLSearchParams(window.location.search);
    return params.get(name) || '';
  }

  function profileFor(person) {
    var member = person.member || {};
    return {
      fullName: person.name,
      name: person.name,
      slug: person.id,
      image: member.image,
      email: member.email,
      role: member.role || (person.isPI ? 'Principal Investigator' : ''),
      affiliation: member.affiliation || (member.positionLines ? member.positionLines.join(' · ') : ''),
      bio: member.research ? 'Research focus: ' + member.research + (member.loves ? '. Loves: ' + member.loves + '.' : '.') : (member.positionLines ? member.positionLines.join('. ') + '.' : ''),
      research: member.research || '',
      loves: member.loves || '',
      links: member.links || {}
    };
  }

  function summarizeExpertise(author, expertiseData) {
    var slug = author.slug;
    var curated = expertiseData && expertiseData.authors && expertiseData.authors[slug];
    if (curated && curated.expertise && curated.expertise.length) {
      return {
        items: curated.expertise.slice(0, 5),
        note: curated.notes || 'Expertise distribution is currently curated from available profile and publication context.'
      };
    }

    var researchText = String(author.research || '').trim();
    if (!researchText) {
      return {
        items: [
          { label: 'General research', value: 100 }
        ],
        note: 'No structured contribution metadata is available yet, so this chart falls back to profile information.'
      };
    }

    var parts = researchText
      .split(/,|;| and /i)
      .map(function (item) { return item.trim(); })
      .filter(Boolean)
      .slice(0, 5);

    var base = Math.floor(100 / Math.max(parts.length, 1));
    var items = parts.map(function (label, index) {
      return {
        label: label,
        value: index === parts.length - 1 ? 100 - base * (parts.length - 1) : base
      };
    });

    return {
      items: items,
      note: 'This expertise chart is auto-generated from the member profile for now. It can be upgraded with paper-level author-contribution metadata later.'
    };
  }

  function buildPieGradient(items) {
    var total = items.reduce(function (sum, item) { return sum + (Number(item.value) || 0); }, 0) || 1;
    var current = 0;
    var stops = items.map(function (item, index) {
      var value = Number(item.value) || 0;
      var start = (current / total) * 100;
      current += value;
      var end = (current / total) * 100;
      var color = PIE_COLORS[index % PIE_COLORS.length];
      return color + ' ' + start + '% ' + end + '%';
    });
    return 'conic-gradient(' + stops.join(', ') + ')';
  }

  function renderLinks(author) {
    var links = [];
    if (author.email) links.push('<a class="author-link-chip" href="mailto:' + escapeHtml(author.email) + '"><span class="icon solid fa-envelope"></span><span>Email</span></a>');
    if (author.links && author.links.scholar) links.push('<a class="author-link-chip" href="' + escapeHtml(author.links.scholar) + '" target="_blank" rel="noopener noreferrer"><span class="icon solid fa-graduation-cap"></span><span>Scholar</span></a>');
    if (author.links && author.links.linkedin) links.push('<a class="author-link-chip" href="' + escapeHtml(author.links.linkedin) + '" target="_blank" rel="noopener noreferrer"><span class="icon brands fa-linkedin"></span><span>LinkedIn</span></a>');
    if (author.links && author.links.twitter) links.push('<a class="author-link-chip" href="' + escapeHtml(author.links.twitter) + '" target="_blank" rel="noopener noreferrer"><span class="icon brands fa-twitter"></span><span>Twitter</span></a>');
    return links.join('');
  }

  function renderBarChart(stats) {
    var max = Math.max(stats.firstAuthor, stats.coAuthor, 1);
    var rows = [
      { label: 'First-author papers', value: stats.firstAuthor },
      { label: 'Co-author papers', value: stats.coAuthor }
    ];

    return '<div class="author-bar-chart">' + rows.map(function (row) {
      var width = (row.value / max) * 100;
      return '' +
        '<div class="author-bar-row">' +
        '  <div class="author-bar-label">' + escapeHtml(row.label) + '</div>' +
        '  <div class="author-bar-track"><div class="author-bar-fill" style="width:' + width + '%"></div></div>' +
        '  <div class="author-bar-value">' + escapeHtml(String(row.value)) + '</div>' +
        '</div>';
    }).join('') + '</div>';
  }

  function renderPieChart(expertise) {
    var items = expertise.items || [];
    return '' +
      '<div class="author-pie-wrap">' +
      '  <div class="author-pie" style="background:' + buildPieGradient(items) + '"></div>' +
      '  <div class="author-pie-legend">' + items.map(function (item, index) {
        return '' +
          '<div class="author-pie-legend-item">' +
          '  <span class="author-pie-swatch" style="background:' + PIE_COLORS[index % PIE_COLORS.length] + '"></span>' +
          '  <span class="author-pie-label">' + escapeHtml(item.label) + '</span>' +
          '  <span class="author-pie-value">' + escapeHtml(String(item.value)) + '%</span>' +
          '</div>';
      }).join('') + '</div>' +
      '</div>' +
      '<p class="author-note">' + escapeHtml(expertise.note || '') + '</p>';
  }

  function renderPaperList(list) {
    if (!list.length) return '<p class="author-empty">No papers in this category yet.</p>';

    return '<div class="author-paper-group">' + list.map(function (pub) {
      var authorLine = (pub.fullAuthors && pub.fullAuthors.length) ? pub.fullAuthors.join(', ') : pub.authors;
      var labNames = (pub._labPeople || []).map(function (person) { return person.name; });
      var labLine = labNames.length ? '<div class="author-paper-meta">Lab members: ' + escapeHtml(labNames.join(', ')) + '</div>' : '';
      return '' +
        '<article class="author-paper-card">' +
        '  <div class="author-paper-meta">' + escapeHtml(pub.year) + ' · ' + escapeHtml(pub.journal) + '</div>' +
        '  <h3 class="author-paper-title">' + escapeHtml(pub.title) + '</h3>' +
        '  <div class="author-paper-meta">' + escapeHtml(authorLine) + '</div>' +
        labLine +
        '  <a class="author-paper-link" href="' + escapeHtml(pub.link) + '" target="_blank" rel="noopener noreferrer">View publication ↗</a>' +
        '</article>';
    }).join('') + '</div>';
  }

  function backLink() {
    var from = getQueryParam('from');
    var backHref = from === 'members' ? 'members.html' : 'publications.html';
    var backLabel = from === 'members' ? 'Back to Members' : 'Back to Publications';
    return '<a class="author-back-link" href="' + backHref + '"><span class="icon solid fa-arrow-left"></span><span>' + backLabel + '</span></a>';
  }

  // Alumni (and anyone who is not a lab member) have no active stats page.
  function renderInactivePage(person, mount) {
    var title = person ? person.name : 'Research Stats unavailable';
    var message = person
      ? person.name + ' is a Chowdhury Lab alum. Research Stats pages are only active for current lab members; their papers are still listed on the Publications page.'
      : 'This Research Stats page is not available. Research Stats pages are only active for current lab members.';
    var now = person && person.member && person.member.now ? '<p class="author-affiliation">Now: ' + escapeHtml(person.member.now) + '</p>' : '';

    mount.innerHTML = '' +
      backLink() +
      '<section class="author-panel author-inactive">' +
      '  <h1 class="author-name">' + escapeHtml(title) + '</h1>' +
      (person ? '<p class="author-role">Lab alum</p>' + now : '') +
      '  <p class="author-note">' + escapeHtml(message) + '</p>' +
      '</section>';
  }

  function renderAuthorPage(author, papers, expertise, mount) {
    mount.innerHTML = '' +
      backLink() +
      '<div class="author-hero">' +
      '  <img class="author-hero-image" src="' + escapeHtml(author.image || 'images/rz.png') + '" alt="' + escapeHtml(author.fullName || author.name) + '">' +
      '  <div class="author-hero-copy">' +
      '    <h1 class="author-name">' + escapeHtml(author.fullName || author.name) + '</h1>' +
      '    <p class="author-role">' + escapeHtml(author.role || 'Author') + '</p>' +
      (author.affiliation ? '<p class="author-affiliation">' + escapeHtml(author.affiliation) + '</p>' : '') +
      '    <p class="author-bio">' + escapeHtml(author.bio || '') + '</p>' +
      '    <div class="author-links">' + renderLinks(author) + '</div>' +
      '  </div>' +
      '</div>' +
      '<p class="author-note">Papers are matched to lab members automatically from each paper\'s author list.</p>' +
      '<div class="author-charts-grid">' +
      '  <section class="author-panel">' +
      '    <h2 class="author-panel-title">Publication role summary</h2>' +
      renderBarChart({ firstAuthor: papers.firstAuthor.length, coAuthor: papers.coAuthor.length }) +
      '  </section>' +
      '  <section class="author-panel">' +
      '    <h2 class="author-panel-title">Top 5 research expertise</h2>' +
      renderPieChart(expertise) +
      '  </section>' +
      '</div>' +
      '<div class="author-sections-grid">' +
      '  <section class="author-panel">' +
      '    <h2 class="author-panel-title">First-author papers</h2>' +
      renderPaperList(papers.firstAuthor) +
      '  </section>' +
      '  <section class="author-panel">' +
      '    <h2 class="author-panel-title">Co-author papers</h2>' +
      renderPaperList(papers.coAuthor) +
      '  </section>' +
      '</div>';
  }

  function computeAuthorPapers(person, publications, directory) {
    var firstAuthor = [];
    var coAuthor = [];

    publications.forEach(function (pub) {
      if ((pub._labPeople || []).indexOf(person) === -1) return;
      var leadAuthor = (pub.fullAuthors || [])[0];
      if (leadAuthor && directory.match(leadAuthor) === person) firstAuthor.push(pub);
      else coAuthor.push(pub);
    });

    return { firstAuthor: firstAuthor, coAuthor: coAuthor };
  }

  async function loadAuthorPage() {
    var mount = document.getElementById('author-profile-root');
    if (!mount) return;

    var authorId = getQueryParam('author');
    if (!authorId) {
      mount.innerHTML = '<p class="author-empty">No author selected.</p>';
      return;
    }

    try {
      var results = await Promise.all([
        fetch('assets/data/members.json').then(function (res) { return res.json(); }),
        fetch('assets/data/publications.json').then(function (res) { return res.json(); }),
        fetch('assets/data/author-expertise.json').then(function (res) { return res.json(); }).catch(function () { return {}; }),
        fetch('assets/data/authors.json').then(function (res) { return res.json(); }).catch(function () { return { authors: [] }; })
      ]);

      var directory = window.LabPeople.build(results[0], results[3].authors || []);
      var person = directory.find(authorId);
      if (!person || !person.isActive) {
        renderInactivePage(person, mount);
        return;
      }

      var publications = results[1].publications || [];
      publications.forEach(function (pub) {
        pub._labPeople = directory.labAuthors(pub);
      });

      var author = profileFor(person);
      var papers = computeAuthorPapers(person, publications, directory);
      var expertise = summarizeExpertise(author, results[2] || {});

      renderAuthorPage(author, papers, expertise, mount);
    } catch (err) {
      console.error('Author profile load error:', err);
      mount.innerHTML = '<p class="author-empty">Could not load the author profile.</p>';
    }
  }

  document.addEventListener('DOMContentLoaded', loadAuthorPage);
})();
