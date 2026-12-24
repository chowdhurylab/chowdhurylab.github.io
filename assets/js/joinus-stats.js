/* Live, deduplicated archive statistics for the first full lab year onward.
   Authorship frequency includes current members and alumni with publications, excluding PI. */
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
  // One card per tool in the two public studio directories.
  function studioToolCount(inventory) {
    var counts = ['pixf','structf'].map(function(suite) {
      return inventory && inventory[suite] && inventory[suite].count;
    });
    return counts.every(function(n){return Number.isSafeInteger(n) && n>0;})
      ? counts[0]+counts[1] : null;
  }
  function compute(publications, directory, config, inventory) {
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
      return {people:directory.labAuthors(p),
        lead:directory.match(first),leadKnown:!!first};
    });
    // Aggregate anonymously, keeping either zero axis but omitting (0, 0).
    var bins = new Map(), xMax = 0, yMax = 0, maxFrequency = 0;
    directory.people.filter(function(p){return !p.isPI;}).forEach(function(p){
      var own=entries.filter(function(e){return e.people.indexOf(p)>=0 && e.leadKnown;});
      var lead=own.filter(function(e){return e.lead===p;}).length;
      var co=own.length-lead;
      if (!lead && !co) return;
      var k=lead+','+co, bin=bins.get(k)||{lead:lead,co:co,count:0};
      bin.count++;
      bins.set(k,bin);
      xMax=Math.max(xMax,lead);
      yMax=Math.max(yMax,co);
      maxFrequency=Math.max(maxFrequency,bin.count);
    });
    var cells=Array.from(bins.values()).sort(function(a,b){return a.lead-b.lead || a.co-b.co;});
    var undergraduateCoauthored = entries.filter(function(e){
      return e.leadKnown && e.people.some(function(p){return isUndergraduate(p) && e.lead!==p;});
    }).length;
    function documentedCount(collection) {
      var rows=(collection || {}).records || [];
      return {count:new Set(rows.filter(function(row){return row.id && row.year>=2023 && (row.students || []).length;}).map(function(row){return row.id;})).size,complete:!!(collection || {}).complete};
    }
    return {year:latest,total:papers.length,annual:annual,topics:topics,
      studentConferencePresentations:documentedCount((config || {}).conferencePresentations),
      undergraduateTools:{count:studioToolCount(inventory),complete:studioToolCount(inventory)!==null},
      undergraduateCoauthored:undergraduateCoauthored,
      collaborationPhase:{xMax:xMax>5?xMax+1:5,yMax:yMax>10?yMax+1:10,maxFrequency:maxFrequency,cells:cells}};
  }
  var api={compute:compute,uniquePapers:uniquePapers,studioToolCount:studioToolCount};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else root.JoinUsStats=api;
})(typeof window!=='undefined'?window:this);
