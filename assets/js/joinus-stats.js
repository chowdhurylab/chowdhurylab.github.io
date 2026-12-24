/* Live applicant-facing aggregate statistics from the same directory and
   publication list used by Research Stats. No individual rankings. */
(function (root) {
  'use strict';
  function key(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function uniquePapers(publications) {
    var titles = new Set(), dois = new Set();
    return (publications || []).filter(function (paper) {
      if (!/^(Article|Review Article)$/i.test(paper.articleType || '') || !Number.isInteger(Number(paper.year)) || Number(paper.year) < 2023) return false;
      var title = key(paper.title), doi = String(paper.doi || '').toLowerCase();
      if (!title || titles.has(title) || (doi && dois.has(doi))) return false;
      titles.add(title);
      if (doi) dois.add(doi);
      return true;
    });
  }
  function mean(values) {
    return values.length ? values.reduce(function (sum, n) { return sum + n; }, 0) / values.length : 0;
  }
  function median(values) {
    if (!values.length) return 0;
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  }
  function sd(values) {
    var avg = mean(values);
    return Math.sqrt(mean(values.map(function (n) { return Math.pow(n - avg, 2); })));
  }
  function compute(publications, directory, config) {
    config = config || {};
    var papers = uniquePapers(publications);
    var latest = papers.reduce(function (year, p) { return Math.max(year, Number(p.year)); }, 0);
    var annual = [];
    for (var year = 2023; latest && year <= latest; year++) {
      annual.push({year: year, count: papers.filter(function (p) { return Number(p.year) === year; }).length});
    }
    var previous = annual.slice(0, -1).map(function (row) { return row.count; });
    var latestPapers = papers.filter(function (p) { return Number(p.year) === latest; });
    var preprints = latestPapers.filter(function (p) { return /^(arxiv|biorxiv|medrxiv|research square|chemrxiv|ssrn|preprints\.org)$/i.test(String(p.journal || '').trim()); }).length;
    var current = latestPapers.map(function (paper) {
      return {
        people: directory.labAuthors(paper).filter(function (person) { return !person.isPI; }),
        lead: directory.match((paper.fullAuthors || [])[0]),
        leadKnown: !!(paper.fullAuthors || [])[0]
      };
    });
    var cohorts = [{section:'postdocs',label:'Postdocs'},{section:'graduates',label:'Graduates'},{section:'undergraduates',label:'Undergrads'}];
    var allCo = [];
    var roleStats = cohorts.map(function (cohort) {
      var members = directory.people.filter(function (p) { return p.isActive && p.section === cohort.section; });
      var counts = members.map(function (person) {
        return current.filter(function (p) { return p.people.indexOf(person) >= 0; }).length;
      });
      var co = members.map(function (person) {
        return current.filter(function (p) { return p.leadKnown && p.lead !== person && p.people.indexOf(person) >= 0; }).length;
      });
      allCo = allCo.concat(co);
      return {label:cohort.label,n:members.length,median:median(counts),sd:sd(counts),meanCo:mean(co)};
    });
    var multi = current.filter(function (p) { return p.people.length >= 2; }).length;
    var first = current.filter(function (p) { return p.lead && !p.lead.isPI && p.people.indexOf(p.lead) >= 0; }).length;
    var portfolioYear = Number(config.portfolioYear) || latest;
    var classifications = new Map((config.classifications || []).map(function (r) { return [key(r.title),r]; }));
    var portfolioPapers = papers.filter(function (p) { return Number(p.year) === portfolioYear; });
    var modes = {experiment:0,model:0,unclassified:0};
    var topics = {};
    var evidence = [];
    portfolioPapers.forEach(function (paper) {
      var entry = classifications.get(key(paper.title));
      var mode = entry && (entry.mode === 'experiment' || entry.mode === 'model') ? entry.mode : 'unclassified';
      var topic = entry && entry.topic || 'Unclassified';
      modes[mode]++;
      topics[topic] = (topics[topic] || 0) + 1;
      evidence.push({title:paper.title,mode:mode,topic:topic,note:entry && entry.evidence || 'Awaiting review',link:entry && entry.source || paper.link});
    });
    return {year:latest,total:current.length,preprints:preprints,journalPapers:current.length-preprints,annual:annual,priorMedian:median(previous),priorSD:sd(previous),
      cohorts:roleStats,meanCo:mean(allCo),medianCo:median(allCo),trainees:allCo.length,multi:multi,first:first,
      portfolioYear:portfolioYear,portfolioTotal:portfolioPapers.length,modes:modes,topics:topics,evidence:evidence};
  }
  var api = {compute:compute,uniquePapers:uniquePapers};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.JoinUsStats = api;
})(typeof window !== 'undefined' ? window : this);
