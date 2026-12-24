/* Local publication search: authored names, scientific keywords, bibliographic
   metadata and lightweight domain vocabulary. No remote service or embedding
   model required. Also shared with the sync script for duplicate protection. */
(function (root) {
  'use strict';
  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/α/g,' alpha ').replace(/β/g,' beta ').replace(/γ/g,' gamma ')
      .replace(/[^a-z0-9]+/g,' ').trim();
  }
  function canonicalDoi(value) {
    var s = String(value || '').trim().toLowerCase();
    try { s = decodeURIComponent(s); } catch (_) {}
    s = s.replace(/^https?:\/\/(?:dx\.)?doi\.org\//,'').replace(/^doi:\s*/,'');
    if (!/^10\.\d{4,9}\//.test(s)) return '';
    return s.replace(/[?#].*$/,'').replace(/\.(?:abstract|full\.pdf|full|pdf|full-text)$/,'')
      .replace(/(\d)v\d+$/,'$1').replace(/(rs\.\d+\.rs-\d+)\/v\d+$/,'$1').replace(/[.,;]+$/,'');
  }
  function linkDoi(link) {
    var s = String(link || '');
    var doi = s.match(/10\.\d{4,9}\/[^\s?#&]+/i);
    if (doi) return canonicalDoi(doi[0]);
    var arxiv = s.match(/arxiv\.org\/(?:abs|pdf)\/([^?#]+?)(?:\.pdf)?$/i);
    return arxiv ? canonicalDoi('10.48550/arxiv.' + arxiv[1]) : '';
  }
  function identityKeys(paper) {
    var keys = [];
    var title = normalize(paper.title);
    if (title.length >= 12) keys.push('title:' + title);
    [canonicalDoi(paper.doi),linkDoi(paper.link)].filter(Boolean).forEach(function (doi) {keys.push('doi:' + doi);});
    if (paper.link) {
      var link = String(paper.link).trim().replace(/#.*$/, '').replace(/\/$/,'');
      keys.push('url:' + link);
    }
    return Array.from(new Set(keys));
  }
  function uniqueList(values, id) {
    var seen = new Set();
    return values.filter(function (v) { var k = id(v); if (seen.has(k)) return false; seen.add(k); return true; });
  }
  function mergePair(first, second) {
    var copy = Object.assign({},second,first);
    Object.keys(second).forEach(function (key) {
      if (copy[key] === undefined || copy[key] === null || copy[key] === '') copy[key] = second[key];
    });
    // Preserve author order rather than concatenating two independent author lists.
    if ((second.fullAuthors || []).length > (first.fullAuthors || []).length) copy.fullAuthors = second.fullAuthors.slice();
    ['labMemberAuthors','searchKeywords','searchTopics'].forEach(function (field) {
      if (first[field] || second[field]) copy[field] = uniqueList((first[field] || []).concat(second[field] || []), function (v) {return normalize(v);});
    });
    if (first.extraLinks || second.extraLinks) copy.extraLinks = uniqueList((first.extraLinks || []).concat(second.extraLinks || []),function (v) { return v.url || v.label; });
    return copy;
  }
  function dedupePublications(papers) {
    // Match exact canonical identity, not broadly similar titles. Merge useful
    // metadata and preserve the position of the first curated record.
    var records = [];
    (papers || []).forEach(function (paper) {
      var keys = new Set(identityKeys(paper));
      var matches = [];
      records.forEach(function (record,i) {
        if (Array.from(keys).some(function (key) { return record.keys.has(key); })) matches.push(i);
      });
      if (!matches.length) { records.push({paper:paper,keys:keys}); return; }
      var first = records[matches[0]];
      first.paper = mergePair(first.paper,paper);
      keys.forEach(function (key) {first.keys.add(key);});
      matches.slice(1).reverse().forEach(function (i) {
        first.paper = mergePair(first.paper,records[i].paper);
        records[i].keys.forEach(function (key) {first.keys.add(key);});
        records.splice(i,1);
      });
    });
    return records.map(function (record) { return record.paper; });
  }
  var stopWords = new Set(['a','an','the','and','or','of','in','on','for','to','with','by','from','using','via','into','about','at','et','al']);
  // Each synonym family expands only *broad* domain terms. For example, a paper
  // about dysprosium is a lanthanide paper, but a lanthanide paper is not
  // necessarily about dysprosium. Do not equate generic metal binding with REEs.
  var vocabulary = [
    {terms:['lanthanide','lanthanides','lanthanoid','lanthanoids','rare earth','rare earth elements','ree','rees'],evidence:['lanmodulin','dysprosium','neodymium','gadolinium','terbium','europium','samarium','praseodymium','lutetium','cerium','ytterbium','erbium','holmium','thulium','lanthanum']},
    {terms:['dy','dysprosium']}, {terms:['nd','neodymium']},
    {terms:['md','molecular dynamics','molecular simulations']},
    {terms:['ai','artificial intelligence','machine learning','ml'],evidence:['deep learning','reinforcement learning','protein language model','protein language models','neural network']},
    {terms:['plm','protein language model','protein language models']},
    {terms:['enzyme kinetics','kinetic parameters'],evidence:['kcat','km','michaelis menten']},
    {terms:['critical minerals','critical mineral recovery'],evidence:['rare earth elements','rare earth','lanthanide','lanthanides']},
    {terms:['prrsv','porcine reproductive and respiratory syndrome virus','swine virus']},
    {terms:['sars cov 2','sarscov2','covid 19','covid']},
    {terms:['rbd','receptor binding domain']},
    {terms:['pev a3','parechovirus a3']},
    {terms:['rvfv','rift valley fever virus']},
    {terms:['mcr','methyl coenzyme reductase']},
    {terms:['methane mitigation','methanogenesis','antimethanogenicity','anti methanogenicity']},
    {terms:['fba','flux balance analysis'],evidence:['metabolic flux predictions','metabolic flux modeling']},
    {terms:['gem','genome scale metabolic model','genome scale metabolic models']},
    {terms:['ptm','ptms','post translational modification','post translational modifications']},
    {terms:['protein protein interactions','ppi','protein protein binding']},
    {terms:['nanopore','nanopores','porin','porins']},
    {terms:['thermostability','thermal stability']},
    {terms:['wet lab','experimental assay','experimental validation'],evidence:['cell assays','fermentation','in vivo','in vitro','thermodynamic measurements']},
    {terms:['gpu','graphics processing unit'],evidence:['gpu computing']},
    {terms:['dft','density functional theory']},
    {terms:['car t','car t cells','chimeric antigen receptor t cells']}
  ];
  function words(value) { return normalize(value).split(' ').filter(Boolean); }
  function stem(token) {
    if (token.length > 4 && /ies$/.test(token)) return token.slice(0,-3)+'y';
    if (token.length > 4 && /s$/.test(token) && !/(ss|us|is|ics)$/.test(token)) return token.slice(0,-1);
    return token;
  }
  function tokenSet(values) {
    return new Set(values.flatMap(words).map(stem));
  }
  function containsPhrase(haystack, phrase) {
    return (' ' + haystack + ' ').includes(' ' + normalize(phrase) + ' ');
  }
  function asStrings(values) {
    if (!Array.isArray(values)) return [];
    return values.map(function (v) {return typeof v==='string'?v: (v && (v.display_name || v.name || v.label)) || '';}).filter(Boolean);
  }
  function buildIndex(pub) {
    var names = [pub.authors].concat(pub.fullAuthors || [],pub.labMemberAuthors || []);
    (pub._labPeople || []).forEach(function (p) {names.push(p.name);names=names.concat(p.variants || []);});
    var subjects = asStrings(pub.searchKeywords).concat(asStrings(pub.searchTopics),asStrings(pub.keywords),asStrings(pub.topics));
    if (pub.abstract) subjects.push(pub.abstract);
    var evidence = [pub.title].concat(subjects).map(normalize);
    var expanded = [];
    vocabulary.forEach(function (group) {
      if (group.terms.concat(group.evidence || []).some(function (term) {
        return evidence.some(function (text) {return containsPhrase(text,term);});
      })) expanded=expanded.concat(group.terms);
    });
    return {
      author:tokenSet(names), title:tokenSet([pub.title]), subject:tokenSet(subjects),
      bibliographic:tokenSet([pub.journal,pub.articleType,pub.year,pub.doi,pub.link].concat((pub.extraLinks||[]).map(function (l){return l.label;}))),
      concepts:tokenSet(expanded)
    };
  }
  function queryTerms(query) {
    var all = words(query);
    var filtered = all.filter(function (w) {return !stopWords.has(w);});
    return Array.from(new Set((filtered.length ? filtered : all).map(stem)));
  }
  function tokenScore(set, token, weight) {
    if (set.has(token)) return weight;
    if (token.length < 3) return 0;
    return Array.from(set).some(function (w) {return w.startsWith(token);}) ? weight * .6 : 0;
  }
  function score(index, terms) {
    var total = 0;
    for (var i=0;i<terms.length;i++) {
      var t=terms[i];
      var match = Math.max(tokenScore(index.author,t,10),tokenScore(index.title,t,8),
        tokenScore(index.subject,t,6),tokenScore(index.bibliographic,t,4),tokenScore(index.concepts,t,3));
      if (match===0) return -1;
      total+=match;
    }
    return total;
  }
  var api={dedupePublications:dedupePublications,canonicalDoi:canonicalDoi,linkDoi:linkDoi,buildIndex:buildIndex,queryTerms:queryTerms,score:score};
  if (typeof module !== 'undefined' && module.exports) module.exports=api;
  else root.PublicationSearch=api;
})(typeof window !== 'undefined' ? window : this);
