/* =========================================================================
   NAVIGASI BAWAH KUSTOM: Beranda | terakhir #1 | terakhir #2 | kustom | Lainnya
   - 2 tombol tengah otomatis diisi halaman yang terakhir dibuka
   - 1 tombol kustom: TAHAN LAMA (0,5 dtk) untuk memilih halaman sendiri
   ========================================================================= */
const NAV_KEY_ = 'appRekapNilaiSekolah_v2_navQuick';
const NAV_INFO_ = {
  uts:{l:'UTS/STS',i:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>'}, setuptugas:{l:'Setup',i:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>'}, harian:{l:'Harian',i:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>'},
  rekapmapel:{l:'Rekap',i:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-8"/><path d="M22 20H2"/></svg>'}, rapor:{l:'Rapor',i:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h6"/></svg>'}, remedial:{l:'Remedial',i:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>'},
  rekaptugas:{l:'Pengerjaan',i:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 6 1.6 1.6L8 4"/><path d="m3 12.5 1.6 1.6L8 10.5"/><path d="m3 19 1.6 1.6L8 17"/><path d="M12 6h9"/><path d="M12 12.5h9"/><path d="M12 19h9"/></svg>'}, pengaturan:{l:'Pengaturan',i:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 6H10"/><path d="M6 6H3"/><path d="M21 12h-3"/><path d="M14 12H3"/><path d="M21 18H10"/><path d="M6 18H3"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/></svg>'}, dashboard:{l:'Beranda',i:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/></svg>'}
};
const NAV_RECENT_OK_ = ['uts','setuptugas','harian','rekapmapel','rapor','remedial','rekaptugas'];
let NAV_ = (function(){
  let o=null; try{ o=JSON.parse(lsGet_(NAV_KEY_)||'null'); }catch(e){}
  if(!o || !Array.isArray(o.slots)) o={slots:['uts','rekapmapel'], old:0, custom:'rapor'};
  if(!NAV_INFO_[o.custom] || ['dashboard','setuptugas','harian'].includes(o.custom)) o.custom='rapor';
  o.slots = o.slots.filter(x=>NAV_RECENT_OK_.includes(x)).slice(0,2);
  o.old = o.old===1?1:0;
  return o;
})();
function navFixSlots_(){
  NAV_.slots=['setuptugas','harian']; return;
  const used = new Set([NAV_.custom]);
  const out=[];
  NAV_.slots.forEach(x=>{ if(!used.has(x)){ used.add(x); out.push(x); } });
  for(const x of ['uts','harian','rekapmapel','rapor','setuptugas','remedial','rekaptugas']){
    if(out.length>=2) break;
    if(!used.has(x)){ used.add(x); out.push(x); }
  }
  NAV_.slots = out;
}
function navSave_(){ lsSet_(NAV_KEY_, JSON.stringify(NAV_)); }
function navRender_(){
  navFixSlots_();
  const set=(id,page)=>{
    const b=document.getElementById(id); if(!b) return;
    const inf=NAV_INFO_[page];
    b.dataset.page=page;
    b.querySelector('.nav-icon').innerHTML=inf.i;
    b.querySelector('span:last-child').textContent=inf.l;
    b.setAttribute('aria-label', inf.l + (id==='navCustom' ? ' (tahan lama untuk mengganti)' : ''));
    b.classList.toggle('active', page===currentPageId());
  };
  set('navR1', NAV_.slots[0]);
  set('navR2', NAV_.slots[1]);
  set('navCustom', NAV_.custom);
}
function navTrack_(p){
  navRender_(); return;
  if(!NAV_RECENT_OK_.includes(p) || p===NAV_.custom){ navRender_(); return; }
  navFixSlots_();
  const idx = NAV_.slots.indexOf(p);
  if(idx>=0){ NAV_.old = 1-idx; }                // yang baru dibuka = terbaru, yang lain jadi "lama"
  else { NAV_.slots[NAV_.old]=p; NAV_.old = 1-NAV_.old; } // ganti yang paling lama
  navSave_(); navRender_();
}
function navOpenPicker_(){
  const old=document.getElementById('navPickerOverlay'); if(old) old.remove();
  const ov=document.createElement('div'); ov.id='navPickerOverlay';
  const opts=['uts','rekapmapel','rapor','remedial','rekaptugas','pengaturan'];
  const full={uts:'UTS/STS',setuptugas:'Setup Tugas',harian:'Nilai Harian',rekapmapel:'Rekap per Mapel',rapor:'Rapor Ringkas',remedial:'Remedial',rekaptugas:'Rekap Pengerjaan',pengaturan:'Pengaturan'};
  ov.innerHTML='<div class="np-box"><div class="np-head">Pilih tombol kustom</div><div class="np-sub">Halaman ini akan selalu ada di navigasi bawah.</div><div class="np-grid">'+
    opts.map(k=>`<button type="button" data-np="${k}" class="${k===NAV_.custom?'sel':''}"><span>${NAV_INFO_[k].i}</span>${full[k]}</button>`).join('')+
    '</div><button type="button" class="np-close">Batal</button></div>';
  ov.addEventListener('click',e=>{
    if(e.target===ov || e.target.closest('.np-close')){ ov.remove(); return; }
    const b=e.target.closest('button[data-np]'); if(!b) return;
    NAV_.custom=b.dataset.np; navSave_(); navRender_(); ov.remove();
    try{ showToast('Tombol kustom: '+full[NAV_.custom]); }catch(_){}
  });
  document.body.appendChild(ov);
}
(function(){
  const b=document.getElementById('navCustom'); if(!b) return;
  let timer=null, fired=false;
  const start=()=>{ fired=false; clearTimeout(timer); timer=setTimeout(()=>{ fired=true; if(navigator.vibrate){try{navigator.vibrate(25);}catch(_){}} navOpenPicker_(); },500); };
  const cancel=()=>{ clearTimeout(timer); };
  b.addEventListener('pointerdown',start);
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,cancel));
  b.addEventListener('contextmenu',e=>e.preventDefault());
  b.addEventListener('click',e=>{ if(fired){ e.stopPropagation(); e.preventDefault(); fired=false; } });
})();
document.getElementById('tabNav').addEventListener('click', e=>{
  const b = e.target.closest('button[data-page]');
  if(b) gotoPage(b.dataset.page);
});
document.getElementById('page-dashboard').addEventListener('click', e=>{
  const b = e.target.closest('button[data-page]');
  if(b) gotoPage(b.dataset.page);
});

let DASH_PERIOD = lsGet_('appRekapNilaiSekolah_v2_dashPeriod') || 'semua';
document.getElementById('dashPeriod').addEventListener('click', e=>{
  const b = e.target.closest('button[data-period]');
  if(!b) return;
  DASH_PERIOD = b.dataset.period;
  lsSet_('appRekapNilaiSekolah_v2_dashPeriod', DASH_PERIOD);
  renderDashboard();
});
// Batas tanggal (string "YYYY-MM-DD") untuk filter periode dashboard.
function dashPeriodStart_(){
  const now = new Date();
  if(DASH_PERIOD==='minggu'){
    const d = new Date(now);
    const dow = (d.getDay()+6)%7; // Senin=0
    d.setDate(d.getDate()-dow);
    return d.toISOString().slice(0,10);
  }
  if(DASH_PERIOD==='bulan'){
    return now.toISOString().slice(0,7)+'-01';
  }
  return null; // 'semua'
}

