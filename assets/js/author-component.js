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
      joinedYear: member.joinedYear || '',
      role: member.role || (person.isPI ? 'Principal Investigator' : ''),
      affiliation: member.affiliation || (member.positionLines ? member.positionLines.join(' · ') : ''),
      bio: member.research ? 'Research focus: ' + member.research + '.' : '',
      research: member.research || '',
      // Ella's hobbies were explicitly removed from her Research Stats profile only.
      loves: person.id === 'ella-salehi' ? '' : (member.lovesDisplay || member.loves || ''),
      links: member.links || {}
    };
  }

  // Primary research themes inferred from each paper's title and indexed context.
  // Specific scientific domains precede broader computational methods.
  var TOPIC_RULES = [
    ['Critical minerals & metal binding', /\b(?:rare earth|lanthanid\w*|lanmodulin|critical mineral\w*|metal (?:binding|selectivity|separation|coordination)|dysprosium|neodymium|ree separation)\b/i],
    ['Methanogenesis & metalloenzymes', /\b(?:methanogen\w*|methane mitigation|enteric methane|methyl coenzyme reductase|metalloenzym\w*|f430)\b/i],
    ['Quantum chemistry & conformer sampling', /\b(?:fastcrest|conform\w* (?:search\w*|sampling)|semiempirical|electronic structure|quantum chemistry|gfn2)\b/i],
    ['Peptide biophysics', /\b(?:cyclic peptides?|macrocycles?|cyclome\w*|replica exchange)\b/i],
    ['Enzyme kinetics & engineering', /\b(?:enzyme (?:kinetics|kinetic|engineering|variant|classification|evolution|activity)|cataly\w*|catrange|catlog|realkcat|kcat|hydrolases?|adenylation domain|thioesterase|directed evolution)\b/i],
    ['Biological imaging', /\b(?:image analysis|histology|computer vision|receptor mapping|pixf|biological imaging)\b/i],
    ['Immunology & immunotherapy', /\b(?:car t|cell therapy|immunotherapy|cgAS.sting|immune signaling|ulcerative colitis|inflammatory bowel)\b/i],
    ['Virology & vaccines', /\b(?:virus|viruses|viral|virology|vaccine\w*|parechovirus|coronavirus|prrsv|sars.cov.2|influenza|norovirus|immunoinformatics|epitope\w*|antibody)\b/i],
    ['Metabolic modeling & biomanufacturing', /\b(?:metabol\w*|flux balance|flux prediction\w*|systems biology|biomanufacturing|photosynthe\w*|microbial biosynthesis|fatty acid\w*|genome.scale model\w*)\b/i],
    ['Membranes & molecular transport', /\b(?:membrane\w*|porin\w*|nanopore\w*|water channel\w*|permeation|permeability|nanoreactor\w*|foldamer\w*)\b/i],
    ['Drug discovery & delivery', /\b(?:drug\w*|polypharmacology|kinase\w*|nanomedicine|polymer therapeutic\w*|microrna|protein ligand)\b/i],
    ['Protein interactions & structural AI', /\b(?:protein.protein|protein binding|binding affin\w*|binding site\w*|protein language model\w*|structure prediction|protein folding|seq2bind|twin peaks|rgn2|structural bioinformatics)\b/i],
    ['Protein design & biosensors', /\b(?:protein design|protein engineering|biosensor\w*|sequence optimization|ipro|synthetic biology|protein structure)\b/i],
    ['Plant biology', /\b(?:plant biology|switchgrass|flowering|genetic regulation)\b/i],
    ['Environmental & process engineering', /\b(?:water treatment|filtration|filter\w*|photocataly\w*|biodiesel|renewable fuel\w*|biomass conversion|process optimization)\b/i],
    ['Synthetic cells & biomaterials', /\b(?:synthetic cells|artificial cells|biomimetic materials|biomaterials)\b/i],
    ['Physics & cosmology', /\b(?:cosmology|black holes|gravitation|gauss.bonnet)\b/i],
    ['Computational biology & AI', /\b(?:machine learning|deep learning|reinforcement learning|computational biology|algorithms?|computational modeling|molecular simulations|molecular dynamics)\b/i]
  ];
  function normalizeContext(value) {
    return String(value || '').replace(/[‐‑‒–—−]/g, '-').replace(/[-_/]/g,' ').toLowerCase();
  }
  function classifyPaper(pub) {
    var title = normalizeContext(pub.title);
    var context = normalizeContext([pub.title, (pub.searchKeywords || []).join(' '), pub.abstract || '', (pub.keywords || []).join ? (pub.keywords || []).join(' ') : pub.keywords].join(' '));
    // Use the complete indexed context, rather than the member's stated research interests.
    // A paper receives one primary domain so the shares do not double count it.
    // Domain-specific exceptions resolve overlapping title terms.
    if (/\b(?:cyclome\w*|cyclic peptides?)\b/.test(title)) return 'Peptide biophysics';
    if (/\b(?:fastcrest|conformer search\w*)\b/.test(title)) return 'Quantum chemistry & conformer sampling';
    if (/\b(?:biosensor\w*)\b/.test(title)) return 'Protein design & biosensors';
    if (/\b(?:artificial cells)\b/.test(title)) return 'Synthetic cells & biomaterials';
    if (/\b(?:flowering|switchgrass)\b/.test(title)) return 'Plant biology';
    if (/\b(?:pathogen removal|virus removal|water treatment|photocatalytic|biodiesel)\b/.test(title)) return 'Environmental & process engineering';
    for (var i = 0; i < TOPIC_RULES.length; i++) {
      if (TOPIC_RULES[i][1].test(context)) return TOPIC_RULES[i][0];
    }
    return 'Other research';
  }
  function summarizeExpertise(papers) {
    var counts = new Map(), seen = new Set(), total = 0;
    (papers.firstAuthor || []).concat(papers.coAuthor || []).forEach(function(pub) {
      var key = String(pub.doi || pub.title || pub.link || '').trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      var topic = classifyPaper(pub);
      counts.set(topic, (counts.get(topic) || 0) + 1);
      total++;
    });
    if (!total) return { items: [] };
    var ranked = Array.from(counts, function(entry) { return { label: entry[0], count: entry[1] }; })
      .sort(function(a,b) { return b.count-a.count || a.label.localeCompare(b.label); });
    var items = ranked.slice(0,5);
    if (ranked.length > 5) items.push({ label: 'Other topics', count: ranked.slice(5).reduce(function(sum,item){return sum+item.count;},0), other:true });
    // Largest-remainder rounding preserves an exact 100% total.
    var remaining = 100;
    items.forEach(function(item) {
      var exact = 100*item.count/total;
      item.value = Math.floor(exact); item.remainder = exact-item.value; remaining -= item.value;
    });
    items.slice().sort(function(a,b){return b.remainder-a.remainder;}).slice(0,remaining).forEach(function(item){item.value++;});
    return { items: items };
  }

  function buildPieGradient(items) {
    var total = items.reduce(function (sum, item) { return sum + (Number(item.value) || 0); }, 0) || 1;
    var current = 0;
    var stops = items.map(function (item, index) {
      var value = Number(item.value) || 0;
      var start = (current / total) * 100;
      current += value;
      var end = (current / total) * 100;
      var color = item.other ? '#b6b6b6' : PIE_COLORS[index % PIE_COLORS.length];
      return color + ' ' + start + '% ' + end + '%';
    });
    return 'conic-gradient(' + stops.join(', ') + ')';
  }

  function renderLinks(author) {
    var links = [], profiles = author.links || {};
    [
      ['scholar','Google Scholar','solid fa-graduation-cap'],
      ['linkedin','LinkedIn','brands fa-linkedin'],
      ['twitter','Twitter','brands fa-twitter']
    ].forEach(function(network) {
      var url = profiles[network[0]];
      if (!/^https?:\/\//i.test(url || '')) return;
      links.push('<a class="author-link-chip" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer"><span class="icon ' + network[2] + '" aria-hidden="true"></span><span>' + network[1] + '</span></a>');
    });
    var email = String(author.email || '').trim();
    if (/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) links.push('<a class="author-link-chip author-email-chip" href="mailto:' + escapeHtml(email) + '"><span class="icon solid fa-envelope" aria-hidden="true"></span><span>Email</span></a>');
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
    if (!items.length) return '<p class="author-empty">No publications listed yet.</p>';
    return '' +
      '<div class="author-pie-wrap">' +
      '  <div class="author-pie" style="background:' + buildPieGradient(items) + '"></div>' +
      '  <div class="author-pie-legend">' + items.map(function (item, index) {
        return '' +
          '<div class="author-pie-legend-item">' +
          '  <span class="author-pie-swatch" style="background:' + (item.other ? '#b6b6b6' : PIE_COLORS[index % PIE_COLORS.length]) + '"></span>' +
          '  <span class="author-pie-label">' + escapeHtml(item.label) + '</span>' +
          '  <span class="author-pie-value">' + escapeHtml(String(item.value)) + '%</span>' +
          '</div>';
      }).join('') + '</div>' +
      '</div>';
  }

  function renderPaperList(list, person, directory) {
    if (!list.length) return '<p class="author-empty">No papers in this category yet.</p>';

    return '<div class="author-paper-group">' + list.map(function (pub) {
      function highlight(name) {
        var matched = directory.match(name), safe = escapeHtml(matched ? matched.name : name);
        if (matched === person) return '<strong class="author-paper-subject">' + safe + '</strong>';
        if (!matched) return '<span class="author-paper-author">' + safe + '</span>';
        if (matched.isActive) {
          return '<a class="author-paper-author author-paper-colleague author-paper-person-link" href="' +
            escapeHtml(directory.statsUrl(matched, 'members')) + '">' + safe + '</a>';
        }
        return '<span class="author-paper-author author-paper-colleague">' + safe + '</span>';
      }
      var authorLine = (pub.fullAuthors && pub.fullAuthors.length)
        ? pub.fullAuthors.map(highlight).join(', ')
        : highlight(pub.authors);
      return '' +
        '<article class="author-paper-card">' +
        '  <div class="author-paper-meta">' + escapeHtml(pub.year) + ' · <span class="author-paper-journal">' + escapeHtml(pub.journal) + '</span></div>' +
        '  <h3 class="author-paper-title">' + escapeHtml(pub.title) + '</h3>' +
        '  <div class="author-paper-meta author-paper-authors">' + authorLine + '</div>' +
        '  <a class="author-paper-link" href="' + escapeHtml(pub.link) + '" target="_blank" rel="noopener noreferrer"><span class="icon solid fa-chevron-circle-right" aria-hidden="true"></span> View publication</a>' +
        (window.PublicationMedia ? window.PublicationMedia.render(pub) : '') +
        '</article>';
    }).join('') + '</div>';
  }

  function backLink() {
    return '<a class="author-back-link" href="/members"><span class="icon solid fa-chevron-left" aria-hidden="true"></span><span style="font-weight:700">Members</span></a>';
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

  function renderPortrait(author, person) {
    var src = escapeHtml(author.image || 'images/rz.png');
    var alt = escapeHtml(author.fullName || author.name);
    var crop = person && person.isPI && person.member && person.member.portrait;
    if (!crop) return '<img class="author-hero-image" src="' + src + '" alt="' + alt + '">';
    var zoom = Math.max(1, Math.min(5, Number(crop.zoom) || 1));
    var limit = (zoom - 1) * 50;
    function shift(value) { return Math.max(-limit, Math.min(limit, Number(value) || 0)); }
    return '<div class="author-hero-image author-pi-portrait" style="overflow:hidden;position:relative">' +
      '<img src="' + src + '" alt="' + alt + '" style="width:100%;height:100%;object-fit:cover;display:block;transform:translate(' +
      shift(crop.shiftX) + '%,' + shift(crop.shiftY) + '%) scale(' + zoom + ')">' +
      '</div>';
  }

  function renderAuthorPage(author, papers, expertise, mount, person, directory) {
    mount.innerHTML = '' +
      backLink() +
      '<div class="author-hero">' +
      renderPortrait(author, person) +
      '  <div class="author-hero-copy">' +
      '    <h1 class="author-name">' + escapeHtml(author.fullName || author.name) + '</h1>' +
      (author.joinedYear ? '<p class="author-joined">Joined ' + escapeHtml(author.joinedYear) + '</p>' : '') +
      '    <p class="author-role">' + escapeHtml(author.role || 'Author') + '</p>' +
      (author.affiliation ? '<p class="author-affiliation">' + escapeHtml(author.affiliation) + '</p>' : '') +
      (author.research ? '<p class="author-bio"><strong>Research focus:</strong> ' + escapeHtml(author.research.replace(/\.+$/, '')) + '.</p>' : '') +
      (author.loves ? '<p class="author-loves">Loves: ' + escapeHtml(author.loves.replace(/\.+$/, '')) + '.</p>' : '') +
      '    <div class="author-links">' + renderLinks(author) + '</div>' +
      '  </div>' +
      '</div>' +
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
      renderPaperList(papers.firstAuthor, person, directory) +
      '  </section>' +
      '  <section class="author-panel">' +
      '    <h2 class="author-panel-title">Co-author papers</h2>' +
      renderPaperList(papers.coAuthor, person, directory) +
      '  </section>' +
      '</div>';
  }

  function computeAuthorPapers(person, publications, directory) {
    var firstAuthor = [];
    var coAuthor = [];

    publications.forEach(function (pub) {
      if (directory.labAuthors(pub).indexOf(person) === -1) return;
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
        fetch('assets/data/members.json?v=zoomed-portrait-20261228').then(function (res) { return res.json(); }),
        fetch('assets/data/publications.json?v=media-20261226').then(function (res) { return res.json(); }),
        fetch('assets/data/authors.json?v=canonical-names-20261225').then(function (res) { return res.json(); }).catch(function () { return { authors: [] }; })
      ]);

      var directory = window.LabPeople.build(results[0], results[2].authors || []);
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
      var expertise = summarizeExpertise(papers);

      renderAuthorPage(author, papers, expertise, mount, person, directory);
    } catch (err) {
      console.error('Author profile load error:', err);
      mount.innerHTML = '<p class="author-empty">Could not load the author profile.</p>';
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { classifyPaper: classifyPaper, summarizeExpertise: summarizeExpertise, renderPieChart: renderPieChart, computeAuthorPapers: computeAuthorPapers, renderPaperList: renderPaperList, profileFor: profileFor, renderAuthorPage: renderAuthorPage };
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', loadAuthorPage);
})();
