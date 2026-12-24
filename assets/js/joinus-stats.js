/* Live, deduplicated archive statistics for the first full lab year onward.
   Historical trainees include all current members and alumni, excluding PI. */
(function (root) {
  'use strict';
  var Search = typeof module !== 'undefined' && module.exports
    ? require('./publication-search.js') : root.PublicationSearch;
  var TOPICS = ['Health & therapeutics', 'Metals & enzyme design',
    'Molecular methods & transport', 'Metabolic systems'];
  var UNCLASSIFIED = 'Awaiting classification';
  function uniquePapers(publications) {
    return Search.dedupePublications(publications || []).filter(function (paper) {
      return /^(Article|Review Article)$/i.test(paper.articleType || '') &&
        Number.isInteger(Number(paper.year)) && Number(paper.year) >= 2023;
    });
  }
  function key(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  // Explicitly reviewed assignments override inference. Newly added records
  // can supply researchArea or be classified by distinct domain keywords.
  var rules = [
    /\b(virus|viral|vaccine|antiviral|epitope|antibody|immune escape|immunotherapy|cell therapy|drug discovery|drug delivery|therapeutics|nanomedicine|prrsv|coronavirus|influenza|parechovirus|kinase library)\b/g,
    /\b(lanthanides?|rare earth|lanmodulin|metal binding|metal separation|critical minerals|metalloenzymes?|enzyme kinetics|enzyme engineering|enzyme classification|hydrolases?|catalysis|catlog|catrange|realkcat)\b/g,
    /\b(conformer search|conformational sampling|protein structure|protein design|binding site prediction|binding affinity|porins?|nanopores?|mass transport|membrane transport|artificial cells|post translational modifications|image processing|structural biology)\b/g,
    /\b(metabolic model(s|ing)?|metabolic networks?|metabolic engineering|systems biology|flux balance|flux predictions|metabolism|methane mitigation|photosynthesis|microbial biosynthesis|immunometabolism)\b/g
  ];
  function inferTopic(paper) {
    if (TOPICS.indexOf(paper.researchArea) >= 0) return paper.researchArea;
    var text = key([paper.title].concat(paper.searchKeywords || [],paper.searchTopics || []).join(' '));
    var scores = rules.map(function (rule) {
      return new Set(text.match(rule) || []).size;
    });
    var max = Math.max.apply(null,scores);
    return max > 0 && scores.filter(function(s){return s===max;}).length === 1
      ? TOPICS[scores.indexOf(max)] : UNCLASSIFIED;
  }
  function isUndergraduate(person) {
    var category = String((person.member || {}).category || '').trim().toLowerCase();
    return person.section === 'undergraduates' ||
      (person.section === 'alumni' && /^(undergrad|undergraduate|reu)$/.test(category));
  }
  function compute(publications, directory, config) {
    var papers = uniquePapers(publications);
    var latest = papers.reduce(function (year,p) {return Math.max(year,Number(p.year));},0);
    var annual = [];
    for(var year=2023;latest && year<=latest;year++){
      annual.push({year:year,count:papers.filter(function(p){return Number(p.year)===year;}).length});
    }
    var reviewed = new Map(((config || {}).classifications || []).map(function(row){
      return [key(row.title),row.topic];
    }));
    var topics = {};
    TOPICS.forEach(function(topic){topics[topic]=0;});
    papers.forEach(function(paper){
      var topic = reviewed.get(key(paper.title));
      if(TOPICS.indexOf(topic)<0) topic=inferTopic(paper);
      topics[topic]=(topics[topic]||0)+1;
    });
    var entries=papers.map(function(p){
      var first=(p.fullAuthors||[])[0];
      return {people:directory.labAuthors(p).filter(function(person){return !person.isPI;}),
        lead:directory.match(first),leadKnown:!!first};
    });
    var members=directory.people.filter(function(p){return !p.isPI;});
    var contributions=members.map(function(p){
      var own=entries.filter(function(e){return e.people.indexOf(p)>=0 && e.leadKnown;});
      var lead=own.filter(function(e){return e.lead===p;}).length;
      var co=own.filter(function(e){return e.lead!==p;}).length;
      return {lead:lead,co:co,index:lead+co ? 10*co/(lead+co) : null};
    });
    var finite=contributions.filter(function(c){return c.index!==null;}).map(function(c){return c.index;});
    var undergraduateCoauthored = entries.filter(function(e){
      return e.leadKnown && e.people.some(function(p){return isUndergraduate(p) && e.lead!==p;});
    }).length;
    return {year:latest,total:papers.length,annual:annual,topics:topics,
      undergraduateCoauthored:undergraduateCoauthored,
      collaborationIndex:{min:finite.length?Math.min.apply(null,finite):null,
        max:finite.length?Math.max.apply(null,finite):null,withoutPapers:members.length-finite.length}};
  }
  var api={compute:compute,uniquePapers:uniquePapers};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else root.JoinUsStats=api;
})(typeof window!=='undefined'?window:this);
