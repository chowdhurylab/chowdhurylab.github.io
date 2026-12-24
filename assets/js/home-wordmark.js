/* Reconstruct the supplied wordmark at its original 488×126 pixel grid.
   RLE stores the exact displayed RGBA8 values. Only the domain crop animates. */
(function(root){
  'use strict';
  var WIDTH=488, HEIGHT=126;
  var DOMAIN={x:230,y:82,width:222,height:21};
  var DWELL=2000, MORPH=420;
  var LABELS=['chowdhurylab.github.io','agrivax.structf.studio','agrivax.pixf.studio'];
  var DOMAIN_FONT='20px Arial, Helvetica, sans-serif';
  function decode(data) {
    if(data.width!==WIDTH || data.height!==HEIGHT || data.encoding!=='rgba8-run-position-le16-length-u8')throw new Error('Invalid wordmark data');
    var bytes=atob(data.runs), pixels=new Uint8ClampedArray(WIDTH*HEIGHT*4);
    if(bytes.length%7)throw new Error('Invalid wordmark run');
    for(var i=0;i<bytes.length;i+=7){
      var start=bytes.charCodeAt(i)+256*bytes.charCodeAt(i+1),len=bytes.charCodeAt(i+2);
      if(!len || start+len>WIDTH*HEIGHT)throw new Error('Invalid wordmark run bounds');
      for(var j=0;j<len;j++){
        var p=(start+j)*4;
        for(var channel=0;channel<4;channel++)pixels[p+channel]=bytes.charCodeAt(i+3+channel);
      }
    }
    return pixels;
  }
  // Keep the exact logo silhouette and alpha values, changing only its ink.
  function blackPixels(pixels) {
    var black = new Uint8ClampedArray(pixels.length);
    for(var i=3;i<pixels.length;i+=4) black[i]=pixels[i];
    return black;
  }
  // Rasterize every steady-state address with the same smooth font, size,
  // baseline and color. Only the transition uses the 2x2 pixel-block effect.
  function domainFrames(context) {
    return LABELS.map(function(label){
      context.clearRect(0,0,DOMAIN.width,DOMAIN.height);
      context.font=DOMAIN_FONT;
      context.fillStyle='#000';
      context.textAlign='left';
      context.textBaseline='alphabetic';
      context.fillText(label,0,16);
      return new Uint8ClampedArray(context.getImageData(0,0,DOMAIN.width,DOMAIN.height).data);
    });
  }
  // Deterministic 2×2 pixel-block dissolution. Interleaved tiles reveal the
  // next letters progressively while the rest of the wordmark never moves.
  function morph(from,to,progress,out) {
    if(progress<=0){out.set(from);return out;}
    if(progress>=1){out.set(to);return out;}
    for(var y=0;y<DOMAIN.height;y++)for(var x=0;x<DOMAIN.width;x++){
      var tx=x>>1,ty=y>>1;
      var rank=((Math.imul(tx+1,73856093)^Math.imul(ty+1,19349663))>>>0)%1024/1024;
      var src=rank<progress?to:from,k=(y*DOMAIN.width+x)*4;
      out[k]=src[k];out[k+1]=src[k+1];out[k+2]=src[k+2];out[k+3]=src[k+3];
    }
    return out;
  }
  function frameAt(ms) {
    var t=Math.max(0,ms),index=Math.floor(t/DWELL)%LABELS.length;
    var offset=t%DWELL;
    return {index:index,next:(index+1)%LABELS.length,progress:Math.max(0,(offset-(DWELL-MORPH))/MORPH)};
  }
  async function init(mount) {
    if(!mount||!mount.querySelector)return;
    var canvas=mount.querySelector('.home-wordmark-canvas'),fallback=mount.querySelector('.home-wordmark-fallback');
    if(!canvas||!fallback)return;
    var ctx=canvas.getContext('2d');
    if(!ctx)return;
    try {
      var res=await fetch('assets/data/home-wordmark.json');
      if(!res.ok)throw new Error('Wordmark data unavailable');
      var pixels=blackPixels(decode(await res.json()));
      var raster=document.createElement('canvas');
      raster.width=DOMAIN.width;raster.height=DOMAIN.height;
      var frames=domainFrames(raster.getContext('2d'));
      var original=ctx.createImageData(WIDTH,HEIGHT);original.data.set(pixels);
      ctx.putImageData(original,0,0);
      canvas.hidden=false;fallback.hidden=true;
      var region=ctx.createImageData(DOMAIN.width,DOMAIN.height);
      var motion=root.matchMedia('(prefers-reduced-motion: reduce)');
      var animation=null,start=null,last='';
      function restore(){
        if(animation!==null)root.cancelAnimationFrame(animation);
        animation=null;start=null;last='';
        ctx.putImageData(original,0,0);
        region.data.set(frames[0]);
        ctx.putImageData(region,DOMAIN.x,DOMAIN.y);
      }
      function tick(now){
        if(motion.matches){restore();return;}
        if(start===null)start=now;
        var state=frameAt(now-start);
        var key=state.index+':'+Math.round(state.progress*100);
        if(key!==last){
          morph(frames[state.index],frames[state.next],state.progress,region.data);
          ctx.putImageData(region,DOMAIN.x,DOMAIN.y);
          last=key;
        }
        animation=root.requestAnimationFrame(tick);
      }
      function sync(){
        restore();
        if(!motion.matches)animation=root.requestAnimationFrame(tick);
      }
      if(motion.addEventListener)motion.addEventListener('change',sync);
      else if(motion.addListener)motion.addListener(sync);
      sync();
    }catch(error){
      // Keep the supplied original logo visible on unsupported browsers.
      canvas.hidden=true;fallback.hidden=false;
      console.warn('Animated wordmark unavailable:',error);
    }
  }
  var api={decode:decode,blackPixels:blackPixels,domainFrames:domainFrames,morph:morph,frameAt:frameAt,init:init,labels:LABELS,domain:DOMAIN};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.HomeWordmark=api;
})(typeof window!=='undefined'?window:this);
