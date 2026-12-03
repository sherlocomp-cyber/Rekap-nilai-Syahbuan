/* =========================================================================
   NILAI HARIAN - MODE CEPAT (satu tugas untuk semua siswa)
   ========================================================================= */
const HNQ = {tid:null, hanyaKosong:false, cari:''};
function hnqLS_(k, v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k, v); }catch(e){} return null; }
function hnqMode_(){ return hnqLS_('rn_hn_mode')==='tabel' ? 'tabel' : 'cepat'; }
function hnqKosong_(v){ return v===undefined || v===null || v===''; }
function hnqApplyMode_(){
  const m = hnqMode_();
  document.getElementById('page-harian').classList.toggle('hn-quick', m==='cepat');
  document.querySelectorAll('#hnModeSwitch button').forEach(b=> b.classList.toggle('on', b.dataset.mode===m));
  if(m==='cepat') hnqRender_(); else { drawHnKolomConfig(); drawHnTable(); }
}
function hnqTugasList_(){
  const {mapel, kelas} = currentHnSel(); const ko = getKelasObj(kelas);
  if(!mapel || !ko) return [];
  return DB.tugas.filter(t=> t.mapel===mapel && t.kelompok===ko.kelompok);
}
function hnqTugas_(){ return DB.tugas.find(t=> t.id===HNQ.tid); }
function hnqNilaiMaks_(t){ return t.jenis==='angka' ? t.nilaiMaks : t.jumlahSoal; }
function hnqIsNum_(t){ return t.jenis==='angka' || t.jenis==='skorsoal'; }
function hnqOpsi_(t){
  if(t.jenis==='checklist') return [{v:'ya', l:'✓ Ya'}, {v:'tidak', l:'✗ Tidak'}];
  if(t.jenis==='skala'){ const a=[]; for(let i=1;i<=t.skalaMax;i++) a.push({v:String(i), l:String(i)}); return a; }
  if(t.jenis==='predikat') return PREDIKAT_LEVELS.map(p=>({v:p, l:p}));
  if(isPilihan_(t.jenis)) return pilihanOpts_(t).map(o=>({v:o.l, l:o.l}));
  return [];
}
const HN_STATUS = {TH:'Tidak hadir', IZ:'Izin/sakit', BM:'Belum kumpul'};
function hnIsStatus_(v){ return v==='TH' || v==='IZ' || v==='BM'; }
// Siswa "terlindung": punya status atau nilai individu, sehingga nilai kelompok tidak menimpanya
function hnLindung_(t, nama){ return hnIsStatus_((DB.nilaiHarian[t.id]||{})[nama]) || !!(t.ind && t.ind[nama]); }
function hnKkm_(){ return (DB.remedialKKM===undefined || DB.remedialKKM===null) ? 70 : DB.remedialKKM; }
function hnqGrupRaw_(t, names){
  const rec = DB.nilaiHarian[t.id] || {}, n = names.find(x=> !hnLindung_(t, x));
  if(n===undefined){ const m = names.find(x=> t.ind && t.ind[x] && t.indG && t.indG[x]!==undefined); if(m!==undefined) return t.indG[m]; }
  return rec[n!==undefined ? n : names[0]];
}
function hnqAdaKel_(t, kelas){ return getSiswaList(kelas).some(s=> noKelompokSiswa_(t, kelas, s.nama)); }
function hnqRender_(){
  const box = document.getElementById('hnQuick'); if(!box) return;
  const {mapel, kelas} = currentHnSel();
  const list = hnqTugasList_();
  if(!mapel || !kelas || !list.length){
    box.innerHTML = '<div class="empty-note">Belum ada tugas untuk mapel &amp; kelas ini. Buat dulu di menu "Setup Tugas".</div>';
    return;
  }
  const key = keyOf(mapel, kelas);
  const siswa = getSiswaList(kelas).map(s=>s.nama);
  let tid = HNQ.tid;
  if(!list.some(t=>t.id===tid)) tid = hnqLS_('rn_hnq_'+key);
  if(!list.some(t=>t.id===tid)){
    const belum = list.find(t=> siswa.some(n=> hnqKosong_((DB.nilaiHarian[t.id]||{})[n])));
    tid = (belum || list[0]).id;
  }
  HNQ.tid = tid; hnqLS_('rn_hnq_'+key, tid);
  const idx = list.findIndex(t=>t.id===tid), t = list[idx], adaKel = hnqAdaKel_(t, kelas);
  const mx = hnqIsNum_(t) ? hnqNilaiMaks_(t) : null;
  const fillCtl = hnqIsNum_(t)
    ? `<input type="number" inputmode="decimal" step="any" min="0" max="${mx}" id="hnqFillVal" placeholder="0-${mx}">`
    : `<select id="hnqFillVal">${hnqOpsi_(t).map(o=>`<option value="${escapeHtml(o.v)}">${escapeHtml(o.l)}</option>`).join('')}</select>`;
  box.innerHTML = `
    <div class="hnq-top">
      <button type="button" class="btn secondary hnq-nav hnq-go" data-dir="-1" aria-label="Tugas sebelumnya" ${idx===0?'disabled':''}>‹</button>
      <select id="hnqTugas" aria-label="Pilih tugas">${list.map(x=>`<option value="${x.id}" ${x.id===tid?'selected':''}>${escapeHtml(x.nama)} (TP${x.tp}, ${jenisLabel(x)})</option>`).join('')}</select>
      <button type="button" class="btn secondary hnq-nav hnq-go" data-dir="1" aria-label="Tugas berikutnya" ${idx===list.length-1?'disabled':''}>›</button>
    </div>
    <div class="hnq-prog"><div class="hnq-bar"><i id="hnqBar"></i></div><span id="hnqProgTxt"></span></div>
    <div class="hnq-tools">
      <input type="search" id="hnqCari" placeholder="Cari nama siswa..." value="${escapeHtml(HNQ.cari)}">
      <label><input type="checkbox" id="hnqKosongSaja" ${HNQ.hanyaKosong?'checked':''}> Belum diisi saja</label>
      ${adaKel ? `<label><input type="checkbox" id="hnqIndiv" ${t.nilaiIndividu?'checked':''}> Nilai individu berbeda</label>` : ''}
    </div>
    <div class="hnq-fill"><span>Isi yang masih kosong dengan:</span>${fillCtl}<button type="button" class="btn secondary" id="hnqFill">Isi kosong</button></div>
    <small class="hnq-hint">Ketuk nama siswa untuk menandai <b>Tidak hadir → Izin → Belum kumpul</b> (tidak dihitung ke rata-rata).${adaKel ? ' Nilai kelompok tidak menimpa siswa yang ditandai atau yang punya nilai individu. Nilai akhir siswa dengan nilai individu = (nilai kelompok + nilai individu) ÷ 2.' : ''}</small>
    <div id="hnqStat" class="hnq-stat"></div>
    <div id="hnqList"></div>`;
  hnqRows_();
}
function hnqProg_(){
  const t = hnqTugas_(); if(!t) return;
  const siswa = getSiswaList(currentHnSel().kelas).map(s=>s.nama);
  const rec = DB.nilaiHarian[t.id] || {}, kkm = hnKkm_();
  const n = siswa.filter(x=> !hnqKosong_(rec[x])).length;
  const bar = document.getElementById('hnqBar'), txt = document.getElementById('hnqProgTxt'), st = document.getElementById('hnqStat');
  if(bar) bar.style.width = (siswa.length ? Math.round(n/siswa.length*100) : 0) + '%';
  if(txt) txt.textContent = n + '/' + siswa.length + ' terisi' + (siswa.length && n===siswa.length ? ' ✓' : '');
  if(st){
    const v = siswa.map(x=> nilaiAkhir_(t, x)).filter(x=> x!==null);
    const cnt = {TH:0, IZ:0, BM:0}; siswa.forEach(x=>{ if(hnIsStatus_(rec[x])) cnt[rec[x]]++; });
    const fmt = x => String(Math.round(x*10)/10).replace('.', ',');
    let h = v.length
      ? `Rata-rata <b>${fmt(v.reduce((a,b)=>a+b,0)/v.length)}</b> • Tertinggi <b>${fmt(Math.max(...v))}</b> • Terendah <b>${fmt(Math.min(...v))}</b> • Tuntas <b>${v.filter(x=>x>=kkm).length}/${v.length}</b> (KKM ${kkm})`
      : 'Belum ada nilai.';
    const sts = Object.keys(cnt).filter(k=>cnt[k]).map(k=> HN_STATUS[k]+' '+cnt[k]);
    if(sts.length) h += '<br>' + sts.join(' • ');
    st.innerHTML = h;
  }
}
function hnqRowHTML_(t, kelas, nama, no, mode){
  mode = mode || 'solo';
  const esc = escapeHtml, rec = DB.nilaiHarian[t.id] || {};
  const kel = noKelompokSiswa_(t, kelas, nama);
  const ang = mode==='g' ? namaSekelompok_(t, kelas, nama) : null;
  const rep = ang ? (ang.find(n=> !hnLindung_(t, n)) || ang[0]) : nama;
  const raw = ang ? hnqGrupRaw_(t, ang) : rec[nama];
  const st = hnIsStatus_(raw) ? raw : '';
  const kosong = hnqKosong_(raw), sc = mode==='a' ? nilaiAkhir_(t, nama) : convertNilai(t, raw), bawah = sc!==null && sc < hnKkm_();
  const indiv = !!(t.ind && t.ind[nama]);
  const memBtn = n => { const s2 = rec[n], ss = hnIsStatus_(s2) ? s2 : '';
    return `<button type="button" class="hnq-mem${ss?' st':''}" data-mem="${esc(n)}">${esc(n)}${ss?`<em>${ss}</em>`:''}</button>`; };
  const nm = mode==='g'
    ? `<div class="hnq-nm"><span class="hnq-no">K${kel}</span><div class="hnq-grp"><b>Kelompok ${kel}</b><div class="hnq-mems">${ang.map(memBtn).join('')}</div></div></div>`
    : `<div class="hnq-nm"><span class="hnq-no">${mode==='a'?'↳':no}</span>${memBtn(nama)}${mode==='a'&&indiv?'<span class="kj-tag">individu</span>':''}</div>`;
  let ctl;
  if(st) ctl = `<span class="hnq-badge">${HN_STATUS[st]}</span>`;
  else if(hnqIsNum_(t)){
    const mx = hnqNilaiMaks_(t);
    ctl = `<input type="number" inputmode="decimal" enterkeyhint="next" step="any" min="0" max="${mx}" placeholder="0-${mx}" value="${kosong?'':esc(String(raw))}" aria-label="Nilai ${esc(nama)}">`;
  } else {
    ctl = hnqOpsi_(t).map(o=>`<button type="button" class="hnq-chip${String(raw)===o.v?' on':''}" data-v="${esc(o.v)}">${esc(o.l)}</button>`).join('');
  }
  if(mode==='a' && indiv) ctl += `<button type="button" class="hnq-reset" title="Kembalikan ke nilai kelompok" aria-label="Kembalikan ke nilai kelompok">↺</button>`;
  return `<div class="hnq-row${kosong?' kosong':''}${bawah?' bawah':''}${st?' st':''}${mode==='a'?' sub':''}" data-k="${mode}" data-nama="${esc(rep)}"${mode==='g'?` data-g="${kel}"`:''}>${nm}<div class="hnq-in">${ctl}</div><div class="hnq-sc"${mode==='a'&&indiv?' title="(nilai kelompok + nilai individu) ÷ 2"':''}>${sc===null?'':sc}</div></div>`;
}
function hnqRows_(){
  const t = hnqTugas_(), list = document.getElementById('hnqList'); if(!t || !list) return;
  const {kelas} = currentHnSel();
  const rec = DB.nilaiHarian[t.id] || {};
  const cari = (HNQ.cari||'').trim().toLowerCase();
  const seen = {}; let rows = [];
  getSiswaList(kelas).forEach((s,i)=>{
    const kel = noKelompokSiswa_(t, kelas, s.nama);
    if(kel){ if(seen[kel]) return; seen[kel] = 1; const ang = namaSekelompok_(t, kelas, s.nama); rows.push({nama:s.nama, no:i+1, kel, ang, raw:hnqGrupRaw_(t, ang)}); }
    else rows.push({nama:s.nama, no:i+1, kel:0, raw:rec[s.nama]});
  });
  rows.sort((a,b)=> (a.kel||999)-(b.kel||999) || a.no-b.no);
  if(cari) rows = rows.filter(r=> (r.ang||[r.nama]).some(n=> n.toLowerCase().includes(cari)));
  if(HNQ.hanyaKosong) rows = rows.filter(r=> hnqKosong_(r.raw));
  const adaKel = rows.some(r=>r.kel);
  const tugasAll = hnqTugasList_(), idx = tugasAll.findIndex(x=>x.id===t.id);
  let html = '', soloHead = false;
  rows.forEach(r=>{
    if(!r.kel && adaKel && !soloHead){ soloHead = true; html += '<div class="hnq-sec">Tanpa kelompok (dinilai sendiri)</div>'; }
    html += hnqRowHTML_(t, kelas, r.nama, r.no, r.kel ? 'g' : 'solo');
    if(r.kel && t.nilaiIndividu) html += r.ang.map(n=> hnqRowHTML_(t, kelas, n, 0, 'a')).join('');
  });
  if(!rows.length) html = `<div class="empty-note">${HNQ.hanyaKosong && !cari ? '🎉 Semua siswa sudah terisi untuk tugas ini.' : 'Tidak ada siswa yang cocok.'}</div>`;
  if(idx < tugasAll.length-1) html += '<button type="button" class="btn hnq-next hnq-go" data-dir="1">Lanjut ke tugas berikutnya ›</button>';
  list.innerHTML = html;
  hnqProg_();
}
// Nilai kelompok/solo: menyebar ke anggota, kecuali yang terlindung (status / nilai individu)
function hnqSet_(t, kelas, nama, v){
  if(!DB.nilaiHarian[t.id]) DB.nilaiHarian[t.id] = {};
  const val = (v==='' || v===null) ? null : v, names = namaSekelompok_(t, kelas, nama);
  names.forEach(n=>{
    if(t.ind && t.ind[n]){ (t.indG = t.indG || {})[n] = val; return; } // punya nilai individu: simpan sbg nilai kelompoknya
    if(n!==nama && hnLindung_(t, n)) return;
    DB.nilaiHarian[t.id][n] = val;
  });
  saveDB(); return names;
}
function hnqSetInd_(t, nama, v){
  if(!DB.nilaiHarian[t.id]) DB.nilaiHarian[t.id] = {};
  const val = (v==='' || v===null) ? null : v;
  if(!t.ind) t.ind = {};
  if(val!==null && !t.ind[nama]){ if(!t.indG) t.indG = {}; t.indG[nama] = kelRawUntuk_(t, nama); } // simpan nilai kelompok sebelum tertimpa
  DB.nilaiHarian[t.id][nama] = val;
  if(val===null){ delete t.ind[nama]; if(t.indG) delete t.indG[nama]; } else t.ind[nama] = 1;
  saveDB();
}
function hnqNilaiKelompokLain_(t, kelas, nama){
  const rec = DB.nilaiHarian[t.id] || {}, src = namaSekelompok_(t, kelas, nama).find(n=> n!==nama && !hnLindung_(t, n));
  return (src!==undefined && rec[src]!==undefined) ? rec[src] : null;
}
function hnqResetInd_(t, kelas, nama){
  const g = t.indG ? t.indG[nama] : undefined;
  if(t.ind) delete t.ind[nama];
  if(t.indG) delete t.indG[nama];
  const lain = hnqNilaiKelompokLain_(t, kelas, nama);
  DB.nilaiHarian[t.id][nama] = lain!==null ? lain : (g===undefined ? null : g);
  saveDB();
}
function hnqSetStatus_(t, kelas, nama, st){
  if(!DB.nilaiHarian[t.id]) DB.nilaiHarian[t.id] = {};
  if(t.ind) delete t.ind[nama];
  if(t.indG) delete t.indG[nama];
  DB.nilaiHarian[t.id][nama] = st ? st : hnqNilaiKelompokLain_(t, kelas, nama);
  saveDB();
}
function hnqRefresh_(t, kelas, names, struktur){
  const list = document.getElementById('hnqList'); if(!list) return;
  const kelNo = noKelompokSiswa_(t, kelas, names[0]), rec = DB.nilaiHarian[t.id] || {};
  [].slice.call(list.querySelectorAll('.hnq-row')).forEach(row=>{
    const k = row.dataset.k, n = row.dataset.nama;
    const kena = k==='g' ? (kelNo && +row.dataset.g===kelNo) : names.includes(n);
    if(!kena) return;
    const inp = row.querySelector('input');
    if(!struktur && inp && hnqIsNum_(t)){
      const raw = k==='g' ? hnqGrupRaw_(t, namaSekelompok_(t, kelas, n)) : rec[n], sc = k==='a' ? nilaiAkhir_(t, n) : convertNilai(t, raw);
      if(document.activeElement!==inp) inp.value = hnqKosong_(raw) ? '' : raw;
      row.querySelector('.hnq-sc').textContent = sc===null ? '' : sc;
      row.classList.toggle('kosong', hnqKosong_(raw));
      row.classList.toggle('bawah', sc!==null && sc < hnKkm_());
    } else {
      row.outerHTML = hnqRowHTML_(t, kelas, n, row.querySelector('.hnq-no').textContent, k);
    }
  });
  hnqProg_();
}
(function(){
  const box = document.getElementById('hnQuick'); if(!box) return;
  const cariDeb = debounce_(()=>hnqRows_(), CARI_DEBOUNCE_MS);
  const ORDE = ['', 'TH', 'IZ', 'BM'];
  box.addEventListener('click', e=>{
    const t = hnqTugas_(); if(!t) return;
    const kelas = currentHnSel().kelas, rec = DB.nilaiHarian[t.id] || {};
    const mem = e.target.closest('.hnq-mem');
    if(mem){
      const n = mem.dataset.mem, cur = hnIsStatus_(rec[n]) ? rec[n] : '';
      hnqSetStatus_(t, kelas, n, ORDE[(ORDE.indexOf(cur)+1) % ORDE.length]);
      hnqRefresh_(t, kelas, [n], true); return;
    }
    const rst = e.target.closest('.hnq-reset');
    if(rst){ const n = rst.closest('.hnq-row').dataset.nama; hnqResetInd_(t, kelas, n); hnqRefresh_(t, kelas, namaSekelompok_(t, kelas, n), true); return; }
    const chip = e.target.closest('.hnq-chip');
    if(chip){
      const row = chip.closest('.hnq-row'), nama = row.dataset.nama, k = row.dataset.k;
      const cur = k==='g' ? hnqGrupRaw_(t, namaSekelompok_(t, kelas, nama)) : rec[nama];
      const v = String(cur)===chip.dataset.v ? null : chip.dataset.v;
      if(k==='a'){ hnqSetInd_(t, nama, v); hnqRefresh_(t, kelas, [nama], true); }
      else hnqRefresh_(t, kelas, hnqSet_(t, kelas, nama, v), true);
      return;
    }
    const go = e.target.closest('.hnq-go');
    if(go){
      const list = hnqTugasList_(), i = list.findIndex(x=>x.id===t.id) + (+go.dataset.dir);
      if(i>=0 && i<list.length){ HNQ.tid = list[i].id; hnqRender_(); box.scrollIntoView({block:'start'}); }
      return;
    }
    if(e.target.closest('#hnqFill')){
      const v = (document.getElementById('hnqFillVal')||{}).value;
      if(v===undefined || v==='') return showToast('Pilih atau isi nilainya dulu.');
      let n = 0;
      getSiswaList(kelas).forEach(s=>{
        if(hnqKosong_((DB.nilaiHarian[t.id]||{})[s.nama])){ hnqSet_(t, kelas, s.nama, v); n++; }
      });
      hnqRows_();
      showToast(n ? n+' siswa diisi (nilai & status yang sudah ada tidak diubah).' : 'Tidak ada sel kosong.');
    }
  });
  box.addEventListener('change', e=>{
    const el = e.target;
    if(el.id==='hnqTugas'){ HNQ.tid = el.value; hnqRender_(); return; }
    if(el.id==='hnqKosongSaja'){ HNQ.hanyaKosong = el.checked; hnqRows_(); return; }
    if(el.id==='hnqIndiv'){ const t = hnqTugas_(); if(t){ t.nilaiIndividu = el.checked; saveDB(); hnqRows_(); } return; }
    const row = el.closest ? el.closest('.hnq-row') : null;
    if(row && el.type==='number'){
      const t = hnqTugas_(); if(!t) return;
      const kelas = currentHnSel().kelas, nama = row.dataset.nama, val = el.value.trim();
      if(row.dataset.k==='a'){
        if(val==='') hnqResetInd_(t, kelas, nama); else hnqSetInd_(t, nama, val);
        hnqRefresh_(t, kelas, [nama], true);
      } else hnqRefresh_(t, kelas, hnqSet_(t, kelas, nama, val), false);
    }
  });
  box.addEventListener('input', e=>{
    const el = e.target;
    if(el.id==='hnqCari'){ HNQ.cari = el.value; cariDeb(); return; }
    const row = el.closest ? el.closest('.hnq-row') : null;
    if(row && el.type==='number'){
      const t = hnqTugas_(); if(!t) return;
      const sc = row.dataset.k==='a' ? nilaiAkhirDari_(t, row.dataset.nama, el.value.trim()) : convertNilai(t, el.value.trim());
      row.querySelector('.hnq-sc').textContent = sc===null ? '' : sc;
    }
  });
  box.addEventListener('keydown', e=>{
    if(e.key!=='Enter' || e.target.type!=='number') return;
    e.preventDefault();
    const sub = e.target.closest('.hnq-row').classList.contains('sub');
    const inputs = [].slice.call(box.querySelectorAll(sub ? '#hnqList .hnq-row.sub input[type=number]' : '#hnqList .hnq-row:not(.sub) input[type=number]'));
    const nxt = inputs[inputs.indexOf(e.target)+1];
    if(nxt){ nxt.focus(); try{ nxt.select(); }catch(_){} }
    else { e.target.blur(); showToast('Sudah sampai siswa terakhir.'); }
  });
})();
// Beranda: tugas yang nilainya belum lengkap -> buka langsung di Mode Cepat
function dashLanjutRender_(){
  const box = document.getElementById('dashLanjut'); if(!box) return;
  const mulai = [], baru = [];
  DB.kelasList.forEach(k=>{
    DB.tugas.forEach(t=>{
      if(t.kelompok!==k.kelompok || !k.siswa.length) return;
      const rec = DB.nilaiHarian[t.id] || {};
      const isi = k.siswa.filter(sw=> !hnqKosong_(rec[sw.nama])).length, kosong = k.siswa.length - isi;
      if(!kosong) return;
      (isi>0 ? mulai : baru).push({t, k, kosong});
    });
  });
  mulai.sort((a,b)=> a.kosong-b.kosong);
  const items = (mulai.length ? mulai : baru.slice(-3).reverse()).slice(0,4);
  if(!items.length){ box.style.display = 'none'; return; }
  box.style.display = '';
  box.innerHTML = `<h2>Lanjutkan Input Nilai</h2><div class="sub">${mulai.length ? 'Tugas yang nilainya belum lengkap.' : 'Tugas yang belum diisi.'}</div>` +
    items.map(x=>`<button type="button" class="dash-lanjut-row" data-t="${escapeHtml(x.t.id)}" data-k="${escapeHtml(x.k.id)}"><span><b>${escapeHtml(x.t.nama)}</b><small>${escapeHtml(x.t.mapel)} • ${escapeHtml(x.k.nama)}</small></span><span class="dash-lanjut-n">${x.kosong} kosong ›</span></button>`).join('');
}
document.getElementById('dashLanjut').addEventListener('click', e=>{
  const b = e.target.closest('.dash-lanjut-row'); if(!b) return;
  const t = DB.tugas.find(x=> x.id===b.dataset.t); if(!t) return;
  hnqLS_('rn_hn_mode', 'cepat');
  gotoPage('harian');
  const mp = document.getElementById('hnMapel'), kl = document.getElementById('hnKelas');
  mp.value = t.mapel; mp.dispatchEvent(new Event('change'));
  kl.value = b.dataset.k; kl.dispatchEvent(new Event('change'));
  HNQ.tid = t.id; HNQ.hanyaKosong = true; hnqApplyMode_();
});
document.getElementById('hnModeSwitch').addEventListener('click', e=>{
  const b = e.target.closest('button[data-mode]'); if(!b) return;
  hnqLS_('rn_hn_mode', b.dataset.mode); hnqApplyMode_();
});
['hnMapel','hnKelas'].forEach(id=> document.getElementById(id).addEventListener('change', ()=>{ if(hnqMode_()==='cepat') hnqRender_(); }));

