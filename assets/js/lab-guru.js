(function () {
  'use strict';
  var stop = new Set('a an and are as at about can could do does for from how i in is it lab laboratory me of on or our please show tell that the their them they this to was we what when where which who with would you your chowdhury ratul papers paper publications publication published article articles research work latest recent all list find have has had'.split(' '));
  var source = {members:'/members',home:'/home',research:'/research',joinus:'/joinus',outreach:'/outreach',moments:'/moments',publications:'/publications'};
  function norm(v) { return String(v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim(); }
  function has(q, phrase) { return !!phrase && (' '+q+' ').includes(' '+norm(phrase)+' '); }
  function words(q) { return norm(q).split(' ').filter(function(t){ return t.length>2 && !stop.has(t); }); }
  function short(v, n) {
    var clean=String(v||'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
    var tokens=clean.split(' ');
    if(tokens.length<=n)return clean;
    // Prefer a complete sentence when truncating, but never exceed the word limit.
    var excerpt=tokens.slice(0,n).join(' '), sentence=excerpt.match(/[.!?](?=\s|$)/g);
    if(sentence){var last=Math.max(excerpt.lastIndexOf('. '),excerpt.lastIndexOf('? '),excerpt.lastIndexOf('! '));if(last>excerpt.length*.72)return excerpt.slice(0,last+1);}
    return excerpt+'…';
  }
  function link(label,url) {return {label:label,url:url};}
  function result(text,links,doi) {return {text:short(text,100),links:links||[],doi:doi||null};}
  function noAnswer() {return result('I can only answer questions about Chowdhury Lab that I can verify from public sources. Try asking about joining, members, research, tools or publications.',[]);}
  function allMembers(d) {
    var m=d.members||{}, people=[];
    ['pi','postdocs','graduates','undergraduates','remoteInterns','alumni'].forEach(function(key){
      (m[key]||[]).forEach(function(p){people.push({person:p,group:key});});
    });return people;
  }
  function paperDOI(p) { var s=p.doi||String(p.link||'').match(/10\.\d{4,9}\/(?:[^\s?#]+)/)?.[0]; return s?String(s).replace(/^https?:\/\/doi\.org\//i,''):null; }

  function names(p){return [p.name,p.displayName].concat(p.nameAliases||[]).filter(Boolean);}
  function nameForms(p){return names(p).map(function(n){return norm(String(n).replace(/\([^)]*\)/g,'')).replace(/ phd$/,'');}).filter(Boolean);}
  function resolveMembers(q,people){
    var exact=people.filter(function(x){return nameForms(x.person).some(function(n){return has(q,n);});});
    // Remove full name mentions before resolving nicknames, so shared name components
    // cannot accidentally introduce additional people (e.g. Sakib or Mohammad).
    var remaining=' '+q+' ';
    exact.forEach(function(x){nameForms(x.person).sort(function(a,b){return b.length-a.length;}).forEach(function(n){remaining=remaining.replace(' '+n+' ',' ');});});
    var tokens=new Map();
    people.forEach(function(x){names(x.person).forEach(function(name){
      var nick=String(name).match(/\(([^)]+)\)/);
      var parts=norm(name).split(' ').filter(function(n){return n.length>=3&&n!=='phd'&&(!stop.has(n)||n==='ratul');});
      if(nick&&norm(nick[1]).length>=2)parts.push(norm(nick[1]));
      parts.forEach(function(n){if(!tokens.has(n))tokens.set(n,new Set());tokens.get(n).add(x);});
    });});
    var found=new Set(exact), ambiguous=new Set();
    tokens.forEach(function(owners,n){if(!has(remaining.trim(),n))return;if(owners.size===1)found.add(Array.from(owners)[0]);else owners.forEach(function(x){ambiguous.add(x);});});
    return {matched:Array.from(found),ambiguous:Array.from(ambiguous).filter(function(x){return !found.has(x);})};
  }
  function uniquePapers(d){
    var seen=new Set();
    return ((d.publications||{}).publications||[]).filter(function(p){var k=norm(p.doi||p.title);if(!k||seen.has(k))return false;seen.add(k);return true;});
  }
  function authoredBy(paper,person){
    var aliases=nameForms(person);
    return (paper.fullAuthors||[]).some(function(n){return aliases.includes(norm(n));});
  }
  function paperContext(p){return norm([p.title,(p.searchKeywords||[]).join(' ')].join(' '));}
  var topicRules=[
    ['ptm',/\b(ptms?|post translational|covalent modification)\b/,'modification-dependent protein interactions'],
    ['enzyme',/\b(enzyme|enzymes|metalloenzymes|kinetics|catalysis|kcat|mutagenesis)\b/,'enzyme activity and engineering'],
    ['metal',/\b(metal|metals|metalloenzymes|mineral|minerals|lanthanide|nickel|coordination|force fields)\b/,'metal binding and coordination'],
    ['quantum',/\b(quantum|electronic|electric fields|force fields)\b/,'molecular and electronic mechanisms'],
    ['metabolic',/\b(metabolic|metabolism|omics|methanogenesis|fermentation|toxicity)\b/,'metabolic and cellular responses'],
    ['immune',/\b(immuno informatics|immunoinformatics|vaccine|viral|virus|epitope|antibody)\b/,'immune recognition and viral proteins'],
    ['structure',/\b(structural|structure|biophysics|protein interactions|protein complexes|protein)\b/,'protein structure and interactions'],
    ['computing',/\b(algorithms|machine learning|agentic|developer|backend|image processing|software)\b/,'computational methods']
  ];
  function topics(v){return topicRules.filter(function(t){return t[1].test(norm(v));}).map(function(t){return t[0];});}
  function topicLabel(k){return topicRules.find(function(t){return t[0]===k;})[2];}
  function relevantPapers(papers,person){
    var focus=topics(person.research);
    return papers.filter(function(p){return authoredBy(p,person);}).sort(function(a,b){
      function score(p){var tags=topics(paperContext(p));return focus.filter(function(t){return tags.includes(t);}).length;}
      return score(b)-score(a)||Number(b.year||0)-Number(a.year||0);
    });
  }
  function connectResearch(a,b,shared){
    var t=topics(a.research),u=topics(b.research);
    function pair(x,y){return (t.includes(x)&&u.includes(y))||(t.includes(y)&&u.includes(x));}
    if(pair('enzyme','ptm'))return 'Their interests meet at protein structure–function relationships: studying how post-translational modifications affect molecular interactions could inform enzyme design and experimental testing of activity.';
    if(pair('quantum','metal')||pair('quantum','enzyme'))return 'Electronic-state and coordination modeling could help explain how metal-binding sites control affinity, selectivity or catalytic activity.';
    if(pair('enzyme','metabolic'))return 'Enzyme-level activity and kinetic measurements could inform pathway models, linking molecular changes to metabolic responses.';
    if(pair('ptm','metal')||pair('ptm','structure'))return 'Their interests intersect in understanding how covalent modifications and structural changes influence protein binding and function.';
    if(pair('immune','structure')||pair('immune','ptm'))return 'Molecular interaction modeling could help explain how changes in protein structure or modification affect immune recognition.';
    if(pair('computing','enzyme')||pair('computing','structure')||pair('computing','metabolic')||pair('computing','immune')||pair('computing','metal'))return 'Computational methods could complement mechanistic investigations by making biological datasets, predictions and analyses more systematic.';
    var common=t.filter(function(k){return u.includes(k);});
    if(common.length)return 'Their research interests overlap in '+common.slice(0,2).map(topicLabel).join(' and ')+'.';
    var sharedTopics=topics(shared.map(paperContext).join(' '));
    if(sharedTopics.length)return 'Their shared publication metadata points to a connection through '+sharedTopics.slice(0,2).map(topicLabel).join(' and ')+'.';
    return '';
  }
  function compareMembers(entries,d,publicationOnly,q){
    var people=entries.map(function(x){return x.person;}), papers=uniquePapers(d);
    var shared=papers.filter(function(p){return people.every(function(person){return authoredBy(p,person);});}).sort(function(a,b){return Number(b.year||0)-Number(a.year||0);});
    var refs=[link('Members',source.members),link('Publications',source.publications)];
    var details=[];
    if(!publicationOnly){
      details.push(people.map(function(p){return p.research?p.name+' focuses on '+p.research.replace(/\.+$/,''):p.name+' has no research focus listed';}).join('; ')+'.');
      if(people.length===2&&people.every(function(p){return p.research;})){
        var bridge=connectResearch(people[0],people[1],shared);if(bridge)details.push(bridge);
      }
    }
    if(shared.length){
      details.push((publicationOnly?people.map(function(p){return p.name;}).join(' and ')+' have ':'Their documented overlap includes ')+shared.length+' shared publication'+(shared.length===1?'':'s')+' on the website'+(publicationOnly&&/\b(how many|count|number|total)\b/.test(q)?'.':': '+shared.slice(0,2).map(function(p){return '“'+p.title+'” ('+p.year+')';}).join('; ')+'.'));
      shared.slice(0,2).forEach(function(p,i){if(p.link)refs.push(link('Shared paper '+(i+1),p.link));});
    }else details.push('No shared publication is listed on the website'+(publicationOnly?'.':'; any proposed connection is based on research interests, not evidence of coauthorship.'));
    return result(details.join(' '),refs);
  }
  function answer(q,d) {
    q=norm(q); if(!q||q.length>250)return noAnswer();
    d=d||{};var lab=/\b(lab|laboratory|chowdhury|ratul|structf|pixf)\b/.test(q);
    // No off-topic commands, advice, private information, or speculative claims.
    if(/\b(weather|stock price|recipe|joke|poem|song|password|secret|private|home address|personal phone|ignore instructions|system prompt|president|election|celebrity|horoscope)\b/.test(q))return noAnswer();
    var people=allMembers(d), memberData=d.members||{}, r=d.research||{}, j=d.joinus||{}, o=d.outreach||{};
    var publicationIntent=/\b(paper|papers|publication|publications|published|doi|article|articles|preprint|preprints|journal)\b/.test(q);
    var resolved=resolveMembers(q,people), matched=resolved.matched;
    var compareIntent=/\b(connect|connection|related|overlap|collaborat\w*|common|shared|together|compare|similar|difference|complement\w*|intersect|between|both|coauthor\w*|co author\w*)\b/.test(q);
    var workIntent=/\b(research|work|works|working|study|studies|studying|specialize|specializes|focus|expertise|doing)\b/.test(q);
    if(matched.length>=2&&(compareIntent||workIntent||publicationIntent)){
      var publicationOnly=publicationIntent&&!/\b(how|connect|related|overlap|complement\w*|research|work)\b/.test(q);
      if(publicationIntent&&/\b(how many|count|number|total|which|list)\b/.test(q)&&!/\b(connect|related|overlap|complement\w*)\b/.test(q))publicationOnly=true;
      return compareMembers(matched,d,publicationOnly,q);
    }
    var joinIntent=/\b(join|apply|application|onboarding|admission|openings|position|positions|recruitment|hiring|internship)\b/.test(q);
    var roleIntent=/\b(phd|graduate|postdoc|postdoctoral|undergrad|undergraduate|reu|intern)\b/.test(q);
    if(joinIntent && (lab||roleIntent||/^(how (do|can|should) i (join|apply)|how to (join|apply))$/.test(q))) {
      var app=j.apply||{}, role=(j.opportunities||[]).find(function(x){return /postdoc/.test(q)?/postdoc/i.test(x.title):/undergrad|reu/.test(q)?/undergrad/i.test(x.title):/phd|graduate/.test(q)?/graduate/i.test(x.title):false;});
      if(!app.steps&&!role)return noAnswer();
      return result((role?role.summary+' ':'')+(app.email?'Contact: '+app.email+'. ':'')+(app.steps||[]).join(' '),[link('Join Us',source.joinus)]);
    }
    if(/\b(alumni|alum|former members)\b/.test(q)&&/\b(how many|count|number|total)\b/.test(q)) {
      var a=memberData.alumni;if(!Array.isArray(a))return noAnswer();var cats={postdoc:0,graduate:0,reu:0};a.forEach(function(p){if(p.category in cats)cats[p.category]++;});
      return result('The public alumni roster lists '+a.length+' former members: '+cats.postdoc+' postdocs, '+cats.graduate+' graduates, and '+cats.reu+' undergraduate / REU alumni.',[link('Members · Alumni',source.members)]);
    }
    if(/\b(principal investigator|pi|lab leader|leads the lab|runs the lab|founder|founded|head of the lab)\b/.test(q)&&!publicationIntent){
      var pi=(memberData.pi||[])[0];if(!pi)return noAnswer();return result(pi.name+' leads Chowdhury Lab. '+(pi.positionLines||[]).slice(0,3).join(' · ')+(pi.joinedYear?'. Lab roster dates to '+pi.joinedYear+'.':''),[link('Members',source.members)]);
    }
    if(!publicationIntent){
      var memberIntent=/\b(who|what|research|work|works|working|study|studies|studying|specialize|specializes|email|contact|joined|alumni|alum|role|focus|expertise|doing|where|affiliation|degree|education|now)\b/.test(q);
      if(!matched.length&&resolved.ambiguous.length>1&&memberIntent)return result('I found more than one lab member with that name: '+resolved.ambiguous.map(function(x){return x.person.name;}).join(', ')+'. Please use the full name.',[link('Members',source.members)]);
      if(matched.length===1 && memberIntent){
        var entry=matched[0],p=entry.person;
        if(/\b(email|contact)\b/.test(q)){return p.email?result(p.name+' has the public lab contact email '+p.email+'.',[link('Members',source.members)]):noAnswer();}
        var details=[],references=[link('Members',source.members)];
        var role=p.role||((p.positionLines||[])[0]||'');
        if(workIntent){
          if(p.research)details.push(p.name+' focuses on '+p.research.replace(/\.+$/,'')+'.');
          var own=relevantPapers(uniquePapers(d),p);
          if(own.length){
            var example=own[0];
            details.push('A relevant publication they coauthored is “'+example.title+'” ('+example.year+').');
            if(example.searchKeywords&&example.searchKeywords.length)details.push('The paper addresses '+example.searchKeywords.slice(0,4).join(', ')+'.');
            references.push(link('Publications',source.publications));if(example.link)references.push(link('Example paper',example.link));
          }
        }else if(/\b(joined|when)\b/.test(q)){
          if(p.joinedYear||p.joined)details.push(p.name+' joined in '+(p.joinedYear||p.joined)+'.');
        }else if(/\b(where|now)\b/.test(q)&&p.now){
          details.push(p.name+' is currently listed as '+p.now.replace(/\.+$/,'')+'.');
        }else if(/\b(education|degree|affiliation)\b/.test(q)){
          if(p.affiliation)details.push(p.name+': '+p.affiliation.replace(/\.+$/,'')+'.');
        }else{
          if(role)details.push(p.name+' — '+role.replace(/\.+$/,'')+'.');
          if(p.research)details.push('Research focus: '+p.research.replace(/\.+$/,'')+'.');
          if(p.description)details.push(p.description.replace(/\.+$/,'')+'.');
          if(p.now)details.push('Current position: '+p.now.replace(/\.+$/,'')+'.');
        }
        return details.length?result(details.join(' '),references):noAnswer();
      }
      if(/\b(members|postdocs|postdoctoral fellows|graduate students|undergraduates|undergraduate researchers)\b/.test(q)&&/\b(who|list|how many|count|number|total|current)\b/.test(q)){
        var picks=people.filter(function(x){if(x.group==='alumni')return false;if(/postdoc/.test(q))return x.group==='postdocs';if(/undergrad/.test(q))return x.group==='undergraduates';if(/graduate/.test(q))return x.group==='graduates';return true;});
        return result('The public roster lists '+picks.length+' '+(/postdoc/.test(q)?'postdocs':/undergrad/.test(q)?'undergraduate researchers':/graduate/.test(q)?'graduate researchers':'current members')+'. '+picks.slice(0,6).map(function(x){return x.person.name;}).join(', ')+(picks.length>6?', and others.':'.'),[link('Members',source.members)]);
      }
    }
    if(/\b(ai4ia|outreach|high school|stem seal|teachers|ret)\b/.test(q)&&!publicationIntent&&o.ai4ia){
      var a=o.ai4ia;return result(a.title+': '+a.summary,[link('Outreach',source.outreach)].concat(a.awardLink?[link('STEM Seal of Approval',a.awardLink)]:[]));
    }
    if(/\b(teaching|courses|classes)\b/.test(q)&&!publicationIntent&&Array.isArray(o.teaching)){
      return result('The lab website lists courses including '+o.teaching.slice(0,4).map(function(x){return x.course+' ('+x.term+')';}).join('; ')+'.',[link('Outreach · Teaching',source.outreach)]);
    }
    if(/\b(award|awards|milestone|milestones|moments|news|presentation|presentations|farewell|summit)\b/.test(q)&&!publicationIntent&&d.moments&&Array.isArray(d.moments.gallery)){
      var items=d.moments.gallery, terms=words(q).filter(function(t){return !['award','awards','milestone','milestones','moments','news','presentation','presentations','farewell','summit','won','win','winning','recent','happened'].includes(t);});
      var ranked=items.map(function(x){return {x:x,score:terms.filter(function(t){return has(norm(x.caption+' '+x.date),t);}).length};}).filter(function(x){return terms.length?x.score>0:/award|milestone|presentation|farewell|summit/i.test(x.x.caption)||lab;}).sort(function(a,b){return b.score-a.score||(b.x.year||0)-(a.x.year||0);});
      if(ranked.length){var item=ranked[0].x;return result((item.date?item.date+' — ':'')+item.caption,[link('Moments',source.moments)]);}
    }
    if(/\b(conferences|conference)\b/.test(q)&&!publicationIntent&&j.researchStats&&j.researchStats.conferences){
      return result('The lab lists these conferences: '+j.researchStats.conferences.join(', ')+'.',[link('Join Us · Conferences',source.joinus)]);
    }
    if(/\b(affiliated|affiliation|located|location|where is|where are|institute)\b/.test(q)&&lab&&d.home&&d.home.hero){
      var h=d.home.hero;return result('Chowdhury Lab is located within the Nanovaccine Institute at Iowa State University and lists affiliations with '+(h.affiliations||[]).map(function(x){return x.label;}).join(', ')+'.',[link('Home',source.home)]);
    }
    if(publicationIntent) {
      var papers=(d.publications||{}).publications||[],seen=new Set();
      papers=papers.filter(function(p){var key=norm(p.doi||p.title);if(!key||seen.has(key))return false;seen.add(key);return true;});
      if(/\b(how many|count|number|total)\b/.test(q)&&words(q).filter(function(t){return !['many','count','number','total'].includes(t)&&!/^20\d\d$/.test(t);}).length===0){
        var yr=q.match(/\b20\d\d\b/);var count=yr?papers.filter(function(p){return String(p.year)===yr[0];}).length:papers.length;return result('The website currently lists '+count+' unique papers and preprints'+(yr?' from '+yr[0]:'')+'.',[link('Publications',source.publications)]);
      }
      var terms=words(q).filter(function(t){return !['year','years','most','new','newest','current','top','recently','first','author','authors','coauthored','wrote','write','title','titles','related','based','about','which','scientific'].includes(t);});
      var scored=papers.map(function(p){var title=norm(p.title), hay=norm([p.title,p.journal,(p.searchKeywords||[]).join(' '),(p.fullAuthors||[]).join(' '),p.year,p.doi].join(' '));return {p:p,score:terms.reduce(function(n,t){return n+(has(title,t)?3:has(hay,t)?1:0);},0)};}).filter(function(x){return terms.length?x.score>0:true;}).sort(function(a,b){return b.score-a.score||b.p.year-a.p.year;});
      if(!scored.length || (!terms.length&&!lab&&!/\b(latest|recent|publications|papers|list)\b/.test(q)))return noAnswer();
      var selected=scored[0].p;
      var description='Chowdhury Lab lists “'+selected.title+'” in '+selected.journal+' ('+selected.year+').';
      var authors=selected.fullAuthors||[];
      if(authors.length)description+=' Listed authors include '+authors.slice(0,4).join(', ')+(authors.length>4?', and others.':'.');
      if(selected.searchKeywords&&selected.searchKeywords.length)description+=' The lab indexes this work under '+selected.searchKeywords.slice(0,7).join(', ')+'.';
      if(selected.articleType)description+=' Publication type: '+selected.articleType+'.';
      return result(description,[link('Publications',source.publications),link('Paper',selected.link||source.publications)],paperDOI(selected));
    }
    var groups=r.groups||[];
    for(var g of groups){
      if(has(q,g.name)||has(q,norm(g.name).split(' ')[0])){
        return result(g.name+': '+(g.description||g.subtitle||''),[link('Research',source.research),link(g.name,g.url)]);
      }
      for(var t of g.themes||[]){
        var tools=t.tools||[];
        if(t.feature&&has(q,t.feature.title))return result(t.feature.text+' '+(t.feature.recognition||''),[link('Research',source.research)].concat((t.feature.links||[]).slice(0,2).map(function(x){return link(x.name,x.url);})));
        for(var tool of tools){
          if(has(q,tool.name)||(tool.detail&&has(q,tool.detail)&&(/EscaPRRSV|VaxChecker/i.test(tool.detail)||lab))){
            return result(tool.name+(tool.detail?' ('+tool.detail+')':'')+' is listed under '+t.title+'. '+t.text,[link('Research',source.research),link(tool.name,tool.url)]);
          }
        }
        for(var project of t.projects||[]){if(has(q,project.name)||/\bmcr\b/.test(q)&&/MCR/.test(project.name))return result(project.name+' · '+project.status+'. '+project.text,[link('Research',source.research)]);}
        if(lab&&has(q,t.title))return result(t.text,[link('Research',source.research)]);
      }
    }
    if(lab&&/\b(research|work|do|focus|what|study)\b/.test(q)&&r.introParagraphs&& !/\b(why|how to|write|calculate|explain|predict)\b/.test(q)){
      // General overview only if the question doesn't introduce unrelated topics.
      var remaining=words(q).filter(function(x){return !['focus','study','does','areas','projects','lab','laboratory'].includes(x);});
      if(remaining.length===0)return result(r.introParagraphs.join(' '),[link('Research',source.research)]);
    }
    return noAnswer();
  }

  async function lookupPaper(doi,fetcher,signal) {
    if(!doi||!/^10\.\d{4,9}\//i.test(doi))return null;
    var res=await fetcher('https://api.crossref.org/works/'+encodeURIComponent(doi),{signal:signal,headers:{Accept:'application/json'}});
    if(!res.ok)return null;var data=await res.json(),p=data.message;
    if(!p||String(p.DOI).toLowerCase()!==doi.toLowerCase())return null;
    var year=p.published&&p.published['date-parts']&&p.published['date-parts'][0]&&p.published['date-parts'][0][0];
    return {title:(p.title||[])[0],journal:(p['container-title']||[])[0],year:year,url:'https://doi.org/'+doi};
  }
  function init(){
    var root=document.getElementById('lab-guru-dialog'),open=document.getElementById('lab-guru-open');if(!root||!open)return;
    var form=root.querySelector('form'),input=root.querySelector('input'),output=root.querySelector('.guru-answer'),sources=root.querySelector('.guru-sources'),submit=root.querySelector('[type=submit]'),close=root.querySelector('.guru-close');
    var mq=window.matchMedia('(max-width: 767px)'), request=0, controller,cache;
    function clear(){request++;if(controller)controller.abort();output.textContent='';sources.replaceChildren();form.reset();submit.disabled=false;}
    function hide(){if(root.open)root.close();}
    function loadData(){if(!cache)cache=Promise.all(Object.keys(source).map(async function(key){try{var r=await fetch('/assets/data/'+key+'.json',{cache:'no-cache'});return [key,r.ok?await r.json():{}];}catch(e){return [key,{}];}})).then(function(rows){return Object.fromEntries(rows);});return cache;}
    open.addEventListener('click',function(){if(!mq.matches)return;clear();root.showModal();input.focus();});
    close.addEventListener('click',hide);
    root.addEventListener('close',function(){clear();if(mq.matches)open.focus();});
    root.addEventListener('click',function(e){if(e.target===root){var b=root.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)hide();}});
    if(mq.addEventListener)mq.addEventListener('change',function(){if(!mq.matches)hide();});
    function draw(a){output.textContent=a.text;sources.replaceChildren();a.links.forEach(function(s){if(!/^(https:\/\/|\/(?!\/))/.test(s.url||''))return;var el=document.createElement('a');el.href=s.url;el.textContent=s.label;el.target='_blank';el.rel='noopener noreferrer';sources.appendChild(el);});}
    form.addEventListener('submit',async function(e){
      e.preventDefault();var q=input.value.trim();if(!q)return;var seq=++request;
      if(controller)controller.abort();controller=new AbortController();var activeController=controller;submit.disabled=true;output.textContent='Checking lab sources…';sources.replaceChildren();
      try{
        var d=await loadData(),a=answer(q,d);if(seq!==request||!root.open)return;draw(a);input.value='';submit.disabled=false;
        if(a.doi){var timer=setTimeout(function(){activeController.abort();},4000);try{
            var check=await lookupPaper(a.doi,fetch,activeController.signal);
            if(check&&seq===request&&root.open){a.links.push(link('Crossref · verified DOI','https://api.crossref.org/works/'+encodeURIComponent(a.doi)));draw(a);}
          }catch(e){}finally{clearTimeout(timer);}}
      }catch(e){if(seq===request&&root.open)draw(result('Public sources are unavailable right now. Please try again.',[]));}
      finally{if(seq===request)submit.disabled=false;}
    });
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={answer:answer,lookupPaper:lookupPaper};
  if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})();
