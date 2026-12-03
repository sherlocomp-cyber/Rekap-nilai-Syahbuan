/* ---- Fase 5: Service worker (offline) + label rail tablet ---- */
(function(){
  document.querySelectorAll('.sidebar-nav button[data-page]').forEach(b=>{
    const t = (b.querySelector('span:last-child')||{}).textContent;
    if(t){ b.title = t; b.setAttribute('aria-label', t); }
  });
  if(!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('sw.js').then(reg=>{
      reg.addEventListener('updatefound', ()=>{
        const w = reg.installing;
        if(!w) return;
        w.addEventListener('statechange', ()=>{
          if(w.state==='installed' && navigator.serviceWorker.controller){
            try{ showToast('Versi baru tersedia — tutup & buka lagi aplikasi untuk memperbarui.'); }catch(e){}
          }
        });
      });
    }).catch(()=>{ /* offline mode tidak aktif; aplikasi tetap jalan */ });
  });
})();
