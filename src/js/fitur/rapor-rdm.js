/* =========================================================================
   NILAI RAPOR RDM: nilai akhir TERBARU per kelas + mapel, terpisah dari Riwayat.
   Tab "Rapor" di halaman Isi Template RDM (template-rdm.js).

   - Hanya SATU entri per kelas+mapel (yang terbaru). Disimpan ulang = menimpa, tidak menumpuk.
   - Terisi otomatis setiap kali file hasil di tab Nilai Akhir diunduh (lewat rrSimpan_ jenis 'na').
   - Tidak bergantung pada file RDM yang dipilih: tetap ada setelah reload, tidak perlu pilih file lagi.
   - Perlindungan berlapis supaya tidak hilang:
       1) DB.raporRdm (ikut simpan lokal + sinkron Firebase),
       2) salinan cermin di localStorage terpisah (RPR_LS_); dipulihkan bila DB tertimpa
          (mis. tarik dari Firebase yang belum memuat data ini),
       3) saat sinkron, entri yang waktunya lebih baru yang menang (bukan gabungan campur),
       4) meminta browser menandai penyimpanan sebagai persisten.
   Data: DB.raporRdm = { kunci: {key, waktu, kelas, mapel, ket, kolom:[...], siswa:[{nama, nilai:'a|b||c'}]} }
   Hapus = tombstone 'rpr:kunci' (gabung-data.js). Nilai disimpan teks dipisah '|' seperti riwayat-rdm.js.
   Bergantung pada template-rdm.js, riwayat-rdm.js (dimuat lebih dulu) dan nilai-akhir-rdm.js.
   ========================================================================= */

const RPR_LS_ = 'rekapnilai_rapor_rdm_v1';

