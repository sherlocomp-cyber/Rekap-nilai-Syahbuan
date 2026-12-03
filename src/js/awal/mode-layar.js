(function(){
  function g(k,d){try{var v=localStorage.getItem(k);return v==null?d:v;}catch(e){return d;}}
  function mm(q){try{return matchMedia(q).matches;}catch(e){return false;}}
  var DEF='width=device-width, initial-scale=1, viewport-fit=cover';
  window.__rnDevW=function(){var a=screen.width||0,b=screen.height||0,s=Math.min(a,b),l=Math.max(a,b);if(!s)return 0;return mm('(orientation: landscape)')?l:s;};
  window.__rnCfg=function(){var m=g('rn_mode',null);if(m==null)m=g('rn_desktop','0')==='1'?'desktop':'auto';return{mode:m,z:parseFloat(g('rn_zoom','1'))||1,o:g('rn_orient','auto')};};
  window.__rnContent=function(c){
    var dev=window.__rnDevW(), ext=', minimum-scale=0.1, maximum-scale=5, user-scalable=yes, viewport-fit=cover', w;
    if(c.mode==='desktop') w=Math.round(Math.max(1000,dev)/c.z);
    else if(!dev||Math.abs(c.z-1)<0.001) return mm('(orientation: landscape)')||c.mode==='hp'?'width=device-width, initial-scale=1'+ext:DEF;
    else w=Math.round((c.mode==='hp'?Math.min(dev,899):dev)/c.z);
    return 'width='+w+ext;
  };
  window.__rnApply=function(){
    var c=window.__rnCfg(),m=document.querySelector('meta[name=viewport]'),s=window.__rnContent(c);
    if(m&&m.getAttribute('content')!==s) m.setAttribute('content',s);
    document.documentElement.classList.toggle('desktop-mode',c.mode==='desktop');
    window.__rnCss();
  };
  window.__rnCss=function(){
    var c=window.__rnCfg(),on=g('rn_nometa','0')==='1'&&c.mode!=='desktop'&&Math.abs(c.z-1)>0.001;
    document.documentElement.style.zoom=on?c.z:'';
  };
  window.__rnOrient=function(o){
    try{
      if(window.AndroidOrient&&window.AndroidOrient.set){window.AndroidOrient.set(o);return true;}
      if(screen.orientation&&screen.orientation.lock){
        if(o==='auto'){if(screen.orientation.unlock)screen.orientation.unlock();return true;}
        screen.orientation.lock(o).catch(function(){});return true;
      }
    }catch(e){}
    return false;
  };
  window.__rnApply();
  window.__rnFull=function(on){
    try{
      if(window.AndroidOrient&&window.AndroidOrient.fullscreen){window.AndroidOrient.fullscreen(!!on);return true;}
      var e=document.documentElement;
      if(on){var f=e.requestFullscreen||e.webkitRequestFullscreen;if(f){var r=f.call(e);if(r&&r.catch)r.catch(function(){});return true;}}
      else if(document.fullscreenElement&&document.exitFullscreen){document.exitFullscreen();return true;}
    }catch(x){}
    return false;
  };
  var c0=window.__rnCfg(); if(c0.o!=='auto') window.__rnOrient(c0.o);
  if(g('rn_full','1')!=='0') window.__rnFull(true);
  try{
    var mq=matchMedia('(orientation: landscape)'),h=function(){setTimeout(window.__rnApply,120);setTimeout(window.__rnApply,500);};
    if(mq.addEventListener) mq.addEventListener('change',h); else mq.addListener(h);
  }catch(e){}
})();
