/* =========================================================================
   RIWAYAT NILAI RDM: menyimpan semua nilai hasil Isi Template RDM.
   Setiap kali file hasil disiapkan/diunduh (tab Sumatif, SAS, Nilai Akhir), nilainya
   disimpan per kelas bersama nilai ASLI dari file ekspor, supaya rapor akhir asli dan
   perubahannya (TP baru, SAS naik, nilai akhir naik) bisa dilihat lagi kapan saja.
   Dilihat di tab "Riwayat" halaman Isi Template RDM.

   Data: DB.riwayatRdm = { id: entri }, ikut sinkron Firebase (mergeDeep_ per id).
   Entri tidak pernah diubah setelah dibuat. Hapus = tombstone 'rdm:id' (lihat gabung-data.js).
   entri = {id, waktu, jenis:'sum'|'sas'|'na', mapel, kelas, ket,
            kolom:['TP 1', ..., 'SAS', 'Nilai Akhir'],
            siswa:[{nama, asli:'60|70||50', baru:'60|70|100|50'}]}
   Nilai per kolom disimpan sebagai teks dipisah '|' (kosong = tidak ada nilai), karena
   Firebase membuang null di dalam larik dan mengacak larik berlubang.
   Bergantung pada template-rdm.js (rdmEl_, panel rdmPanelRiw) yang dimuat lebih dulu.
   ========================================================================= */

const RR_JENIS_ = {sum: 'Sumatif', sas: 'SAS', na: 'Nilai Akhir'};
const _rrBuka_ = new Set();   // id entri yang sedang dibuka (hanya tampilan)

function rrDB_(){
  if(!DB.riwayatRdm || typeof DB.riwayatRdm!=='object' || Array.isArray(DB.riwayatRdm)) DB.riwayatRdm = {};
  return DB.riwayatRdm;
}
function rrAda_(v){ return v!==null && v!==undefined && v!=='' && isFinite(v); }
function rrBulat_(v, des){ if(!rrAda_(v)) return null; const f = Math.pow(10, des||0); return Math.round(v*f)/f; }
// Rata-rata hanya bila semua nilai ada (sama seperti aturan "nilai lengkap" di Nilai Akhir)
function rrRata_(a){ return (a.length && a.every(rrAda_)) ? a.reduce((p,q)=> p+Number(q), 0)/a.length : null; }

// Simpan satu entri. baris: [{nama, asli:[angka|null], baru:[angka|null]}], panjangnya = kolom.
function rrSimpan_(jenis, mapel, kelas, kolom, baris, ket){
  const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const enc = a=> kolom.map((_, i)=> rrAda_(a[i]) ? String(rrBulat_(Number(a[i]), 2)) : '').join('|');
  rrDB_()[id] = {
    id, waktu: Date.now(), jenis, mapel: String(mapel||''), kelas: String(kelas||''), ket: String(ket||''),
    kolom: kolom.slice(),
    siswa: baris.filter(b=> b && b.nama).map(b=> ({nama: String(b.nama), asli: enc(b.asli||[]), baru: enc(b.baru||[])}))
  };
  return id;
}
// Dipanggil sekali setelah semua entri satu kali unduh disimpan
function rrSelesai_(jumlah){
  if(!jumlah) return;
  saveDB();
  showToast(`Nilai tersimpan di Riwayat (${jumlah} kelas).`);
  rrRender_();
}

