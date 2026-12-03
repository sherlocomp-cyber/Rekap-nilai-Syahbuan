(function(){
  var panel=document.getElementById('tampilanPanel'),btn=document.getElementById('tampilanBtn');
  if(!panel||!btn) return;
  var steps=[0.6,0.7,0.8,0.9,1,1.1,1.2,1.35,1.5,1.75,2];
  function set(k,v){try{localStorage.setItem(k,String(v));}catch(e){}}
  function near(v){var b=0;for(var i=1;i<steps.length;i++){if(Math.abs(steps[i]-v)<Math.abs(steps[b]-v))b=i;}return b;}
  function nativeOK(){return !!((window.AndroidOrient&&window.AndroidOrient.set)||(screen.orientation&&screen.orientation.lock));}
  function ui(){
    var c=__rnCfg(),i=near(c.z);
    panel.querySelectorAll('.tp-seg').forEach(function(sg){var k=sg.getAttribute('data-k'),cur=k==='mode'?c.mode:(k==='full'?(localStorage.getItem('rn_full')!=='0'?'1':'0'):c.o);sg.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-v')===cur);});});
    document.getElementById('tpVal').textContent=Math.round(steps[i]*100)+'%';
    document.getElementById('tpOut').disabled=i<=0; document.getElementById('tpIn').disabled=i>=steps.length-1;
    btn.innerHTML=c.mode==='desktop'?'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>':(c.o==='landscape'?'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="10" rx="2.5"/><path d="M18 12h.01"/></svg>':'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/></svg>');
    document.getElementById('tpNote').textContent=(localStorage.getItem('rn_full')==='1'&&!(window.AndroidOrient&&window.AndroidOrient.fullscreen))?'Layar penuh hanya di APK versi terbaru.':(localStorage.getItem('rn_nometa')==='1'&&c.mode==='desktop')?'Mode Desktop butuh APK versi terbaru (build ulang di GitHub).':((c.o!=='auto'&&!nativeOK())?'Kunci orientasi hanya berfungsi di APK terbaru.':(c.mode==='desktop'?'Mode desktop paling nyaman dipakai dengan layar lanskap.':''));
  }
  function verify(){
    var s=__rnContent(__rnCfg()),m=/width=(\d+)/.exec(s),exp=m?+m[1]:__rnDevW();
    if(!exp) return;
    var ok=Math.abs(document.documentElement.clientWidth-exp)<=8;
    if(ok){
      try{sessionStorage.removeItem('rn_rl');}catch(e){}
      if(localStorage.getItem('rn_nometa')==='1'){set('rn_nometa','0');__rnCss();ui();}
      return;
    }
    var tried=false; try{tried=!!sessionStorage.getItem('rn_rl');}catch(e){}
    if(!tried){ try{sessionStorage.setItem('rn_rl','1');}catch(e){} location.reload(); return; }
    set('rn_nometa','1'); __rnCss(); ui(); // WebView mengabaikan meta viewport -> pakai zoom CSS
  }
  var vt=null;
  function apply(){ __rnApply(); ui(); clearTimeout(vt); vt=setTimeout(verify,700); }
  panel.querySelectorAll('.tp-seg').forEach(function(sg){
    sg.addEventListener('click',function(e){
      var b=e.target.closest('button'); if(!b) return;
      var k=sg.getAttribute('data-k'),v=b.getAttribute('data-v');
      if(k==='mode'){ set('rn_mode',v); try{localStorage.removeItem('rn_desktop');}catch(x){} apply(); }
      else if(k==='full'){ set('rn_full',v); __rnFull(v==='1'); apply(); }
      else { set('rn_orient',v); __rnOrient(v); apply(); }
    });
  });
  document.getElementById('tpOut').addEventListener('click',function(){var i=near(__rnCfg().z);if(i>0){set('rn_zoom',steps[i-1]);apply();}});
  document.getElementById('tpIn').addEventListener('click',function(){var i=near(__rnCfg().z);if(i<steps.length-1){set('rn_zoom',steps[i+1]);apply();}});
  document.getElementById('tpVal').addEventListener('click',function(){set('rn_zoom',1);apply();});
  document.getElementById('tpReset').addEventListener('click',function(){set('rn_mode','auto');set('rn_zoom',1);set('rn_orient','auto');__rnOrient('auto');set('rn_full','1');__rnFull(true);apply();});
  btn.addEventListener('click',function(e){e.stopPropagation();panel.hidden=!panel.hidden;if(!panel.hidden)ui();});
  document.addEventListener('click',function(e){if(!panel.hidden&&!panel.contains(e.target)&&e.target!==btn)panel.hidden=true;});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')panel.hidden=true;});
  ui(); setTimeout(verify,900);
})();
