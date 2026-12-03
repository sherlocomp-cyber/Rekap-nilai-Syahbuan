/* =========================================================================
   FASE 4 — KEYBOARD & INPUT HP
   - inputmode numerik untuk semua <input type=number>
   - input yang difokuskan digulir ke tengah supaya tidak tertutup keyboard
   - saat keyboard terbuka, navigasi bawah & FAB disembunyikan (class kb-open)
   ========================================================================= */
(function(){
  const root = document.documentElement;
  document.addEventListener('focusin', e=>{
    const el = e.target;
    if(!el || !el.matches) return;
    if(el.matches('input[type=number]')){
      if(!el.hasAttribute('inputmode')) el.setAttribute('inputmode','decimal');
      if(!el.hasAttribute('enterkeyhint')) el.setAttribute('enterkeyhint','next');
    }
    if(el.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=date]):not([type=range]),textarea')){
      setTimeout(()=>{ if(document.activeElement===el){ try{ el.scrollIntoView({block:'center', behavior:'smooth'}); }catch(err){} } }, 320);
    }
  });
  const vv = window.visualViewport;
  if(vv){
    const cek = ()=>{
      const kb = window.innerHeight - vv.height - vv.offsetTop;
      root.classList.toggle('kb-open', kb > 140 && vv.scale < 1.05); // saat di-zoom, tinggi visual ikut mengecil: abaikan
    };
    vv.addEventListener('resize', cek);
    vv.addEventListener('scroll', cek);
  }
  const toast = document.getElementById('toast');
  if(toast){ toast.setAttribute('role','status'); toast.setAttribute('aria-live','polite'); }
  perbaruiStatusHeader_();
})();

