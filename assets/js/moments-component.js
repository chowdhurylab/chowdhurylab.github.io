(function () {
  'use strict';
  var categories = ['We are', 'Having fun'];
  function esc(value) {
    return String(value == null ? '' : value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  function photos(data, category) {
    var seen = new Set();
    return (data.gallery || []).filter(function(p) {
      if (!p.src || seen.has(p.src) || /bibek/i.test(p.src)) return false;
      seen.add(p.src);
      return !category || category === p.group;
    });
  }
  function ratio(p) { return Math.max(.45, Math.min(3.2, Number(p.width) / Number(p.height) || 1.4)); }
  // Justify each row; vary the target height for a clean editorial rhythm.
  // Dynamic programming avoids awkward orphan photos and over-tall rows.
  function layout(items, width) {
    var gap=10, n=items.length, maxCols=width<540?2:width<850?4:5;
    var targets=width<540?[width*.46,width*.32]:width<850?[width*.30,width*.22]:[Math.min(345,width*.31),Math.min(230,width*.19),Math.min(280,width*.24)];
    var memo=new Map();
    function solve(i,phase) {
      if(i===n) return {cost:0,rows:[]};
      var key=i+':'+phase;
      if(memo.has(key)) return memo.get(key);
      var best=null, sum=0, target=targets[phase];
      for(var k=1;k<=maxCols && i+k<=n;k++) {
        sum+=ratio(items[i+k-1]);
        var h=(width-(k-1)*gap)/sum;
        if(k===1) h=Math.min(h,target*1.2);
        // Avoid tiny cards on phones and favor filled multiphoto rows.
        var smallest=Math.min.apply(null,items.slice(i,i+k).map(function(p){return ratio(p)*h;}));
        var cost=Math.pow(Math.log(h/target),2) + (k===1?(i+k===n?.55:1.25):0);
        if(smallest<115 && width>=300) cost+=Math.pow((115-smallest)/30,2);
        var tail=solve(i+k,(phase+1)%targets.length);
        cost+=tail.cost;
        if(!best||cost<best.cost) best={cost:cost,rows:[{items:items.slice(i,i+k),height:h}].concat(tail.rows)};
      }
      memo.set(key,best); return best;
    }
    return n?solve(0,0).rows:[];
  }
  function buildGallery(items,width) {
    if (!items.length) return '<p class="moments-empty">No photos in this category.</p>';
    return layout(items,width).map(function(row){
      return '<div class="moments-row" style="--photo-height:'+row.height.toFixed(2)+'px">' + row.items.map(function(p) {
        var w = Math.max(1,row.height*ratio(p));
        var date = p.date || (p.year ? String(p.year) : 'Undated');
        var fullCaption = date + ' — ' + p.caption;
        var story = /^https:\/\//i.test(p.url || '') ? '<a class="moments-pill moments-story-link" href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">'+esc(p.linkLabel || 'Read story')+'</a>' : '';
        return '<figure class="moments-photo" data-group="'+esc(p.group)+'" style="--photo-width:'+w.toFixed(2)+'px">' +
          '<button type="button" class="moments-lightbox-trigger" data-src="'+esc(p.src)+'" data-caption="'+esc(fullCaption)+'" aria-label="View '+esc(fullCaption)+'">' +
          '<img loading="lazy" decoding="async" src="'+esc(p.src)+'" alt="'+esc(p.caption)+'" width="'+esc(p.width)+'" height="'+esc(p.height)+'"></button>' +
          '<figcaption><span class="moments-date-stamp">'+esc(date)+'</span><span class="moments-caption">'+esc(p.caption)+'</span>'+story+'</figcaption></figure>';
      }).join('') + '</div>';
    }).join('');
  }
  function buildFeatured(f) {
    if (!f || !f.photo || !f.report || !f.video || !/^[\w-]{11}$/.test(f.video.id)) return '';
    var p=f.photo;
    return '<section class="moments-featured" aria-labelledby="moments-featured-title">' +
      '<span class="moments-featured-pin" role="img" aria-label="Pinned feature" title="Pinned feature"><i class="fas fa-thumbtack" aria-hidden="true"></i></span>' +
      '<header><div class="moments-featured-meta"><span class="moments-featured-date">'+esc(p.date)+'</span>' +
      (p.invitedBy ? '<span class="moments-featured-invited">'+esc(p.invitedBy)+'</span>' : '') +
      '</div><h2 id="moments-featured-title">'+esc(p.caption)+'</h2></header>' +
      '<div class="moments-media-grid moments-summit-grid">' +
        '<article class="moments-media-card"><div class="moments-media-preview moments-summit-photo">' +
          '<button type="button" class="moments-lightbox-trigger" data-src="'+esc(p.src)+'" data-caption="'+esc(p.date+' — '+p.caption)+'" aria-label="View summit panel photo">' +
          '<img decoding="async" src="'+esc(p.src)+'" width="'+esc(p.width)+'" height="'+esc(p.height)+'" alt="'+esc(p.caption)+'"></button>' +
        '</div><div class="moments-media-copy"><a class="moments-pill" href="'+esc(f.report.url)+'" target="_blank" rel="noopener noreferrer">Read report</a></div></article>' +
        '<article class="moments-media-card"><div class="moments-media-preview moments-video-preview">' +
          '<button type="button" class="moments-video-play" data-video="'+esc(f.video.id)+'" aria-label="Play summit talk">' +
          '<img loading="lazy" src="https://i.ytimg.com/vi/'+esc(f.video.id)+'/hqdefault.jpg" alt="Summit talk preview"><span class="moments-play-symbol" aria-hidden="true">▶</span></button>' +
        '</div><div class="moments-media-copy"><div><h3>'+esc(f.video.title)+'</h3><span>Recorded presentation</span></div>' +
          '<a class="moments-pill" href="'+esc(f.video.url)+'" target="_blank" rel="noopener noreferrer">Play talk</a></div></article>' +
      '</div></section>';
  }
  function setupLightbox(mount,featured) {
    var dialog = document.createElement('dialog');
    dialog.className = 'moments-lightbox'; dialog.setAttribute('aria-labelledby','moments-lightbox-caption');
    dialog.innerHTML = '<div class="moments-lightbox-content"><button type="button" class="moments-lightbox-close" aria-label="Close photo">×</button><img alt=""><p id="moments-lightbox-caption"></p></div>';
    document.body.appendChild(dialog);
    var image = dialog.querySelector('img'), caption = dialog.querySelector('p'), trigger;
    function openPhoto(e) {
      var button=e.target.closest('.moments-lightbox-trigger'); if(!button) return;
      trigger=button; image.src=button.dataset.src; image.alt=button.dataset.caption;
      caption.textContent=button.dataset.caption; dialog.showModal();
    }
    mount.addEventListener('click',openPhoto);
    featured.addEventListener('click',openPhoto);
    dialog.querySelector('button').addEventListener('click',function(){dialog.close();});
    dialog.addEventListener('click',function(e){if(e.target===dialog) dialog.close();});
    dialog.addEventListener('close',function(){image.removeAttribute('src'); if(trigger && trigger.isConnected) trigger.focus();});
  }
  async function init() {
    var mount=document.getElementById('moments-collage'), filters=document.getElementById('moments-filters'), count=document.getElementById('moments-count'), featured=document.getElementById('moments-featured');
    if(!mount || !filters || !count || !featured) return;
    try {
      var res=await fetch('assets/data/moments.json?v=summit-pinned-20261225');
      if(!res.ok) throw Error('Photos unavailable');
      var data=await res.json(), active='', lastWidth=0;
      featured.innerHTML=buildFeatured(data.featured);
      filters.innerHTML=categories.map(function(c){return '<button type="button" class="moments-pill" data-category="'+esc(c)+'" aria-pressed="'+(c===active)+'">'+esc(c==='Having fun'?'Having Fun':c)+'</button>';}).join('');
      function render(force) {
        var width=Math.floor(mount.clientWidth);
        if(!width || (!force && Math.abs(width-lastWidth)<8)) return;
        lastWidth=width;
        var visible=photos(data,active);
        count.textContent=visible.length+' gallery '+(visible.length===1?'photo':'photos');
        mount.innerHTML=buildGallery(visible,width);
      }
      filters.addEventListener('click',function(e){
        var button=e.target.closest('[data-category]'); if(!button) return;
        active=active===button.dataset.category?'':button.dataset.category;
        filters.querySelectorAll('[data-category]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.category===active));});
        render(true);
      });
      featured.addEventListener('click',function(e){
        var button=e.target.closest('.moments-video-play'); if(!button) return;
        var frame=document.createElement('iframe');
        frame.title='State of the Science Summit talk'; frame.src='https://www.youtube-nocookie.com/embed/'+button.dataset.video+'?autoplay=1';
        frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen'; frame.allowFullscreen=true;
        button.replaceWith(frame);
      });
      render(true); setupLightbox(mount,featured);
      if(typeof ResizeObserver==='function') new ResizeObserver(function(){render(false);}).observe(mount);
      else window.addEventListener('resize',function(){render(false);});
    } catch(e) { mount.innerHTML='<p class="moments-empty">Could not load photos. Please refresh the page.</p>'; console.error(e); }
  }
  if(typeof module!=='undefined' && module.exports) module.exports={layout:layout,photos:photos,buildGallery:buildGallery,buildFeatured:buildFeatured};
  if(typeof document!=='undefined') document.addEventListener('DOMContentLoaded',init);
})();