/* ---------- Tampilan ---------- */
function rrDaftar_(){
  const semua = rdmEl_('rrSemua') && rdmEl_('rrSemua').checked;
  const mapel = tplNorm_(rdmEl_('rdmMapel').value || '');
  return Object.values(rrDB_())
    .filter(r=> r && r.id && !sudahDihapus_(DB, 'rdm', r.id) && (semua || tplNorm_(r.mapel)===mapel))
    .sort((a,b)=> (b.waktu||0) - (a.waktu||0));
}
function rrPecah_(t){ return String(t==null ? '' : t).split('|'); }
function rrBerubah_(s){ return String(s.asli||'') !== String(s.baru||''); }
function rrWaktu_(ms){
  try{ return new Date(ms).toLocaleString('id-ID', {day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'}); }
  catch(e){ return new Date(ms).toISOString().slice(0,16).replace('T',' '); }
}
function rrTabel_(r, hanya){
  const kol = Array.isArray(r.kolom) ? r.kolom : [];
  let rows = (Array.isArray(r.siswa) ? r.siswa : []).map(s=> ({nama: s.nama, a: rrPecah_(s.asli), b: rrPecah_(s.baru), ubah: rrBerubah_(s)}));
  if(hanya) rows = rows.filter(x=> x.ubah);
  if(!rows.length) return '<div class="empty-note">Tidak ada siswa yang nilainya berubah.</div>';
  const sel = (a, b)=>{
    a = a || ''; b = b || '';
    if(a===b) return `<td>${b==='' ? '–' : escapeHtml(b)}</td>`;
    if(a==='') return `<td class="rr-baru" title="Nilai baru"><strong>${escapeHtml(b)}</strong></td>`;
    if(b==='') return `<td class="rr-ubah"><span class="rr-lama">${escapeHtml(a)}</span> → –</td>`;
    const naik = Number(b) > Number(a);
    return `<td class="rr-ubah" title="Asli ${escapeHtml(a)}, menjadi ${escapeHtml(b)}"><span class="rr-lama">${escapeHtml(a)}</span> ${naik ? '↑' : '→'} <strong>${escapeHtml(b)}</strong></td>`;
  };
  return `<div class="table-wrap"><table><thead><tr><th>No</th><th>Nama</th>${kol.map(k=>`<th>${escapeHtml(k)}</th>`).join('')}</tr></thead><tbody>${
    rows.map((x,i)=> `<tr><td>${i+1}</td><td class="nama">${escapeHtml(x.nama)}</td>${kol.map((_,j)=> sel(x.a[j], x.b[j])).join('')}</tr>`).join('')
  }</tbody></table></div>`;
}
function rrRender_(){
  const wadah = rdmEl_('rrDaftar');
  if(!wadah) return;
  const daftar = rrDaftar_(), hanya = rdmEl_('rrBerubah').checked;
  const mapel = rdmEl_('rdmMapel').value || '';
  rdmEl_('rrInfo').textContent = rdmEl_('rrSemua').checked
    ? `${daftar.length} catatan dari semua mapel.`
    : `${daftar.length} catatan untuk ${mapel || 'mapel ini'}.`;
  if(!daftar.length){
    wadah.innerHTML = '<div class="empty-note">Belum ada riwayat. Nilai tersimpan otomatis setiap kali file hasil disiapkan di tab Sumatif, SAS, atau Nilai Akhir.</div>';
    return;
  }
  wadah.innerHTML = daftar.map(r=>{
    const siswa = Array.isArray(r.siswa) ? r.siswa : [];
    const ubah = siswa.filter(rrBerubah_).length;
    return `<details class="settings-block rr-item" data-id="${escapeHtml(r.id)}"${_rrBuka_.has(r.id) ? ' open' : ''}>
      <summary><span class="rr-jdl"><strong>${escapeHtml(RR_JENIS_[r.jenis] || r.jenis)} · ${escapeHtml(r.kelas)}${rdmEl_('rrSemua').checked ? ' · ' + escapeHtml(r.mapel) : ''}</strong><span class="rr-wkt">${escapeHtml(rrWaktu_(r.waktu))}</span></span><span class="pill ${ubah ? 'hijau' : 'abu'} rr-n">${ubah} dari ${siswa.length} berubah</span></summary>
      ${r.ket ? `<div class="rdm-catatan">${escapeHtml(r.ket)}</div>` : ''}
      <div class="rr-legend"><span><span class="rr-lama">lama</span> → <strong>baru</strong> = berubah</span><span class="rr-baru-c"><strong>tebal</strong> = nilai baru (sebelumnya tidak ada)</span></div>
      ${_rrBuka_.has(r.id) ? rrTabel_(r, hanya) : ''}
      <div class="rdm-tombol"><button type="button" class="btn danger rr-hapus">Hapus catatan ini</button></div>
    </details>`;
  }).join('');
}
function rrHapus_(id){
  const db = rrDB_(), lama = db[id];
  if(!lama) return;
  delete db[id];
  tandaiHapus_(DB, 'rdm', id);
  _rrBuka_.delete(id);
  saveDB(); rrRender_();
  tawarkanUndo_('Catatan riwayat dihapus.', ()=>{
    rrDB_()[id] = lama;
    tandaiHidup_(DB, 'rdm', id);
    saveDB(); rrRender_();
  });
}
function rrPasang_(){
  const p = rdmEl_('rdmPanelRiw');
  if(!p || rdmEl_('rrDaftar')) return;
  p.innerHTML = `<h3>Riwayat nilai RDM</h3>
    <div class="sub">Setiap kali file hasil disiapkan di tab Sumatif, SAS, atau Nilai Akhir, nilainya disimpan di sini bersama nilai asli dari file ekspor. Buka satu catatan untuk melihat nilai asli dan perubahannya. Tersimpan di perangkat dan ikut sinkron.</div>
    <div class="rk-cek"><label><input type="checkbox" id="rrBerubah"> Hanya tampilkan siswa yang nilainya berubah</label></div>
    <div class="rk-cek"><label><input type="checkbox" id="rrSemua"> Tampilkan semua mapel</label></div>
    <small class="rdm-petunjuk" id="rrInfo"></small>
    <div id="rrDaftar" style="margin-top:10px;"></div>`;
  ['rrBerubah','rrSemua'].forEach(id=>{
    const el = rdmEl_(id), simpan = lsGet_(id);
    if(simpan!==null && simpan!==undefined) el.checked = simpan==='1';
    el.addEventListener('change', ()=>{ lsSet_(id, el.checked ? '1' : '0'); rrRender_(); });
  });
  const d = rdmEl_('rrDaftar');
  // Tabel baru digambar saat catatan dibuka, supaya daftar panjang tetap ringan
  d.addEventListener('toggle', e=>{
    const it = e.target.closest && e.target.closest('details.rr-item'); if(!it) return;
    const id = it.dataset.id;
    if(it.open){ _rrBuka_.add(id); if(!it.querySelector('table, .empty-note')){ const r = rrDB_()[id]; if(r) it.querySelector('.rdm-tombol').insertAdjacentHTML('beforebegin', rrTabel_(r, rdmEl_('rrBerubah').checked)); } }
    else _rrBuka_.delete(id);
  }, true);
  d.addEventListener('click', e=>{
    const b = e.target.closest('.rr-hapus'); if(!b) return;
    rrHapus_(b.closest('details.rr-item').dataset.id);
  });
  const gaya = document.createElement('style');
  gaya.textContent = `
#page-rdm .rr-item{margin-bottom:8px;}
#page-rdm .rr-item summary .rr-jdl{display:flex;flex-direction:column;min-width:0;flex:1;}
#page-rdm .rr-item summary .rr-wkt{font-size:12.5px;font-weight:400;color:var(--abu);}
#page-rdm .rr-item summary .rr-n{margin-left:auto;margin-right:8px;flex:0 0 auto;}
#page-rdm .rr-lama{text-decoration:line-through;color:var(--abu);}
#page-rdm td.rr-ubah,#page-rdm td.rr-baru{background:var(--pill-hijau-bg);white-space:nowrap;}
#page-rdm td.rr-ubah strong,#page-rdm td.rr-baru strong{color:var(--pill-hijau-fg);}
#page-rdm .rr-legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--abu);margin:6px 0 2px;}
`;
  document.head.appendChild(gaya);
}
// Dipanggil template-rdm.js saat tab Riwayat dibuka atau halaman digambar ulang
function rrSegarkan_(){ rrPasang_(); rrRender_(); }
