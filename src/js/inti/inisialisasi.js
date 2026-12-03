/* =========================================================================
   INISIALISASI
   ========================================================================= */
refreshAllDropdowns();
gotoPage('dashboard');
if(SYNC.url){ setTimeout(()=> pullFromFirebase(false), 300); }
// Perubahan yang belum sempat terkirim sebelum tab ditutup: kirim begitu aplikasi dibuka lagi.
if(SYNC.url && SYNC.auto && adaPerubahanBelumTerkirim){ setTimeout(()=> scheduleAutoPush(), 600); }
// Saat aplikasi masuk background, kirim perubahan tertunda (merge aman) tanpa menunggu timer.
document.addEventListener('visibilitychange', ()=>{
  if(document.hidden){ try{ pomoSaveState(); }catch(e){} }
  if(document.hidden && SYNC.auto && SYNC.url && adaPerubahanBelumTerkirim){ clearTimeout(pushTimer); pushToFirebase(true); }
});

// Cek pembaruan dari Firebase secara berkala (mis. perubahan dari
// perangkat lain), supaya tidak perlu refresh manual. Dilewati kalau
// sedang aktif mengetik di sebuah kolom, supaya input yang belum
// tersimpan tidak tertimpa.
const POLL_INTERVAL_MS = 45000;
setInterval(()=>{
  if(!SYNC.auto || !SYNC.url || document.hidden) return;
  const active = document.activeElement;
  const mainEl = document.querySelector('main');
  const sedangMengetik = active && mainEl && mainEl.contains(active) &&
    ['INPUT','SELECT','TEXTAREA'].includes(active.tagName);
  if(sedangMengetik) return;
  pullFromFirebase(false);
}, POLL_INTERVAL_MS);

