/* Reconstruct the supplied wordmark at its original 488×126 pixel grid.
   RLE stores the exact displayed RGBA8 values. Only the domain crop animates. */
(function(root){
  'use strict';
  var WIDTH=488, HEIGHT=126;
  var DOMAIN={x:230,y:82,width:222,height:21};
  var DWELL=2000, MORPH=420;
  var LABELS=['chowdhurylab.github.io','agrivax.structf.studio','agrivax.pixf.studio'];
  var GLYPHS={"a":["0000","0000","0110","0001","0111","1001","0111"],"g":["0000","0000","0111","1001","0111","0001","1110"],"r":["000","000","101","110","100","100","100"],"i":["1","0","1","1","1","1","1"],"v":["00000","00000","10001","10001","01010","01010","00100"],"x":["00000","00000","10001","01010","00100","01010","10001"],".":["0","0","0","0","0","0","1"],"s":["0000","0000","0111","1000","0110","0001","1110"],"t":["010","010","111","010","010","010","001"],"u":["0000","0000","1001","1001","1001","1001","0111"],"c":["0000","0000","0111","1000","1000","1000","0111"],"f":["011","010","111","010","010","010","010"],"d":["0001","0001","0111","1001","1001","1001","0111"],"o":["0000","0000","0110","1001","1001","1001","0110"],"p":["0000","0000","1110","1001","1110","1000","1000"]};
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
  function originalDomain(pixels) {
    var cropped=new Uint8ClampedArray(DOMAIN.width*DOMAIN.height*4);
    for(var y=0;y<DOMAIN.height;y++){
      var start=((DOMAIN.y+y)*WIDTH+DOMAIN.x)*4;
      cropped.set(pixels.subarray(start,start+DOMAIN.width*4),y*DOMAIN.width*4);
    }
    return cropped;
  }
  function pixelDomain(label) {
    var frame=new Uint8ClampedArray(DOMAIN.width*DOMAIN.height*4),cursor=1,scale=2;
    label.split('').forEach(function(ch){
      var rows=GLYPHS[ch];
      if(!rows)throw new Error('Unsupported wordmark glyph: '+ch);
      rows.forEach(function(row,y){
        row.split('').forEach(function(p,x){
          if(p!=='1')return;
          for(var yy=0;yy<scale;yy++)for(var xx=0;xx<scale;xx++){
            var px=cursor+x*scale+xx,py=2+y*scale+yy;
            if(px>=DOMAIN.width||py>=DOMAIN.height)throw new Error('Wordmark glyph overflow');
            var k=(py*DOMAIN.width+px)*4;
            frame[k]=84;frame[k+1]=87;frame[k+2]=91;frame[k+3]=255;
          }
        });
      });
      cursor+=(rows[0].length+1)*scale;
    });
    return frame;
  }
  function domainFrames(pixels) {
    return [originalDomain(pixels),pixelDomain(LABELS[1]),pixelDomain(LABELS[2])];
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
      var pixels=decode(await res.json()),frames=domainFrames(pixels);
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
  var api={decode:decode,domainFrames:domainFrames,morph:morph,frameAt:frameAt,init:init,labels:LABELS,domain:DOMAIN};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.HomeWordmark=api;
})(typeof window!=='undefined'?window:this);
