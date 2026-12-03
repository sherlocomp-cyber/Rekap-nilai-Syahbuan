/* =========================================================================
   MODE GELAP / TERANG (tombol manual, tersimpan di perangkat ini)
   ========================================================================= */
const THEME_KEY = 'appTheme';
const THEME_META_WARNA = {light:'#F2F5F3', dark:'#0C1210', amoled:'#000000'};
function themeEfektifGelap(){
  const attr = document.documentElement.getAttribute('data-theme');
  if(attr) return attr === 'dark';
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}
// Mode aktif: 'light' | 'dark' | 'amoled' (amoled = gelap dengan latar hitam pekat)
function themeModeAktif_(){
  if(document.documentElement.getAttribute('data-amoled') === '1') return 'amoled';
  return themeEfektifGelap() ? 'dark' : 'light';
}
function perbaruiTombolTheme(){
  const btn = document.getElementById('themeToggle');
  if(!btn) return;
  const mode = themeModeAktif_();
  const info = {light:['<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>','Ganti ke mode gelap'], dark:['<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="currentColor"/></svg>','Ganti ke mode hitam pekat (AMOLED)'], amoled:['<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>','Ganti ke mode terang']}[mode];
  btn.innerHTML = info[0];
  btn.title = info[1];
  btn.setAttribute('aria-label', info[1]);
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', THEME_META_WARNA[mode]);
}
function terapkanTheme(t){
  const root = document.documentElement;
  if(t === 'light' || t === 'dark' || t === 'amoled'){
    root.setAttribute('data-theme', t === 'light' ? 'light' : 'dark');
    if(t === 'amoled') root.setAttribute('data-amoled', '1'); else root.removeAttribute('data-amoled');
  } else {
    root.removeAttribute('data-theme');
    root.removeAttribute('data-amoled');
  }
  perbaruiTombolTheme();
}
document.getElementById('themeToggle').addEventListener('click', ()=>{
  const next = {light:'dark', dark:'amoled', amoled:'light'}[themeModeAktif_()];
  try{ localStorage.setItem(THEME_KEY, next); }catch(e){}
  terapkanTheme(next);
  showToast({light:'Mode terang', dark:'Mode gelap', amoled:'Mode hitam pekat (AMOLED)'}[next]);
});
terapkanTheme(lsGet_(THEME_KEY));