function rprDB_(){
  if(!DB.raporRdm || typeof DB.raporRdm!=='object' || Array.isArray(DB.raporRdm)) DB.raporRdm = {};
  return DB.raporRdm;
}
// Kunci aman untuk Firebase (tanpa . $ # [ ] / dan spasi)
function rprKunci_(kelas, mapel){
  return (String(kelas||'') + '__' + rdmMapelKunci_(mapel||'')).replace(/[.$#\[\]\/\s%]/g, '_');
}
function rprCermin_(){
  try{ localStorage.setItem(RPR_LS_, JSON.stringify(rprDB_())); }
  catch(e){ logWarn_('Gagal menyimpan salinan nilai rapor RDM:', e); }
}
// Pulihkan entri dari salinan cermin bila hilang/lebih lama di DB (mis. DB baru saja ditimpa data server)
function rprPulihkan_(){
  if(typeof DB_GAGAL_BACA_SEMENTARA!=='undefined' && DB_GAGAL_BACA_SEMENTARA) return;
  let cad = null;
  try{ cad = JSON.parse(localStorage.getItem(RPR_LS_) || 'null'); }catch(e){ cad = null; }
  const db = rprDB_();
  let ubah = false;
  if(cad && typeof cad==='object' && !Array.isArray(cad)){
    Object.keys(cad).forEach(k=>{
      const c = cad[k];
      if(!c || !c.key || sudahDihapus_(DB, 'rpr', k)) return;
      if(!db[k] || (c.waktu||0) > (db[k].waktu||0)){ db[k] = c; ubah = true; }
    });
  }
  if(ubah) saveDB();
  rprCermin_();
}

// Simpan (timpa) nilai rapor terbaru satu kelas+mapel. baris: [{nama, baru:[angka|null]}]
function rprSimpan_(mapel, kelas, kolom, baris, ket){
  rprPulihkan_();
  const key = rprKunci_(kelas, mapel);
  const enc = a=> kolom.map((_, i)=> rrAda_(a[i]) ? String(rrBulat_(Number(a[i]), 2)) : '').join('|');
  rprDB_()[key] = {
    key, waktu: Date.now(), kelas: String(kelas||''), mapel: String(mapel||''), ket: String(ket||''),
    kolom: kolom.slice(),
    siswa: baris.filter(b=> b && b.nama).map(b=> ({nama: String(b.nama), nilai: enc(b.baru||[])}))
  };
  tandaiHidup_(DB, 'rpr', key);
  saveDB();
  rprCermin_();
  rprRender_();
}

/* ---------- Tampilan ---------- */
function rprDaftar_(){
  const semua = rdmEl_('rprSemua') && rdmEl_('rprSemua').checked;
  const mapel = rdmMapelKunci_(rdmEl_('rdmMapel').value || '');
  return Object.values(rprDB_())
    .filter(r=> r && r.key && !sudahDihapus_(DB, 'rpr', r.key) && (semua || rdmMapelKunci_(r.mapel)===mapel))
    .sort((a,b)=> String(a.kelas).localeCompare(String(b.kelas), undefined, {numeric:true}) || String(a.mapel).localeCompare(String(b.mapel)));
}
function rprTabel_(r){
  const kol = Array.isArray(r.kolom) ? r.kolom : [];
  const rows = Array.isArray(r.siswa) ? r.siswa : [];
  return `<div class="table-wrap"><table><thead><tr><th>No</th><th>Nama</th>${kol.map(k=>`<th>${escapeHtml(k)}</th>`).join('')}</tr></thead><tbody>${
    rows.map((s,i)=>{
      const v = rrPecah_(s.nilai);
      return `<tr><td>${i+1}</td><td class="nama">${escapeHtml(s.nama)}</td>${kol.map((_,j)=> `<td>${(v[j]===undefined || v[j]==='') ? '–' : escapeHtml(v[j])}</td>`).join('')}</tr>`;
    }).join('')
  }</tbody></table></div>`;
}
function rprRender_(){
  const wadah = rdmEl_('rprDaftar');
  if(!wadah) return;
  const daftar = rprDaftar_(), semua = rdmEl_('rprSemua').checked, mapel = rdmEl_('rdmMapel').value || '';
  rdmEl_('rprInfo').textContent = semua ? `${daftar.length} nilai rapor dari semua mapel.` : `${daftar.length} nilai rapor untuk ${mapel || 'mapel ini'}.`;
  if(!daftar.length){
    wadah.innerHTML = '<div class="empty-note">Belum ada nilai rapor tersimpan. Terisi otomatis setiap kali file hasil di tab Nilai Akhir diunduh.</div>';
    return;
  }
  wadah.innerHTML = daftar.map(r=>{
    const n = Array.isArray(r.siswa) ? r.siswa.length : 0;
    return `<details class="settings-block rr-item" data-key="${escapeHtml(r.key)}" open>
      <summary><span class="rr-jdl"><strong>${escapeHtml(r.kelas)}${semua ? ' · ' + escapeHtml(r.mapel) : ''}</strong><span class="rr-wkt">Diperbarui ${escapeHtml(rrWaktu_(r.waktu))}</span></span><span class="pill hijau rr-n">${n} siswa</span></summary>
      ${r.ket ? `<div class="rdm-catatan">${escapeHtml(r.ket)}</div>` : ''}
      ${rprTabel_(r)}
      <div class="rdm-tombol"><button type="button" class="btn danger rpr-hapus">Hapus nilai ini</button></div>
    </details>`;
  }).join('');
}
function rprHapus_(key){
  const db = rprDB_(), lama = db[key];
  if(!lama) return;
  delete db[key];
  tandaiHapus_(DB, 'rpr', key);
  saveDB(); rprCermin_(); rprRender_();
  tawarkanUndo_('Nilai rapor dihapus.', ()=>{
    rprDB_()[key] = lama;
    tandaiHidup_(DB, 'rpr', key);
    saveDB(); rprCermin_(); rprRender_();
  });
}

/* ---------- Pemasangan tab & panel ---------- */
function rprPasang_(){
  if(rdmEl_('rdmPanelRpr') || !rdmEl_('rdmTab') || !rdmEl_('rdmPanelRiw')) return;
  rdmEl_('rdmTab').insertAdjacentHTML('beforeend', '<button type="button" role="tab" data-tab="rpr">Rapor</button>');
  const p = document.createElement('div');
  p.className = 'card'; p.id = 'rdmPanelRpr'; p.style.display = 'none';
  p.innerHTML = `<h3>Nilai Rapor RDM</h3>
    <div class="sub">Nilai akhir terbaru per kelas dan mapel, disimpan terpisah dari Riwayat. Hanya satu versi (yang terbaru) yang disimpan: disimpan ulang berarti menimpa. Tetap ada setelah dimuat ulang dan ikut sinkron. Terisi otomatis setiap kali file hasil di tab Nilai Akhir diunduh.</div>
    <div class="rk-cek"><label><input type="checkbox" id="rprSemua"> Tampilkan semua mapel</label></div>
    <small class="rdm-petunjuk" id="rprInfo"></small>
    <div id="rprDaftar" style="margin-top:10px;"></div>`;
  rdmEl_('rdmPanelRiw').after(p);
  const cek = rdmEl_('rprSemua'), simpan = lsGet_('rprSemua');
  if(simpan!==null && simpan!==undefined) cek.checked = simpan==='1';
  cek.addEventListener('change', ()=>{ lsSet_('rprSemua', cek.checked ? '1' : '0'); rprRender_(); });
  rdmEl_('rprDaftar').addEventListener('click', e=>{
    const b = e.target.closest('.rpr-hapus'); if(!b) return;
    rprHapus_(b.closest('details.rr-item').dataset.key);
  });
  rdmEl_('rdmMapel').addEventListener('change', rprRender_);
}

(function(){
  rprPasang_();

  // Tab "Rapor": dibungkus supaya template-rdm.js tidak perlu diubah
  const tabAsli = rdmTab_;
  rdmTab_ = function(t){
    const p = rdmEl_('rdmPanelRpr');
    if(t!=='rpr'){ if(p) p.style.display = 'none'; return tabAsli(t); }
    if(!p) return tabAsli('sum');
    rdmEl_('rdmTab').querySelectorAll('button').forEach(b=> b.classList.toggle('active', b.dataset.tab==='rpr'));
    ['rdmPanelSum','rdmPanelSas','rdmPanelNA','rdmPanelRiw'].forEach(id=>{ rdmEl_(id).style.display = 'none'; });
    p.style.display = '';
    rdmEl_('rdmMateriBox').style.display = 'none';
    rdmEl_('rdmFKelas').style.display = 'none';
    rdmEl_('rdmFBulat').style.display = 'none';
    lsSet_('rdmTab', 'rpr');
    rprRender_();
  };

  // Gambar ulang halaman: pulihkan dari salinan cermin dulu
  const renderAsli = rdmRender_;
  rdmRender_ = function(){ renderAsli(); rprPulihkan_(); rprRender_(); };

  // Setiap Nilai Akhir disimpan ke riwayat, simpan juga sebagai nilai rapor terbaru
  const simpanAsli = rrSimpan_;
  rrSimpan_ = function(jenis, mapel, kelas, kolom, baris, ket){
    const id = simpanAsli.apply(this, arguments);
    if(jenis==='na'){
      try{ rprSimpan_(mapel, kelas, kolom, baris, ket); }
      catch(e){ logWarn_('Gagal menyimpan nilai rapor RDM:', e); }
    }
    return id;
  };

  // Sinkron: untuk nilai rapor, entri dengan waktu lebih baru menang utuh (bukan campuran per sel)
  const gabungAsli = gabungkanRemoteKeDB_;
  gabungkanRemoteKeDB_ = function(remote){
    const lokal = Object.assign({}, rprDB_());
    const jauh = (remote && remote.raporRdm && typeof remote.raporRdm==='object') ? remote.raporRdm : {};
    gabungAsli(remote);
    const db = rprDB_();
    new Set([...Object.keys(lokal), ...Object.keys(jauh)]).forEach(k=>{
      const a = lokal[k], b = jauh[k];
      const menang = (a && b) ? ((b.waktu||0) > (a.waktu||0) ? b : a) : (a || b);
      if(menang) db[k] = menang;
      if(sudahDihapus_(DB, 'rpr', k)) delete db[k];
    });
    saveDB(false, false);
    rprCermin_();
  };

  // Minta browser tidak membersihkan penyimpanan aplikasi secara otomatis
  try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{}); }catch(e){}

  rprPulihkan_();
  if(lsGet_('rdmTab')==='rpr') rdmTab_('rpr');
})();
