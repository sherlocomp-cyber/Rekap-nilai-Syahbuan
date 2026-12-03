/* =========================================================================
   NAVIGASI TAB
   ========================================================================= */
const PAGES = ['dashboard','pengaturan','uts','setuptugas','harian','rekapmapel','rapor','remedial','rekaptugas'];
function gotoPage(p){
  try{ navTrack_(p); }catch(e){}
  PAGES.forEach(id => {
    document.getElementById('page-'+id).classList.toggle('active', id===p);
  });
  document.querySelectorAll('#tabNav button').forEach(b => {
    b.classList.toggle('active', b.dataset.page === p);
  });
  // Ingat halaman menu terakhir (selain Beranda/Pengaturan sendiri) supaya
  // Beranda bisa menawarkan tombol "Lanjutkan terakhir dibuka".
  if(DASH_TILE_INFO[p]) lsSet_(LAST_PAGE_KEY, p);
  try{ navRender_(); }catch(e){}
  if(p==='dashboard') renderDashboard();
  if(p==='pengaturan') renderPengaturan();
  if(p==='uts') renderUts();
  if(p==='setuptugas') renderSetupTugas();
  if(p==='harian') renderHarian();
  if(p==='rekapmapel') renderRekapMapel();
  if(p==='rapor') renderRapor();
  if(p==='remedial') renderRemedial();
  if(p==='rekaptugas') renderRekapTugas();
  // Pomodoro hanya menggambar widget yang terlihat; segarkan widget halaman yang baru dibuka
  try{ pomoRenderAll(); }catch(e){ /* Pomodoro belum siap saat inisialisasi awal */ }
}

