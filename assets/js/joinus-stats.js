/* Aggregate results from the live archive and current + alumni directory.
   There is no reliable start/end-date history for every member, so historical
   member medians are cumulative, not divided by tenure or calendar years. */
(function (root) {
  'use strict';
  var Search = typeof module !== 'undefined' && module.exports
    ? require('./publication-search.js') : root.PublicationSearch;
  function uniquePapers(publications) {
    return Search.dedupePublications(publications || []).filter(function (paper) {
      return /^(Article|Review Article)$/i.test(paper.articleType || '') &&
        Number.isInteger(Number(paper.year)) && Number(paper.year) >= 2023;
    });
  }
  function median(values) {
    if (!values.length) return null;
    var sorted = values.slice().sort(function (a,b) {return a-b;});
    var middle = Math.floor(sorted.length/2);
    return sorted.length%2 ? sorted[middle] : (sorted[middle-1]+sorted[middle])/2;
  }
  function role(person) {
    if (person.isPI) return '';
    if (person.section === 'postdocs' || person.section === 'graduates' || person.section === 'undergraduates') return person.section;
    var category = String((person.member || {}).category || '').toLowerCase().trim();
    if (/postdoc|postdoctoral/.test(category)) return 'postdocs';
    if (/^(graduate|grad|phd|ms)$/.test(category)) return 'graduates';
    if (/^(reu|undergrad|undergraduate)$/.test(category)) return 'undergraduates';
    return '';
  }
  function compute(publications, directory) {
    var papers = uniquePapers(publications);
    var latest = papers.reduce(function (year,p) {return Math.max(year,Number(p.year));},0);
    var annual = [];
    for(var year=2023;latest && year<=latest;year++){
      annual.push({year:year,count:papers.filter(function(p){return Number(p.year)===year;}).length});
    }
    var entries=papers.map(function(p){
      var first=(p.fullAuthors||[])[0];
      return {people:directory.labAuthors(p).filter(function(person){return !person.isPI;}),
        lead:directory.match(first),leadKnown:!!first};
    });
    var people=directory.people.filter(function(p){return !p.isPI;});
    var counts=people.map(function(p){
      var own=entries.filter(function(e){return e.people.indexOf(p)>=0;});
      return {role:role(p),papers:own.length,co:own.filter(function(e){return e.leadKnown && e.lead!==p;}).length};
    });
    var cohorts=[
      {id:'postdocs',label:'Postdocs'},
      {id:'graduates',label:'Graduates'},
      {id:'undergraduates',label:'Undergrads / REUs'}
    ].map(function(r){
      var members=counts.filter(function(c){return c.role===r.id;});
      return {label:r.label,median:median(members.map(function(c){return c.papers;})),
        medianCo:median(members.map(function(c){return c.co;}))};
    });
    var multi=entries.filter(function(e){return e.people.length>=2;}).length;
    return {year:latest,total:papers.length,annual:annual,cohorts:cohorts,
      coauthorIndex:median(counts.map(function(c){return c.co;})),
      collaborationIndex:papers.length?multi/papers.length:0,multi:multi};
  }
  var api={compute:compute,uniquePapers:uniquePapers};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else root.JoinUsStats=api;
})(typeof window!=='undefined'?window:this);
