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
    var groups = types.map(function (type) {
      var group = links.filter(function (link) {
        var category = types.some(function (t) { return t[0] === link.category; }) ? link.category : 'press';
        return category === type[0];
      });
      if (!group.length) return '';
      return group.map(function (link) {
        var scope = link.scope === 'program' ? 'Related research coverage' : 'Paper coverage';
        var audiovisual = ['tv', 'radio', 'talks'].indexOf(type[0]) !== -1 ||
          /(?:youtube\.com|youtu\.be|vimeo\.com|\.mp[34](?:[?#]|$))/i.test(link.url);
        return '<a class="publication-media-pill' + (audiovisual ? ' is-av' : '') + '" href="' + safe(link.url) +
          '" target="_blank" rel="noopener noreferrer" title="' + safe(type[1] + ' · ' + scope) +
          '" aria-label="' + safe(link.label + ' · ' + type[1] + ' · ' + scope) + '">' +
          '<span class="icon solid ' + type[2] + '" aria-hidden="true"></span><span>' + safe(link.label) + '</span></a>';
      }).join('');
    }).join('');
    return '<div class="publication-media" role="group" aria-label="Media coverage">' +
      '<span class="publication-media-label">Media coverage</span>' +
      '<div class="publication-media-groups">' + groups + '</div></div>';
  }
  root.PublicationMedia = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
