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
    return '<a class="members-pill members-stats-link" href="' + escapeHtml(directory.statsUrl(person, 'members')) + '">Research Stats</a>';
  }

  // Crop offsets are percentages of the shared avatar frame. Clamp to avoid exposed edges.
  function renderPortrait(member, group) {
    var crop = member.portrait || {};
    var zoom = Math.max(1, Math.min(5, Number(crop.zoom) || 1));
    var limit = (zoom - 1) * 50;
    function shift(value) { return Math.max(-limit, Math.min(limit, Number(value) || 0)); }
    var style = '--portrait-zoom:' + zoom + ';--portrait-x:' + shift(crop.shiftX) + '%;--portrait-y:' + shift(crop.shiftY) + '%';
    // Display the unaltered source photograph with the existing portrait crop.
    return '<span class="members-portrait members-portrait--' + escapeHtml(group) +
      '" style="' + escapeHtml(style) + '">' +
      '<img class="' + (group === 'pi' ? 'members-pi-avatar' : 'members-avatar') +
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

        var contact = renderSocialIcons(pi) + renderEmailIcon(pi);
        var joined = pi.joinedYear ? 'Joined ' + escapeHtml(pi.joinedYear) : '';
        return (
          '<article class="members-pi-card">' +
          renderPortrait(pi, 'pi') +
          '  <div class="members-pi-content">' +
          '    <h2 class="members-name">' + escapeHtml(pi.name) + '</h2>' +
          renderResearchStatsLink(pi.name) +
          '    <div class="member-joined">' + joined + '</div>' +
          '    <div class="members-details">' + positionLines + '</div>' +
          '    <div class="members-card-pills members-pi-pills">' + contact + '</div>' +
          '  </div>' +
          '</article>'
        );
      })
      .join('');
  }

  function renderSocialIcons(member) {
    var links = member.links || {};
    var name = String(member.displayName || member.name || '')
      .replace(/,?\s*PhD\s*$/i, '').replace(/\s*\([^)]*\)\s*$/, '').trim();
    var networks = [
      { key: 'linkedin', label: 'LinkedIn', icon: 'brands fa-linkedin-in',
        fallback: 'https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(name + ' Iowa State University') },
      { key: 'scholar', label: 'Google Scholar', icon: 'solid fa-graduation-cap' },
      { key: 'twitter', label: 'Twitter', icon: 'brands fa-twitter' }
    ];
    return networks.map(function (network) {
      var direct = /^https?:\/\//i.test(links[network.key] || '');
      var url = direct ? links[network.key] : network.fallback;
      if (!url) return '';
      var label = direct ? name + ' on ' + network.label : 'Search ' + network.label + ' for ' + name;
      return '<a class="members-pill members-social-circle" href="' + escapeHtml(url) +
        '" data-profile-source="' + (direct ? 'direct' : 'search') + '" aria-label="' + escapeHtml(label) +
        '" title="' + escapeHtml(label) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="icon ' + network.icon + '" aria-hidden="true"></span></a>';
    }).join('');
  }

  function renderEmailIcon(member) {
    var email = String(member.email || '').trim();
    if (!/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) return '';
    var name = member.displayName || member.name;
    var label = 'Email ' + name;
    return '<a class="members-pill members-social-circle members-email-circle" href="mailto:' + escapeHtml(email) +
      '" aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label) +
      '"><span class="icon solid fa-envelope" aria-hidden="true"></span></a>';
  }

  function renderMemberCard(member, group) {
    // Use the canonical name for the shared directory and its stable Research Stats URL.
    var name = member.displayName || member.name;
    var department = member.department || (group === 'postdocs' ? '' :
      String(member.role || '').replace(/^(Graduate Research Assistant|PhD candidate|Major:)\s*[,:(]?\s*/i, '').replace(/\)$/, ''));
    var education = escapeHtml(member.educationDisplay || member.affiliation);
    var joined = member.joinedYear ? 'Joined ' + escapeHtml(member.joinedYear) : '';
    var research = member.research ? '<span class="members-accent-label">Research/</span> ' +
      escapeHtml(member.researchDisplay || member.research) : '';
    var loves = member.loves ? '<span class="members-loves-label">Loves/</span> ' +
      escapeHtml(member.lovesDisplay || member.loves) : '';
    var stats = renderResearchStatsLink(member.name);
    var socials = renderSocialIcons(member) + renderEmailIcon(member);
    return (
      '<article class="members-card">' +
      renderPortrait(member, group) +
      '<div class="members-card-caption">' +
      '<h2 class="members-name">' + escapeHtml(name) + '</h2>' +
      '<div class="members-structured-details">' +
      '<div class="member-joined">' + joined + '</div>' +
      (department ? '<div class="member-department">' + escapeHtml(department) + '</div>' : '') +
      (stats || socials ? '<div class="member-stats">' + stats + socials + '</div>' : '') +
      (education ? '<div class="member-education" title="' + escapeHtml(member.affiliation) + '">' + education + '</div>' : '') +
      '<div class="member-research" title="' + escapeHtml(member.research) + '">' + research + '</div>' +
      (loves ? '<div class="member-loves" title="' + escapeHtml(member.loves) + '">' + loves + '</div>' : '') +
      '</div>' +
      '</div></article>'
    );
  }

  // Earliest joining year first, keeping the established order within ties.
  // Unknown years follow documented years rather than implying seniority.
  function sortBySeniority(list) {
    function year(member) {
      var value = Number(member.joinedYear);
      return Number.isInteger(value) && value > 0 ? value : Infinity;
    }
    return (list || []).map(function(member, index) {
      return {member: member, index: index};
    }).sort(function(a, b) {
      return (year(a.member) - year(b.member)) || (a.index - b.index);
    }).map(function(item) { return item.member; });
  }

  function renderSection(list, containerId, group) {
    var container = document.getElementById(containerId);
    if (!container) return;
    if (!list || !list.length) {
      container.innerHTML = '<p class="members-empty">No members listed.</p>';
      return;
    }

    container.innerHTML = sortBySeniority(list).map(function (member) { return renderMemberCard(member, group); }).join('');
  }

  function descriptionNow(item) {
    if (item.now && item.now.length > 0) {
      return '<span class="members-now-label">Now:</span> ' + escapeHtml(item.now);
    }
    return '';
  }

  function renderAlumni(list, mode) {
    var container = document.getElementById('alumni-container');
    if (!container) return;
    var totalLabel = document.getElementById('alumni-total');
    if (totalLabel) totalLabel.textContent = ' (' + (list || []).length + ')';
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
    var byRole = mode === 'role';
    var roleOrder = { postdoc: 0, graduate: 1, reu: 2 };
    var groups = [];
    list.slice().sort(function (a, b) {
      if (byRole) {
        var rank = (roleOrder[a.category] ?? 3) - (roleOrder[b.category] ?? 3);
        if (rank) return rank;
      }
      return joiningTerm(b).key - joiningTerm(a).key || a.name.localeCompare(b.name);
    }).forEach(function (a) {
      var term = joiningTerm(a);
      var group = groups[groups.length - 1];
      var key = byRole ? a.category : term.key;
      if (!group || group.key !== key) {
        group = { key: key, label: byRole ? (roles[a.category] || a.category) : term.label, items: [] };
        groups.push(group);
      }
      group.items.push(a);
    });

    container.innerHTML = groups.map(function (group) {
      return '<div class="members-alumni-group">' +
        '<h3 class="members-alumni-title' + (byRole && group.key === 'reu' ? ' members-alumni-title--reu' : '') + '">' + escapeHtml(group.label) + ' (' + group.items.length + ')</h3>' +
        '<ul class="members-alumni-list">' +
        group.items.map(function (a) {
          var desc = a.description ? ' <span class="members-alumni-program">(' + escapeHtml(a.description) + ')</span>' : '';
          var now = descriptionNow(a);
          var tenure = a.ended ? ' <span class="members-alumni-tenure">· through ' + escapeHtml(a.ended) + '</span>' : '';
          return '<li>' + (byRole ? '<span class="members-alumni-term">' + escapeHtml(joiningTerm(a).label) + '</span> ' : '') + '<span class="members-alumni-role members-alumni-role--' + escapeHtml(a.category) + '">' + escapeHtml(a.category === 'graduate' && a.degree ? 'Graduate (' + a.degree + ')' : (roles[a.category] || a.category)) + '</span> ' +
            '<strong class="members-alumni-entry">' + escapeHtml(a.name) + '</strong>' + desc + tenure +
            (now ? ' <span class="members-alumni-now">' + now + '</span>' : '') + '</li>';
        }).join('') + '</ul></div>';
    }).join('');
  }

  async function loadMembers() {
    try {
      var results = await Promise.all([
        fetch('assets/data/members.json?v=zoomed-portrait-20261228').then(function (res) { return res.json(); }),
        fetch('assets/data/authors.json?v=canonical-names-20261225').then(function (res) { return res.json(); }).catch(function () { return { authors: [] }; })
      ]);

      var data = results[0];
      directory = window.LabPeople.build(data, results[1].authors || []);

      renderPI(data.pi || []);
      sectionConfig.forEach(function (section) {
        renderSection(data[section.key] || [], section.containerId, section.key);
      });
      var alumni = data.alumni || [];
      var byYearButton = document.getElementById('alumni-sort-year');
      var byRoleButton = document.getElementById('alumni-sort-role');
      function setAlumniView(mode) {
        if (byYearButton) byYearButton.setAttribute('aria-pressed', String(mode === 'year'));
        if (byRoleButton) byRoleButton.setAttribute('aria-pressed', String(mode === 'role'));
        renderAlumni(alumni, mode);
      }
      if (byYearButton) byYearButton.addEventListener('click', function () { setAlumniView('year'); });
      if (byRoleButton) byRoleButton.addEventListener('click', function () { setAlumniView('role'); });
      setAlumniView('year');
    } catch (err) {
      console.error('Members load error:', err);
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = {sortBySeniority: sortBySeniority};
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', loadMembers);
})();
