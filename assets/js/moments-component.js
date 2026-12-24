(function () {
  'use strict';
  var categories = ['All', 'Conferences', 'Milestones', 'In the lab', 'Outreach', 'Lab life', 'In the news'];
  function esc(value) {
    return String(value == null ? '' : value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  function photos(data, category, date) {
    var seen = new Set();
    return (data.gallery || []).filter(function(p) {
      if (!p.src || seen.has(p.src) || /bibek/i.test(p.src)) return false;
      seen.add(p.src);
      return (category === 'All' || category === p.category) && (!date || date === p.date);
    });
  }
  function ratio(p) { return Math.max(.45, Math.min(3.2, Number(p.width) / Number(p.height) || 1.4)); }
  // Group in display order into justified rows, choosing the closer fit to the preferred height.
  function layout(items, width) {
    var gap = 10, target = width < 540 ? 145 : width < 850 ? 180 : 225;
    var rows = [], row = [], sum = 0;
    function rowHeight(n, r) { return (width - Math.max(0, n-1)*gap) / r; }
    function finish(last) {
      if (!row.length) return;
      var height = rowHeight(row.length, sum);
      if (last) height = Math.min(height, target);
      rows.push({items:row, height:Math.max(70,height)});
      row = []; sum = 0;
    }
    items.forEach(function(p) {
      var r = ratio(p);
      if (row.length >= 2) {
        var oldHeight = rowHeight(row.length,sum);
        var nextHeight = rowHeight(row.length+1,sum+r);
        if (nextHeight < target && Math.abs(oldHeight-target) < Math.abs(nextHeight-target)) finish(false);
      }
      row.push(p); sum += r;
      if (rowHeight(row.length,sum) <= target || row.length >= 5) finish(false);
    });
    finish(true);
    return rows;
  }
  function buildGallery(items,width,activeDate) {
    if (!items.length) return '<p class="moments-empty">No photos in this category.</p>';
    return layout(items,width).map(function(row){
      return '<div class="moments-row" style="--photo-height:'+row.height.toFixed(2)+'px">' + row.items.map(function(p) {
        var w = Math.max(1,row.height*ratio(p));
        var date = p.date || (p.year ? String(p.year) : 'Undated');
        var fullCaption = date + ' — ' + p.caption;
        var story = /^https:\/\//i.test(p.url || '') ? '<a class="moments-pill moments-story-link" href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">Read story</a>' : '';
        return '<figure class="moments-photo" style="--photo-width:'+w.toFixed(2)+'px">' +
          '<button type="button" class="moments-lightbox-trigger" data-src="'+esc(p.src)+'" data-caption="'+esc(fullCaption)+'" aria-label="View '+esc(fullCaption)+'">' +
          '<img loading="lazy" decoding="async" src="'+esc(p.src)+'" alt="'+esc(p.caption)+'" width="'+esc(p.width)+'" height="'+esc(p.height)+'"></button>' +
          '<figcaption><button type="button" class="moments-date-stamp" data-date="'+esc(date)+'" aria-pressed="'+(activeDate===date)+'" title="Filter moments from '+esc(date)+'">'+esc(date)+'</button><span class="moments-caption">'+esc(p.caption)+'</span>'+story+'</figcaption></figure>';
      }).join('') + '</div>';
    }).join('');
  }
  function buildFeatured(f) {
    if (!f || !f.report || !f.video || !/^[\w-]{11}$/.test(f.video.id)) return '';
    return '<section class="moments-featured" aria-labelledby="moments-featured-title">' +
      '<header><span class="moments-featured-date">'+esc(f.subtitle)+'</span><h2 id="moments-featured-title">'+esc(f.title)+'</h2></header>' +
      '<div class="moments-media-grid">' +
        '<article class="moments-media-card"><div class="moments-media-preview moments-report-preview">' +
          '<iframe loading="lazy" title="Preview of the State of the Science report, page 40" src="'+esc(f.report.url)+'&amp;view=FitH"></iframe>' +
        '</div><div class="moments-media-copy"><div><h3>'+esc(f.report.title)+'</h3><span>Report · Page 40</span></div>' +
          '<a class="moments-pill" href="'+esc(f.report.url)+'" target="_blank" rel="noopener noreferrer">Read report</a></div></article>' +
        '<article class="moments-media-card"><div class="moments-media-preview moments-video-preview">' +
          '<button type="button" class="moments-video-play" data-video="'+esc(f.video.id)+'" aria-label="Play summit talk">' +
          '<img loading="lazy" src="https://i.ytimg.com/vi/'+esc(f.video.id)+'/hqdefault.jpg" alt="Summit talk preview"><span class="moments-play-symbol" aria-hidden="true">▶</span></button>' +
        '</div><div class="moments-media-copy"><div><h3>'+esc(f.video.title)+'</h3><span>Recorded presentation</span></div>' +
          '<a class="moments-pill" href="'+esc(f.video.url)+'" target="_blank" rel="noopener noreferrer">Play talk</a></div></article>' +
      '</div></section>';
  }
  function setupLightbox(mount) {
    var dialog = document.createElement('dialog');
    dialog.className = 'moments-lightbox'; dialog.setAttribute('aria-labelledby','moments-lightbox-caption');
    dialog.innerHTML = '<div class="moments-lightbox-content"><button type="button" class="moments-lightbox-close" aria-label="Close photo">×</button><img alt=""><p id="moments-lightbox-caption"></p></div>';
    document.body.appendChild(dialog);
    var image = dialog.querySelector('img'), caption = dialog.querySelector('p'), trigger;
    mount.addEventListener('click',function(e) {
      var button=e.target.closest('.moments-lightbox-trigger'); if(!button) return;
      trigger=button; image.src=button.dataset.src; image.alt=button.dataset.caption;
      caption.textContent=button.dataset.caption; dialog.showModal();
    });
    dialog.querySelector('button').addEventListener('click',function(){dialog.close();});
    dialog.addEventListener('click',function(e){if(e.target===dialog) dialog.close();});
    dialog.addEventListener('close',function(){image.removeAttribute('src'); if(trigger && trigger.isConnected) trigger.focus();});
  }
  async function init() {
    var mount=document.getElementById('moments-collage'), filters=document.getElementById('moments-filters'), count=document.getElementById('moments-count'), featured=document.getElementById('moments-featured');
    if(!mount || !filters || !count || !featured) return;
    try {
      var res=await fetch('assets/data/moments.json?v=gallery-season-stamps-20261224');
      if(!res.ok) throw Error('Photos unavailable');
      var data=await res.json(), active='All', activeDate='', lastWidth=0;
      var clearDate = document.getElementById('moments-clear-date');
      featured.innerHTML=buildFeatured(data.featured);
      filters.innerHTML=categories.map(function(c){return '<button type="button" class="moments-pill" data-category="'+esc(c)+'" aria-pressed="'+(c===active)+'">'+esc(c)+'</button>';}).join('');
      function render(force) {
        var width=Math.floor(mount.clientWidth);
        if(!width || (!force && Math.abs(width-lastWidth)<8)) return;
        lastWidth=width;
        var visible=photos(data,active,activeDate);
        if(clearDate){clearDate.hidden=!activeDate;clearDate.textContent=activeDate ? 'Clear '+activeDate : ''; }
        count.textContent=visible.length+' '+(visible.length===1?'photo':'photos');
        mount.innerHTML=buildGallery(visible,width,activeDate);
      }
      filters.addEventListener('click',function(e){
        var button=e.target.closest('[data-category]'); if(!button) return;
        active=button.dataset.category; activeDate='';
        filters.querySelectorAll('[data-category]').forEach(function(b){b.setAttribute('aria-pressed',String(b===button));});
        render(true);
      });
      mount.addEventListener('click',function(e){
        var stamp=e.target.closest('[data-date]'); if(!stamp) return;
        activeDate=activeDate===stamp.dataset.date?'':stamp.dataset.date;
        render(true);
        if(clearDate && activeDate) clearDate.focus();
      });
      if(clearDate) clearDate.addEventListener('click',function(){activeDate='';render(true);filters.querySelector('[aria-pressed="true"]').focus();});
      featured.addEventListener('click',function(e){
        var button=e.target.closest('.moments-video-play'); if(!button) return;
        var frame=document.createElement('iframe');
        frame.title='State of the Science Summit talk'; frame.src='https://www.youtube-nocookie.com/embed/'+button.dataset.video+'?autoplay=1';
        frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen'; frame.allowFullscreen=true;
        button.replaceWith(frame);
      });
      render(true); setupLightbox(mount);
      if(typeof ResizeObserver==='function') new ResizeObserver(function(){render(false);}).observe(mount);
      else window.addEventListener('resize',function(){render(false);});
    } catch(e) { mount.innerHTML='<p class="moments-empty">Could not load photos. Please refresh the page.</p>'; console.error(e); }
  }
  if(typeof module!=='undefined' && module.exports) module.exports={layout:layout,photos:photos,buildGallery:buildGallery,buildFeatured:buildFeatured};
  if(typeof document!=='undefined') document.addEventListener('DOMContentLoaded',init);
})();
