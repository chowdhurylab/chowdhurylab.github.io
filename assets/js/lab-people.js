/*
  Lab people directory shared by the Publications, Members and Research Stats
  pages (and scripts/sync-publications.mjs).

  members.json is the single source of truth:
    - pi, postdocs, graduates, undergraduates, remoteInterns -> current members,
      whose Research Stats pages are active
    - alumni -> shown on their papers, but their Research Stats pages are off

  authors.json only adds spelling variants (e.g. "Riza Danudoro") used to
  recognise lab members in a paper's author list.
*/
(function (root) {
  var CURRENT_SECTIONS = ['pi', 'postdocs', 'graduates', 'undergraduates', 'remoteInterns'];

  function cleanName(name) {
    return String(name || '').replace(/,?\s*ph\.?\s*d\.?\s*$/i, '').replace(/\s+/g, ' ').trim();
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/,?\s*ph\.?d\.?/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function nameTokens(name) {
    return cleanName(name)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z\s-]/g, ' ')
      .replace(/-/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  function isSubset(small, large) {
    return small.every(function (token) {
      return large.indexOf(token) !== -1;
    });
  }

  /*
    Two spellings name the same person when they have the same words in any
    order ("Arunraj B" / "B. Arunraj"), the same first and last name
    ("Mohammad R. Zargar" / "Mohammad Reza Zargar"), or when every full word of
    one appears in the other and there are at least two
    ("Curwen Tan" / "Curwen Pei Hong Tan", "Brisa Calderon-Lopez" / "Brisa Lopez Calderon").
  */
  function sameName(a, b) {
    var left = nameTokens(a);
    var right = nameTokens(b);
    if (!left.length || !right.length) return false;
    if (left.slice().sort().join(' ') === right.slice().sort().join(' ')) return true;

    var leftFull = left.filter(function (token) { return token.length > 1; });
    var rightFull = right.filter(function (token) { return token.length > 1; });
    if (
      left.length >= 2 && right.length >= 2 &&
      left[0].length > 1 && left[0] === right[0] &&
      left[left.length - 1].length > 1 && left[left.length - 1] === right[right.length - 1]
    ) return true;

    if (leftFull.length >= 2 && rightFull.length >= 2) {
      return isSubset(leftFull, rightFull) || isSubset(rightFull, leftFull);
    }
    return false;
  }

  function build(membersData, authorRegistry) {
    var people = [];
    var byId = {};

    function addPerson(member, status, section) {
      var name = cleanName(member.name);
      var id = slugify(name);
      if (!id || byId[id]) return;
      var person = {
        id: id,
        name: name,
        memberName: member.name,
        status: status,
        section: section,
        isPI: section === 'pi',
        isActive: status === 'current',
        member: member,
        variants: [name].concat((member.nameAliases || []).map(cleanName).filter(Boolean))
      };
      byId[id] = person;
      (member.legacyIds || []).forEach(function (legacyId) { if (legacyId && !byId[legacyId]) byId[legacyId] = person; });
      people.push(person);
    }

    CURRENT_SECTIONS.forEach(function (section) {
      ((membersData && membersData[section]) || []).forEach(function (member) {
        addPerson(member, 'current', section);
      });
    });
    ((membersData && membersData.alumni) || []).forEach(function (member) {
      addPerson(member, 'alumni', 'alumni');
    });

    (authorRegistry || []).forEach(function (entry) {
      var person = byId[entry.id] || byId[slugify(entry.memberName)] || byId[slugify(entry.displayName)];
      if (!person) return;
      [entry.displayName, entry.memberName].concat(entry.fullNameVariants || []).forEach(function (variant) {
        var cleaned = cleanName(variant);
        if (cleaned && person.variants.indexOf(cleaned) === -1) person.variants.push(cleaned);
      });
    });

    /** The lab person a printed author name refers to, or null. */
    function match(printedName) {
      if (!printedName) return null;
      for (var i = 0; i < people.length; i += 1) {
        var person = people[i];
        for (var j = 0; j < person.variants.length; j += 1) {
          if (sameName(printedName, person.variants[j])) return person;
        }
      }
      return null;
    }

    /** Lab people on a paper, in author order, each listed once. */
    function labAuthors(pub) {
      var found = [];
      function add(person) {
        if (person && found.indexOf(person) === -1) found.push(person);
      }
      ((pub && pub.fullAuthors) || []).forEach(function (name) {
        add(match(name));
      });
      // Hand-curated names catch spellings the author list does not resolve.
      ((pub && pub.labMemberAuthors) || []).forEach(function (name) {
        add(match(name));
      });
      return found;
    }

    function statsUrl(person, from) {
      return '/author?author=' + encodeURIComponent(person.id) + (from ? '&from=' + encodeURIComponent(from) : '');
    }

    return {
      people: people,
      byId: byId,
      find: function (id) {
        return byId[id] || null;
      },
      match: match,
      labAuthors: labAuthors,
      statsUrl: statsUrl
    };
  }

  var api = { build: build, sameName: sameName, slugify: slugify, cleanName: cleanName };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LabPeople = api;
})(typeof window !== 'undefined' ? window : this);
