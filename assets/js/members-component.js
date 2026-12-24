(function () {
  var sectionConfig = [
    { key: 'postdocs', containerId: 'postdocs-container' },
    { key: 'graduates', containerId: 'graduates-container' },
    { key: 'undergraduates', containerId: 'undergraduates-container' },
    { key: 'remoteInterns', containerId: 'remoteinterns-container' }
  ];

  var directory = null;

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Every current member gets a Research Stats link; alumni do not.
  function renderResearchStatsLink(memberName) {
    if (!directory) return '';
    var person = directory.find(window.LabPeople.slugify(memberName));
    if (!person || !person.isActive || person.isPI) return '';
    return '<p class="members-stats-link-wrap"><a class="members-stats-link" href="' + escapeHtml(directory.statsUrl(person, 'members')) + '">Research Stats</a></p>';
  }

  function renderProfileLinks(links) {
    if (!links) return '';
    var parts = [];

    if (links.twitter) {
      parts.push('<a href="' + links.twitter + '" target="_blank" rel="noopener noreferrer" class="icon brands fa-twitter" aria-label="Twitter"></a>');
    }
    if (links.scholar) {
      parts.push('<a href="' + links.scholar + '" target="_blank" rel="noopener noreferrer" class="icon solid fa-graduation-cap" aria-label="Google Scholar"></a>');
    }
    if (links.linkedin) {
      parts.push('<a href="' + links.linkedin + '" target="_blank" rel="noopener noreferrer" class="icon brands fa-linkedin" aria-label="LinkedIn"></a>');
    }

    return parts.join(' <span class="members-sep">|</span> ');
  }

  // Crop offsets are percentages of the shared avatar frame. Clamp to avoid exposed edges.
  function renderPortrait(member, group) {
    var crop = member.portrait || {};
    var zoom = Math.max(1, Math.min(5, Number(crop.zoom) || 1));
    var limit = (zoom - 1) * 50;
    function shift(value) { return Math.max(-limit, Math.min(limit, Number(value) || 0)); }
    var style = '--portrait-zoom:' + zoom + ';--portrait-x:' + shift(crop.shiftX) + '%;--portrait-y:' + shift(crop.shiftY) + '%';
    // A source-specific, feathered foreground matte in the 100×100 unzoomed cover frame.
    // The original photograph supplies the foreground; only the separate backdrop is colorized.
    // Replacing a source image invalidates its old matte, safely falling back to the original.
    var matte = crop.foregroundMask;
    var isolate = ['postdocs', 'graduates', 'undergraduates'].indexOf(group) !== -1 &&
      matte && matte.source === member.image && typeof matte.asset === 'string' &&
      new RegExp('^images/member-masks/[a-z0-9-]+[.](png|svg)$').test(matte.asset);
    var background = '';
    if (isolate) {
      style += ';--portrait-mask:url("/' + matte.asset + '")';
      background = '<img class="members-portrait-backdrop" src="' + escapeHtml(member.image) + '" alt="" aria-hidden="true" />';
    }
    return '<span class="members-portrait members-portrait--' + escapeHtml(group) +
      (isolate ? ' members-portrait--isolated' : '') + '" style="' + escapeHtml(style) + '">' +
      background + '<img class="' + (group === 'pi' ? 'members-pi-avatar' : 'members-avatar') +
      '" src="' + escapeHtml(member.image) + '" alt="' + escapeHtml(member.name) + '" />' +
      '</span>';
  }

  function renderPI(piList) {
    var container = document.getElementById('pi-container');
    if (!container) return;
    if (!piList || !piList.length) {
      container.innerHTML = '<p class="members-empty">No principal investigator listed.</p>';
      return;
    }

    container.innerHTML = piList
      .map(function (pi) {
        var positionLines = (pi.positionLines || [])
          .map(function (line) {
            return '<div>' + escapeHtml(line) + '</div>';
          })
          .join('');

        var contact = [
          '<a href="mailto:' + escapeHtml(pi.email || '') + '"><b>Email</b></a>',
          renderProfileLinks(pi.links)
        ]
          .filter(Boolean)
          .join(' <span class="members-sep">|</span> ');

        return (
          '<article class="members-pi-card">' +
          renderPortrait(pi, 'pi') +
          '  <div class="members-pi-content">' +
          '    <h2 class="members-name">' + escapeHtml(pi.name) + '</h2>' +
          renderResearchStatsLink(pi.name) +
          '    <div class="members-details">' + positionLines + '</div>' +
          '    <p class="members-links">' + contact + '</p>' +
          '  </div>' +
          '</article>'
        );
      })
      .join('');
  }

  function renderMemberCard(member, group) {
    var lines = [];

    if (member.role || member.email || member.links) {
      var top = [];
      if (member.role) top.push(escapeHtml(member.role));
      if (member.email) top.push('<a href="mailto:' + escapeHtml(member.email) + '"><b>Email</b></a>');
      var linkIcons = renderProfileLinks(member.links);
      if (linkIcons) top.push(linkIcons);
      lines.push(top.join(' <span class="members-sep">|</span> '));
    }

    if (member.affiliation) lines.push(escapeHtml(member.affiliation));
    if (member.research) lines.push('<span class="members-accent-label">Research</span> // ' + escapeHtml(member.research));
    if (member.loves) lines.push('<span class="members-accent-label">Loves</span> // ' + escapeHtml(member.loves));

    return (
      '<article class="members-card">' +
      renderPortrait(member, group) +
      '  <figcaption>' +
      '    <h2 class="members-name">' + escapeHtml(member.name) + '</h2>' +
      renderResearchStatsLink(member.name) +
      '    <div class="members-details">' + lines.map(function (line) { return '<div>' + line + '</div>'; }).join('') + '</div>' +
      '  </figcaption>' +
      '</article>'
    );
  }

  function renderSection(list, containerId, group) {
    var container = document.getElementById(containerId);
    if (!container) return;
    if (!list || !list.length) {
      container.innerHTML = '<p class="members-empty">No members listed.</p>';
      return;
    }

    container.innerHTML = list.map(function (member) { return renderMemberCard(member, group); }).join('');
  }

  function descriptionNow(item) {
    if (item.now && item.now.length > 0) {
      return '<span class="members-now-label">Now:</span> ' + escapeHtml(item.now);
    }
    return '';
  }

  function renderAlumni(list) {
    var container = document.getElementById('alumni-container');
    if (!container) return;
    if (!list || !list.length) {
      container.innerHTML = '<p class="members-empty">No alumni listed.</p>';
      return;
    }

    // Sort by joining term, not by departure date. Unknown semesters stay at the end of their year.
    function joiningTerm(item) {
      var value = item.joined || item.period || '';
      var match = value.match(/^(Spring|Summer|Fall)\s+(\d{4}|\d{2})/i);
      if (match) {
        var year = Number(match[2]) + (match[2].length === 2 ? 2000 : 0);
        var semester = match[1].toLowerCase();
        return { key: year * 4 + { spring: 1, summer: 2, fall: 3 }[semester], label: semester[0].toUpperCase() + semester.slice(1) + ' ' + year };
      }
      var yearOnly = value.match(/\b(20\d{2})\b/);
      return yearOnly ? { key: Number(yearOnly[1]) * 4, label: yearOnly[1] + ' (term unspecified)' } : { key: 0, label: 'Joining term unspecified' };
    }

    var roles = { postdoc: 'Postdoc', graduate: 'Graduate', reu: 'Undergraduate / REU' };
    var groups = [];
    list.slice().sort(function (a, b) {
      return joiningTerm(b).key - joiningTerm(a).key || a.name.localeCompare(b.name);
    }).forEach(function (a) {
      var term = joiningTerm(a);
      var group = groups[groups.length - 1];
      if (!group || group.key !== term.key) {
        group = { key: term.key, label: term.label, items: [] };
        groups.push(group);
      }
      group.items.push(a);
    });

    container.innerHTML = groups.map(function (group) {
      return '<div class="members-alumni-group">' +
        '<h3 class="members-alumni-title">' + escapeHtml(group.label) + '</h3>' +
        '<ul class="members-alumni-list">' +
        group.items.map(function (a) {
          var desc = a.description ? ' (' + escapeHtml(a.description) + ')' : '';
          var now = descriptionNow(a);
          return '<li><span class="members-alumni-role">' + escapeHtml(roles[a.category] || a.category) + '</span> ' +
            '<span class="members-alumni-entry">' + escapeHtml(a.name) + desc + '</span>' +
            (now ? ' <span class="members-alumni-now">' + now + '</span>' : '') + '</li>';
        }).join('') + '</ul></div>';
    }).join('');
  }

  async function loadMembers() {
    try {
      var results = await Promise.all([
        fetch('assets/data/members.json?v=background-20261224').then(function (res) { return res.json(); }),
        fetch('assets/data/authors.json').then(function (res) { return res.json(); }).catch(function () { return { authors: [] }; })
      ]);

      var data = results[0];
      directory = window.LabPeople.build(data, results[1].authors || []);

      renderPI(data.pi || []);
      sectionConfig.forEach(function (section) {
        renderSection(data[section.key] || [], section.containerId, section.key);
      });
      renderAlumni(data.alumni || []);
    } catch (err) {
      console.error('Members load error:', err);
    }
  }

  document.addEventListener('DOMContentLoaded', loadMembers);
})();
