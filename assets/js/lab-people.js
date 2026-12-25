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
      var name = cleanName(member.authorName || member.name);
      // The profile ID is independent of the public author spelling.
      var id = slugify(member.name);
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
        variants: [name, cleanName(member.name)].concat((member.nameAliases || []).map(cleanName).filter(Boolean))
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

    var matchCache = Object.create(null);
    /** The lab person a printed author name refers to, or null. */
    function match(printedName) {
      if (!printedName) return null;
      var tokens = nameTokens(printedName);
      var key = tokens.join(' ');
      if (!key) return null;
      if (Object.prototype.hasOwnProperty.call(matchCache, key)) return matchCache[key];
      // Exact, punctuation-normalized aliases take precedence over fuzzy matches.
      var exact = people.filter(function(person) {
        return person.variants.some(function(variant) { return nameTokens(variant).join(' ') === key; });
      });
      if (exact.length) return (matchCache[key] = exact.length === 1 ? exact[0] : null);
      var candidates = people.filter(function(person) {
        return person.variants.some(function(variant) { return sameName(printedName, variant); });
      });
      // Never silently choose a person when multiple lab members match.
      return (matchCache[key] = candidates.length === 1 ? candidates[0] : null);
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
      // Only use curated tags when an actual author list is unavailable.
      if (!((pub && pub.fullAuthors) || []).length) {
        ((pub && pub.labMemberAuthors) || []).forEach(function (name) { add(match(name)); });
      }
      return found;
    }

    function canonicalName(printedName) {
      var person = match(printedName);
      return person ? person.name : printedName;
    }

    // Keep publisher spellings for provenance, canonicalize display names and
    // rebuild the lab author list from the actual ordered byline.
    function normalizePublication(pub) {
      var raw = pub.fullAuthors || [];
      if (!raw.length) return pub;
      var names = raw.map(canonicalName);
      var copy = Object.assign({}, pub, { fullAuthors: names });
      if (!copy.sourceFullAuthors && names.some(function(name, i) { return name !== raw[i]; })) {
        copy.sourceFullAuthors = raw.slice();
      }
      copy.labMemberAuthors = labAuthors(copy).map(function(person) { return person.name; });
      return copy;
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
      canonicalName: canonicalName,
      normalizePublication: normalizePublication,
      statsUrl: statsUrl
    };
  }

  var api = { build: build, sameName: sameName, slugify: slugify, cleanName: cleanName };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LabPeople = api;
})(typeof window !== 'undefined' ? window : this);
