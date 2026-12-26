/* Desktop renders the original GIF frame-for-frame. Phones use the native image
   and a lightweight, independently timed digital morph on its original pixels. */
(function(root){
  'use strict';
  var GLYPHS = [
    ['111','101','101','101','111'],
    ['010','110','010','010','111']
  ];
  function rank(x,y,salt){
    return ((Math.imul(x+1,73856093)^Math.imul(y+1,19349663)^Math.imul(salt+1,83492791))>>>0)%2048/2048;
  }
  // Each half-turn contains a 3-second uninterrupted original-protein
  // interval (1.5s at either edge). Keep the source timing unless its
  // rotation is too short to provide both that interval and a 3s morph.
  var CLEAR_MS=3000, MIN_MORPH_MS=3000;
  function rotationDuration(sourceDuration){
    return Math.max(sourceDuration,2*(CLEAR_MS+MIN_MORPH_MS));
  }
  function phaseAt(fraction,sourceDuration) {
    var half=rotationDuration(sourceDuration)/2;
    var p=(((fraction*2)%1)+1)%1*half;
    var edge=CLEAR_MS/2;
    function ease(v){v=Math.min(1,Math.max(0,v));return v*v*(3-2*v);}
    if(p<=edge || p>=half-edge)return {pixels:0,binary:0};
    // Stretch all five stages over the morph window, with a longer binary hold.
    var u=(p-edge)/(half-CLEAR_MS);
    if(u<.22)return {pixels:ease(u/.22),binary:0};
    if(u<.36)return {pixels:1,binary:ease((u-.22)/.14)};
    if(u<.64)return {pixels:1,binary:1};
    if(u<.78)return {pixels:1,binary:1-ease((u-.64)/.14)};
    return {pixels:1-ease((u-.78)/.22),binary:0};
  }

  // Parse only the GIF's existing frame rectangles, palettes and timing.
  // The original compressed blocks remain in memory, not a full frame atlas.
  function parseGif(input) {
    var bytes=input instanceof Uint8Array?input:new Uint8Array(input), pos=0;
    function byte(){if(pos>=bytes.length)throw Error('Truncated GIF');return bytes[pos++];}
    function u16(){return byte()|byte()<<8;}
    function take(n){if(pos+n>bytes.length)throw Error('Truncated GIF data');var v=bytes.subarray(pos,pos+n);pos+=n;return v;}
    function blocks(){var sizes=[],length=0,n;while((n=byte())!==0){sizes.push(take(n));length+=n;}return {parts:sizes,length:length};}
    function palette(packed){return take(3*(1<<((packed&7)+1)));}
    var magic=String.fromCharCode.apply(null,take(6));
    if(magic!=='GIF87a'&&magic!=='GIF89a')throw Error('Expected GIF');
    var width=u16(),height=u16(),packed=byte(),background=byte();byte();
    if(!width||!height)throw Error('Invalid GIF dimensions');
    var globalPalette=packed&128?palette(packed):null;
    var frames=[], duration=0, control={delay:100,disposal:0,transparent:null};
    while(pos<bytes.length){
      var tag=byte();
      if(tag===0x3b)break;
      if(tag===0x21){
        var label=byte();
        if(label===0xf9){
          if(byte()!==4)throw Error('Invalid GIF control');
          var flags=byte(),delay=u16()*10,index=byte();
          if(byte()!==0)throw Error('Invalid GIF control terminator');
          control={delay:delay<20?100:delay,disposal:(flags>>2)&7,transparent:(flags&1)?index:null};
        }else{blocks();}
      }else if(tag===0x2c){
        var x=u16(),y=u16(),w=u16(),h=u16(),imageFlags=byte();
        var colors=imageFlags&128?palette(imageFlags):globalPalette;
        var codeSize=byte(),compressed=blocks();
        if(!w||!h||!colors||codeSize<2||codeSize>8||x+w>width||y+h>height)throw Error('Invalid GIF image');
        frames.push({x:x,y:y,width:w,height:h,palette:colors,interlaced:!!(imageFlags&64),codeSize:codeSize,blocks:compressed,delay:control.delay,disposal:control.disposal,transparent:control.transparent,at:duration});
        duration+=control.delay;
        control={delay:100,disposal:0,transparent:null};
      }else throw Error('Unexpected GIF block');
    }
    if(!frames.length)throw Error('No GIF frames');
    return {width:width,height:height,palette:globalPalette,background:background,frames:frames,duration:duration};
  }
  function decodeLzw(frame){
    var compressed=new Uint8Array(frame.blocks.length),offset=0;
    frame.blocks.parts.forEach(function(part){compressed.set(part,offset);offset+=part.length;});
    var clear=1<<frame.codeSize,end=clear+1,next=end+1,size=frame.codeSize+1;
    var prefix=new Uint16Array(4096),suffix=new Uint8Array(4096),stack=new Uint8Array(4097);
    var output=new Uint8Array(frame.width*frame.height),out=0,bit=0,old=-1,first=0;
    while(out<output.length && bit+size<=compressed.length*8){
      var k=bit>>3;
      var code=((compressed[k]|(compressed[k+1]||0)<<8|(compressed[k+2]||0)<<16)>>(bit&7))&((1<<size)-1);
      bit+=size;
      if(code===clear){next=end+1;size=frame.codeSize+1;old=-1;continue;}
      if(code===end)break;
      if(old===-1){
        if(code>=clear)throw Error('Invalid GIF LZW start');
        output[out++]=first=code;old=code;continue;
      }
      var input=code,sp=0;
      if(code>=next){
        if(code!==next)throw Error('Invalid GIF LZW code');
        stack[sp++]=first;code=old;
      }
      while(code>=end+1){
        if(code>=next||sp>=4096)throw Error('Invalid GIF LZW dictionary');
        stack[sp++]=suffix[code];code=prefix[code];
      }
      if(code>=clear)throw Error('Invalid GIF LZW literal');
      first=code;stack[sp++]=first;
      while(sp&&out<output.length)output[out++]=stack[--sp];
      if(next<4096){
        prefix[next]=old;suffix[next]=first;next++;
        if(next===(1<<size)&&size<12)size++;
      }
      old=input;
    }
    if(out!==output.length)throw Error('Incomplete GIF image');
    return output;
  }

  // A small sequential compositor is the fallback for Safari and any browser
  // without WebCodecs ImageDecoder; it keeps only the current canvas + restore.
  function createCompositor(gif,ctx) {
    var image=ctx.createImageData(gif.width,gif.height),rgba=image.data,previous=null,restore=null;
    function clearRect(rect,transparent){
      var colors=gif.palette,base=gif.background*3;
      var valid=colors&&base+2<colors.length&&!transparent;
      for(var y=rect.y;y<rect.y+rect.height;y++){
        var p=(y*gif.width+rect.x)*4;
        for(var x=0;x<rect.width;x++,p+=4){
          rgba[p]=valid?colors[base]:0;rgba[p+1]=valid?colors[base+1]:0;
          rgba[p+2]=valid?colors[base+2]:0;rgba[p+3]=valid?255:0;
        }
      }
    }
    function draw(index){
      var f=gif.frames[index];
      if(index===0){previous=null;restore=null;clearRect({x:0,y:0,width:gif.width,height:gif.height},f.transparent!==null);}
      if(previous){
        if(previous.disposal===2)clearRect(previous,previous.transparent!==null);
        else if(previous.disposal===3&&restore)rgba.set(restore);
      }
      restore=f.disposal===3?rgba.slice():null;
      var decoded=decodeLzw(f),source=0;
      function row(y){
        var p=((f.y+y)*gif.width+f.x)*4;
        for(var x=0;x<f.width;x++,p+=4){
          var c=decoded[source++];
          if(c===f.transparent)continue;
          var q=c*3;
          rgba[p]=f.palette[q];rgba[p+1]=f.palette[q+1];rgba[p+2]=f.palette[q+2];rgba[p+3]=255;
        }
      }
      if(f.interlaced){[[0,8],[4,8],[2,4],[1,2]].forEach(function(pass){for(var y=pass[0];y<f.height;y+=pass[1])row(y);});}
      else for(var y=0;y<f.height;y++)row(y);
      ctx.putImageData(image,0,0);previous=f;
    }
    return {draw:draw};
  }

  // Retain the aspect ratio and source frames, but avoid unnecessary large
  // display buffers on phones. A 960px long edge still covers typical mobile
  // screens at roughly 2x their CSS resolution.
  function renderSize(width,height,compact){
    var ratio=compact?Math.min(1,960/Math.max(width,height)):1;
    return {width:Math.max(1,Math.round(width*ratio)),height:Math.max(1,Math.round(height*ratio))};
  }
  function makePainter(canvas,source){
    var ctx=canvas.getContext('2d'),sample=root.document.createElement('canvas');
    var sampleCtx=sample.getContext('2d',{willReadFrequently:true});
    var width=canvas.width,height=canvas.height;
    if(!ctx||!sampleCtx)throw Error('Canvas unavailable');
    return function paint(phase){
      ctx.clearRect(0,0,width,height);
      ctx.drawImage(source,0,0,width,height);
      if(phase.pixels<=0)return;
      var scale=Math.max(canvas.clientWidth/width,canvas.clientHeight/height) || .45;
      var cell=Math.max(12,Math.min(44,Math.round(9/scale)));
      var cols=Math.ceil(width/cell),rows=Math.ceil(height/cell);
      if(sample.width!==cols||sample.height!==rows){sample.width=cols;sample.height=rows;}
      sampleCtx.clearRect(0,0,cols,rows);
      sampleCtx.imageSmoothingEnabled=true;
      sampleCtx.imageSmoothingQuality='high';
      sampleCtx.drawImage(source,0,0,cols,rows);
      var data=sampleCtx.getImageData(0,0,cols,rows).data;
      // At full pixel conversion every source fragment is replaced, including
      // the thin edges between tiles. The original white backdrop stays white.
      if(phase.pixels===1){ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);}
      for(var y=0;y<rows;y++)for(var x=0;x<cols;x++){
        if(rank(x,y,0)>=phase.pixels)continue;
        var k=(y*cols+x)*4,r=data[k],g=data[k+1],b=data[k+2],a=data[k+3];
        // White negative space remains white; don't scatter binary outside
        // the original protein silhouette. Keep colors from each live frame.
        if(a<24||Math.min(r,g,b)>242)continue;
        var left=Math.round(x*width/cols),top=Math.round(y*height/rows);
        var w=Math.round((x+1)*width/cols)-left,h=Math.round((y+1)*height/rows)-top;
        ctx.clearRect(left,top,w,h);
        var isBinary=rank(x,y,1)<phase.binary;
        if(!isBinary){
          ctx.fillStyle='rgba('+r+','+g+','+b+','+(a/255)+')';
          ctx.fillRect(left,top,w,h);
        }else{
          ctx.fillStyle='#fff';ctx.fillRect(left,top,w,h);
          var lum=.2126*r+.7152*g+.0722*b,shade=lum>178?.78:1;
          ctx.fillStyle='rgba('+Math.round(r*shade)+','+Math.round(g*shade)+','+Math.round(b*shade)+','+(a/255)+')';
          var glyph=GLYPHS[rank(x,y,2)<.5?0:1],unit=Math.max(1,Math.floor(Math.min(w/4,h/6)));
          var gx=left+Math.floor((w-3*unit)/2),gy=top+Math.floor((h-5*unit)/2);
          for(var j=0;j<5;j++)for(var i=0;i<3;i++)if(glyph[j][i]==='1')ctx.fillRect(gx+i*unit,gy+j*unit,unit,unit);
        }
      }
    };
  }

  // On phones do not decode/re-fetch the entire animated GIF. A browser may
  // show only its first frame (low-power mode, Safari, or a slow decoder).
  // That must never stop the independent pixel/binary animation.
  function waitForImage(image){
    if(image.naturalWidth && image.naturalHeight)return Promise.resolve();
    return new Promise(function(resolve,reject){
      if(image.complete){reject(Error('Protein image unavailable'));return;}
      image.addEventListener('load',resolve,{once:true});
      image.addEventListener('error',function(){reject(Error('Protein image unavailable'));},{once:true});
    });
  }
  async function initCompactMorph(fallback,canvas,motion){
    var timer=null,snapshot,paint,start=0,failed=false;
    var duration=rotationDuration(0),offset=duration/2-CLEAR_MS/2;
    function clearTimer(){if(timer!==null){root.clearTimeout(timer);timer=null;}}
    function showOriginal(){canvas.hidden=true;fallback.classList.remove('home-protein-covered');}
    function fail(error){failed=true;clearTimer();showOriginal();console.warn('Protein morph unavailable:',error);}
    function tick(){
      if(failed||root.document.hidden||motion.matches){showOriginal();return;}
      try{
        var elapsed=Math.max(0,root.performance.now()-start);
        var phase=phaseAt(((elapsed+offset)%duration)/duration,duration);
        if(phase.pixels>0){
          // Display at its native aspect ratio, with the same crop as the image.
          canvas.hidden=false;paint(phase);
        }else showOriginal();
        timer=root.setTimeout(tick,50);
      }catch(error){fail(error);}
    }
    function sync(){
      clearTimer();showOriginal();
      if(failed||root.document.hidden||motion.matches)return;
      start=root.performance.now();tick();
    }
    try{
      await waitForImage(fallback);
      var size=renderSize(fallback.naturalWidth,fallback.naturalHeight,true);
      canvas.width=size.width;canvas.height=size.height;
      snapshot=root.document.createElement('canvas');
      snapshot.width=size.width;snapshot.height=size.height;
      var ctx=snapshot.getContext('2d');
      if(!ctx)throw Error('Canvas unavailable');
      ctx.drawImage(fallback,0,0,size.width,size.height);
      // The image remains loaded and visible underneath; the opaque overlay
      // is shown only for the digital stage, retaining native rotation if it runs.
      paint=makePainter(canvas,snapshot);
      canvas.style.backgroundColor='#fff';
      if(motion.addEventListener)motion.addEventListener('change',sync);
      else if(motion.addListener)motion.addListener(sync);
      root.document.addEventListener('visibilitychange',sync);
      sync();
    }catch(error){fail(error);}
  }

  // Mobile: paint two textures only once, then let the CSS compositor
  // crossfade the native protein, pixel blocks, and binary glyphs.
  // No repeated GIF decoding, canvas readback, or JS animation timers.
  async function initMobileMorph(fallback,canvas,motion){
    var mount=canvas.parentNode;
    if(!mount)return initCompactMorph(fallback,canvas,motion);
    var binary=null,control=null,ready=false,userMotion=false;
    function sync(){
      if(!ready)return;
      var allowed=!motion.matches||userMotion;
      mount.classList.toggle('home-protein-mobile-playing',allowed);
      control.hidden=!motion.matches;
      control.textContent=userMotion?'Ⅱ':'▶';
      control.setAttribute('aria-label',userMotion?'Pause protein animation':'Play protein animation');
      control.setAttribute('aria-pressed',String(userMotion));
    }
    try{
      await waitForImage(fallback);
      var size=renderSize(fallback.naturalWidth,fallback.naturalHeight,true);
      var source=root.document.createElement('canvas');
      source.width=size.width;source.height=size.height;
      var ctx=source.getContext('2d');
      if(!ctx)throw Error('Canvas unavailable');
      ctx.drawImage(fallback,0,0,size.width,size.height);
      canvas.width=size.width;canvas.height=size.height;
      binary=root.document.createElement('canvas');
      binary.width=size.width;binary.height=size.height;
      binary.className='home-protein-canvas home-protein-mobile-binary';
      binary.setAttribute('aria-hidden','true');
      canvas.classList.add('home-protein-mobile-pixels');
      makePainter(canvas,source)({pixels:1,binary:0});
      makePainter(binary,source)({pixels:1,binary:1});
      canvas.hidden=false;binary.hidden=false;
      canvas.setAttribute('aria-hidden','true');
      mount.appendChild(binary);
      control=root.document.createElement('button');
      control.type='button';
      control.className='home-protein-mobile-play';
      control.hidden=true;
      control.addEventListener('click',function(){userMotion=!userMotion;sync();});
      mount.appendChild(control);
      mount.classList.add('home-protein-mobile-ready');
      ready=true;
      if(motion.addEventListener)motion.addEventListener('change',sync);
      else if(motion.addListener)motion.addListener(sync);
      sync();
    }catch(error){
      if(binary&&binary.parentNode)binary.parentNode.removeChild(binary);
      if(control&&control.parentNode)control.parentNode.removeChild(control);
      canvas.classList.remove('home-protein-mobile-pixels');
      canvas.removeAttribute('aria-hidden');
      canvas.hidden=true;
      console.warn('Mobile texture morph unavailable; using canvas loop:',error);
      return initCompactMorph(fallback,canvas,motion);
    }
  }

  async function init(mount){
    if(!mount||!mount.querySelector)return;
    var fallback=mount.querySelector('.home-protein-original'),canvas=mount.querySelector('.home-protein-canvas');
    if(!fallback||!canvas)return;
    var timer=null,version=0,decoder=null,failed=false;
    var motion=root.matchMedia('(prefers-reduced-motion: reduce)');
    var compact=root.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
    if(compact)return initMobileMorph(fallback,canvas,motion);
    if(!root.fetch)return initCompactMorph(fallback,canvas,motion);
    var originalSrc=fallback.getAttribute('src');
    try{
      var response=await root.fetch(originalSrc);
      if(!response.ok)throw Error('Protein animation unavailable');
      var bytes=await response.arrayBuffer(),gif=parseGif(bytes);
      var playbackDuration=rotationDuration(gif.duration),playbackScale=playbackDuration/gif.duration;
      var size=renderSize(gif.width,gif.height,compact);
      canvas.width=size.width;canvas.height=size.height;
      fallback.setAttribute('width',String(gif.width));fallback.setAttribute('height',String(gif.height));
      var source=root.document.createElement('canvas');
      source.width=gif.width;source.height=gif.height;
      var sourceCtx=source.getContext('2d');
      if(!sourceCtx)throw Error('Canvas unavailable');
      var compositor=createCompositor(gif,sourceCtx),paint=makePainter(canvas,source);
      if(typeof root.ImageDecoder==='function'){
        try{
          decoder=new root.ImageDecoder({data:bytes,type:'image/gif',preferAnimation:true});
          await decoder.tracks.ready;
          if(!decoder.tracks.selectedTrack||decoder.tracks.selectedTrack.frameCount!==gif.frames.length){decoder.close();decoder=null;}
        }catch(e){if(decoder){try{decoder.close();}catch(_){} }decoder=null;}
      }
      async function draw(index){
        if(decoder){
          try{
            var result=await decoder.decode({frameIndex:index,completeFramesOnly:true});
            var video=result.image;
            try{sourceCtx.clearRect(0,0,gif.width,gif.height);sourceCtx.drawImage(video,0,0);}
            finally{video.close();}
            return;
          }catch(e){
            try{decoder.close();}catch(_){}decoder=null;
            // Reconstruct the same frame sequentially if native decoding fails.
            for(var i=0;i<=index;i++)compositor.draw(i);
            return;
          }
        }
        compositor.draw(index);
      }
      function restoreOriginal(){
        canvas.hidden=true;fallback.classList.remove('home-protein-covered');
      }
      function fail(error){
        failed=true;
        if(timer!==null)root.clearTimeout(timer);
        if(decoder){try{decoder.close();}catch(_){}}
        restoreOriginal();
        console.warn('Protein rotation unavailable; using independent morph:',error);
        initCompactMorph(fallback,canvas,motion);
      }
      // Serialize decoding, even when motion or visibility changes mid-frame.
      var pending=Promise.resolve();
      function render(index,token,animate){
        pending=pending.then(async function(){
          if(failed||token!==version)return;
          var started=root.performance.now();
          await draw(index);
          if(token!==version||failed)return;
          paint(animate?phaseAt(gif.frames[index].at/gif.duration,gif.duration):{pixels:0,binary:0});
          canvas.hidden=false;fallback.classList.add('home-protein-covered');
          if(animate){
            var delay=Math.max(0,gif.frames[index].delay*playbackScale-(root.performance.now()-started));
            timer=root.setTimeout(function(){render((index+1)%gif.frames.length,token,true);},delay);
          }
        }).catch(fail);
      }
      function sync(){
        if(failed)return;
        version++;
        if(timer!==null){root.clearTimeout(timer);timer=null;}
        if(root.document.hidden)return;
        // A fresh pass from frame zero avoids stale GIF disposal state.
        render(0,version,!motion.matches);
      }
      if(motion.addEventListener)motion.addEventListener('change',sync);
      else if(motion.addListener)motion.addListener(sync);
      root.document.addEventListener('visibilitychange',sync);
      sync();
    }catch(error){
      if(decoder){try{decoder.close();}catch(_){}}
      canvas.hidden=true;fallback.classList.remove('home-protein-covered');
      console.warn('Protein rotation unavailable; using independent morph:',error);
      return initCompactMorph(fallback,canvas,motion);
    }
  }
  var api={parseGif:parseGif,decodeLzw:decodeLzw,createCompositor:createCompositor,phaseAt:phaseAt,rotationDuration:rotationDuration,renderSize:renderSize,rank:rank,init:init};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.HomeProtein=api;
})(typeof window!=='undefined'?window:this);
