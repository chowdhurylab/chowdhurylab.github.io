/* Shared publication media display for Publications and Research Stats. */
(function (root) {
  'use strict';
  var types = [
    ['press', 'Press', 'fa-newspaper'],
    ['tv', 'TV', 'fa-tv'],
    ['radio', 'Radio', 'fa-microphone'],
    ['institution', 'Institution', 'fa-university'],
    ['journal', 'Journal', 'fa-book-open'],
    ['funding', 'Funding', 'fa-award'],
    ['talks', 'Talks', 'fa-video'],
    ['policy', 'Policy', 'fa-file-alt']
  ];
  function safe(value) {
    return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function render(pub) {
    var seen = Object.create(null);
    var links = (Array.isArray(pub.extraLinks) ? pub.extraLinks : []).filter(function (link) {
      if (!link || !link.label || !/^https?:\/\//i.test(link.url || '') ||
          /^https?:\/\/(?:[^/]+\.)?phys\.org(?:\/|$)/i.test(link.url) || seen[link.url]) return false;
      seen[link.url] = true;
      return true;
    });
    if (!links.length) return '';
    var rows = [['paper', 'Paper coverage'], ['program', 'Related research coverage']].map(function (scope) {
      var scoped = links.filter(function (link) {
        return (link.scope === 'program' ? 'program' : 'paper') === scope[0];
      });
      if (!scoped.length) return '';
      var groups = types.map(function (type) {
        var group = scoped.filter(function (link) {
          var category = types.some(function (t) { return t[0] === link.category; }) ? link.category : 'press';
          return category === type[0];
        });
        if (!group.length) return '';
        return '<div class="publication-media-group media-' + type[0] + '" role="group" aria-label="' + type[1] + '">' +
          group.map(function (link) {
            return '<a class="publication-media-pill" href="' + safe(link.url) +
              '" target="_blank" rel="noopener noreferrer" title="' + safe(type[1] + ' · ' + scope[1]) +
              '" aria-label="' + safe(link.label + ' · ' + type[1] + ' · ' + scope[1]) + '">' +
              '<span class="icon solid ' + type[2] + '" aria-hidden="true"></span><span>' + safe(link.label) + '</span></a>';
          }).join('') + '</div>';
      }).join('');
      return '<div class="publication-media-row"><span class="publication-media-label">' + scope[1] +
        '</span><div class="publication-media-groups">' + groups + '</div></div>';
    }).join('');
    return '<div class="publication-media" role="group" aria-label="Media and recognition">' + rows + '</div>';
  }
  root.PublicationMedia = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
