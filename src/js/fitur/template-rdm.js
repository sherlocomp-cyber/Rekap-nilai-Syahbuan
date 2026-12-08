/* =========================================================================
   ISI TEMPLATE RDM: SAS & Sumatif dari nilai pilihan + hasil ekspor RDM.
   Template asli diisi lewat XML (pembantu tpl* di template-excel.js).
   SAS     : rata-rata (nilai ekspor + tiap nilai yang dicentang).
   Sumatif : tiap TP = rata-rata nilai yang dicentang; nomor TP melanjutkan ekspor.
   ========================================================================= */
let _rdmEks_ = null;     // hasil baca ekspor Sumatif
let _rdmTP_ = [];        // [{pilih:Set, materi:''}]

function rdmEl_(id){ return document.getElementById(id); }

async function rdmBaca_(file){
  await muatPustaka_('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const sheets = await tplDaftarSheet_(zip);
  const ss = await tplSharedStrings_(zip);
  for(const s of sheets){
    s.xml = await zip.file(s.path).async('string');
    s.peta = tplPetaSel_(s.xml, ss);
    s.siswa = [];
    Object.keys(s.peta).forEach(ref=>{
      const m = ref.match(/^E(\d+)$/);
      if(!m || +m[1] < 7) return;
      const nama = String(s.peta[ref]||'').trim();
      if(!nama) return;
      const teks = String(s.peta['F'+m[1]]===undefined ? '' : s.peta['F'+m[1]]).trim();
      const v = teks==='' ? null : Number(teks.replace(',','.'));
      s.siswa.push({baris: +m[1], nama, id: String(s.peta['B'+m[1]]||'').trim() || tplNorm_(nama), nilai: isFinite(v) ? v : null});
    });
  }
  // RDM menambahkan kata "Array" di belakang nama mapel pada file ekspor
  const e2 = String((sheets[0]&&sheets[0].peta['E2'])||'').replace(/Array\s*$/,'').trim();
  const bagi = e2.split('/');
  return {zip, sheets, ss, e2, kelas: tplNormKelas_((bagi[0]||'').trim()), mapel: tplNorm_(bagi.slice(1).join('/'))};
}
function rdmCocok_(data, apaFile){
  const k = getKelasObj(rdmEl_('rdmKelas').value), m = rdmEl_('rdmMapel').value;
  if(!k || !m) throw new Error('Pilih kelas dan mapel dulu.');
  if((data.kelas!==tplNormKelas_(k.nama) && data.kelas!==tplNormKelas_(k.id)) || data.mapel!==tplNorm_(m))
    throw new Error(`${apaFile} untuk "${data.e2}", tidak sama dengan pilihan ${k.nama} / ${m}.`);
}

/* ---------- Daftar nilai yang bisa dipilih ---------- */
function rdmSumber_(){
  const kelas = getKelasObj(rdmEl_('rdmKelas').value), mapel = rdmEl_('rdmMapel').value;
  const out = [];
  if(!kelas || !mapel) return out;
  daftarUjian_().forEach(u=>{
    const d = denganUjian_(u.id, ()=> peekUtsData(mapel, kelas.id));
    if(!d) return;
    const ambil = jenis=> nama=> denganUjian_(u.id, ()=>{
      const x = peekUtsData(mapel, kelas.id);
      return x ? hitungNilaiStsSiswa(x, nama, mapel, kelas.id)[jenis] : null;
    });
    out.push({k:`u:${u.id}:katrol`, grup:u.nama, label:'Nilai katrol', f: ambil('katrol')});
    out.push({k:`u:${u.id}:akhir`, grup:u.nama, label:'Nilai asli (sebelum katrol)', f: ambil('akhir')});
    for(let i=0;i<(d.jumlahTP||5);i++){
      out.push({k:`u:${u.id}:tp${i}`, grup:u.nama, label:'TP otomatis '+(i+1), f: nama=>{ const a = tpOtomatisSiswa_(u.id, mapel, kelas.id, nama); return a ? a[i] : null; }});
    }
  });
  const tugas = DB.tugas.filter(t=> t.mapel===mapel && t.kelompok===kelas.kelompok);
  const tps = [...new Set(tugas.map(t=> String(t.tp==null?'':t.tp)).filter(x=>x.trim()!==''))].sort((a,b)=> a.localeCompare(b, undefined, {numeric:true}));
  tps.forEach(tp=> out.push({k:'tp:'+tp, grup:'Rata-rata per TP harian', label:'TP '+tp.replace(/^TP\s*/i,''),
    f: nama=> rataArr_(tugas.filter(t=> String(t.tp)===tp).map(t=> nilaiAkhir_(t, nama)))}));
  tugas.forEach(t=> out.push({k:'t:'+t.id, grup:'Tugas satuan', label: `${t.nama||'Tugas'} (TP ${String(t.tp||'-').replace(/^TP\s*/i,'')})`, f: nama=> nilaiAkhir_(t, nama)}));
  return out;
}
function rdmCentang_(sumber, pilih, attr){
  if(!sumber.length) return '<div class="empty-note">Belum ada nilai untuk kelas dan mapel ini.</div>';
  const grup = [...new Set(sumber.map(s=>s.grup))];
  return grup.map(g=> `<div style="font-weight:800;margin:8px 0 2px;">${escapeHtml(g)}</div>` +
    sumber.filter(s=>s.grup===g).map(s=> `<label style="display:flex;gap:8px;align-items:center;padding:6px 0;"><input type="checkbox" ${attr} value="${escapeHtml(s.k)}"${pilih.has(s.k)?' checked':''}> <span>${escapeHtml(s.label)}</span></label>`).join('')).join('');
}

/* ---------- Isi file ---------- */
function rdmNomorEks_(s){ const m = String(s.nama).match(/(\d+)/) || String(s.peta['B2']||'').match(/(\d+)/); return m ? +m[1] : 0; }
function rdmTPTerakhir_(){
  if(!_rdmEks_) return 0;
  return Math.max(0, ..._rdmEks_.sheets.filter(s=> s.siswa.some(x=>x.nilai!==null)).map(rdmNomorEks_));
}
function rdmPenulis_(tpl){
  const baru = [], idx = new Map(); let ref = 0;
  return {
    teks(t){ if(!idx.has(t)){ idx.set(t, tpl.ss.length + baru.length); baru.push(t); } ref++; return idx.get(t); },
    async unduh(nama){
      if(baru.length){
        const f = tpl.zip.file('xl/sharedStrings.xml');
        if(!f) throw new Error('Template tidak punya daftar teks bersama.');
        let sx = await f.async('string');
        sx = sx.replace('</sst>', ()=> baru.map(t=> `<si><t xml:space="preserve">${tplEsc_(t)}</t></si>`).join('') + '</sst>');
        sx = sx.replace(/uniqueCount="(\d+)"/, (m,n)=> `uniqueCount="${+n+baru.length}"`);
        sx = sx.replace(/(<sst[^>]*?\scount=")(\d+)"/, (m,a,n)=> a + (+n+ref) + '"');
        tpl.zip.file('xl/sharedStrings.xml', sx, {createFolders:false});
      }
      tplUnduh_(await tpl.zip.generateAsync({type:'blob', compression:'DEFLATE', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), nama);
    }
  };
}
function rdmSet_(xml, ref, val, tipe){
  const x = tplIsiSel_(xml, ref, val, tipe);
  if(x===null) throw new Error(`Sel ${ref} tidak ada di template.`);
  return x;
}
// Isi kolom Nilai satu sheet. sumber = nilai yang dicentang, eks = Map id siswa -> nilai ekspor (atau null)
function rdmIsiNilai_(sheet, sumber, eks, kelas){
  const app = getSiswaList(kelas.id).map(s=>s.nama);
  const bulat = rdmEl_('rdmBulat').checked;
  let xml = sheet.xml, terisi = 0; const takCocok = [], kurang = [];
  sheet.siswa.forEach(s=>{
    const nama = app.find(n=> tplNorm_(n)===tplNorm_(s.nama));
    if(sumber.length && !nama){ takCocok.push(s.nama); return; }
    const nilai = sumber.map(x=> x.f(nama));
    if(eks) nilai.push(eks.has(s.id) ? eks.get(s.id) : null);
    const v = rataArr_(nilai);
    if(v===null) { kurang.push(s.nama); return; }
    if(nilai.some(x=> x===null || x===undefined || !isFinite(x))) kurang.push(s.nama);
    xml = rdmSet_(xml, 'F'+s.baris, bulat ? Math.round(v) : v); terisi++;
  });
  let ket = `${sheet.nama}: ${terisi}/${sheet.siswa.length} siswa terisi`;
  if(takCocok.length) ket += `. Nama tidak ada di aplikasi (kosong): ${takCocok.join('; ')}`;
  if(kurang.length) ket += `. Nilainya belum lengkap, periksa: ${kurang.join('; ')}`;
  return {xml, ket, terisi};
}
function rdmPilihSumber_(semua, set){
  const a = semua.filter(s=> set.has(s.k));
  if(a.length!==set.size) throw new Error('Ada pilihan nilai yang sudah tidak ada. Pilih ulang.');
  return a;
}
async function rdmProsesSAS_(){
  const fT = rdmEl_('rdmSasTpl').files[0], fE = rdmEl_('rdmSasEks').files[0];
  if(!fT) throw new Error('Pilih file template SAS.');
  const tpl = await rdmBaca_(fT); rdmCocok_(tpl, 'Template SAS');
  const sheet = tpl.sheets.find(s=> /^SAS/i.test(s.nama));
  if(!sheet) throw new Error('Ini bukan template SAS.');
  let eks = null;
  if(fE){
    const d = await rdmBaca_(fE); rdmCocok_(d, 'Ekspor SAS');
    const s = d.sheets.find(x=> /^SAS/i.test(x.nama));
    if(!s) throw new Error('File ekspor SAS tidak punya sheet SAS.');
    eks = new Map(s.siswa.map(x=>[x.id, x.nilai]));
  }
  const pilih = new Set([...document.querySelectorAll('#rdmSasList input:checked')].map(x=>x.value));
  if(!pilih.size && !eks) throw new Error('Centang nilai atau pilih file ekspor SAS.');
  const r = rdmIsiNilai_(sheet, rdmPilihSumber_(rdmSumber_(), pilih), eks, getKelasObj(rdmEl_('rdmKelas').value));
  if(!r.terisi) throw new Error('Tidak ada nilai yang bisa diisi. ' + r.ket);
  tpl.zip.file(sheet.path, r.xml, {createFolders:false});
  await rdmPenulis_(tpl).unduh(fT.name);
  return [r.ket];
}
async function rdmProsesSumatif_(){
  const fT = rdmEl_('rdmSumTpl').files[0];
  if(!fT) throw new Error('Pilih file template Sumatif.');
  const tpl = await rdmBaca_(fT); rdmCocok_(tpl, 'Template Sumatif');
  if(_rdmEks_) rdmCocok_(_rdmEks_, 'Ekspor Sumatif');
  else if(rdmEl_('rdmSumEks').files[0]) throw new Error('File ekspor Sumatif belum berhasil dibaca. Pilih ulang.');
  if(!_rdmTP_.length || _rdmTP_.some(t=>!t.pilih.size)) throw new Error('Setiap TP baru harus punya minimal satu nilai yang dicentang.');
  const kelas = getKelasObj(rdmEl_('rdmKelas').value), semua = rdmSumber_(), w = rdmPenulis_(tpl);
  const kktp = rdmEl_('rdmKKTP').value.trim(), mulai = rdmTPTerakhir_() + 1, laporan = [];
  const sheetSum = n=>{
    const s = tpl.sheets.find(x=> new RegExp('^SUM\\s*' + n + '$','i').test(x.nama));
    if(!s) throw new Error(`Template tidak punya sheet SUM ${n}.`);
    return s;
  };
  const kepala = (xml, n, materi)=>{
    xml = rdmSet_(xml, 'B2', n);
    if(materi) xml = rdmSet_(xml, 'B3', w.teks(materi), 's');
    if(kktp && isFinite(Number(kktp))) xml = rdmSet_(xml, 'B5', Number(kktp));
    return xml;
  };
  if(_rdmEks_ && rdmEl_('rdmSalinLama').checked){
    _rdmEks_.sheets.forEach(e=>{
      const n = rdmNomorEks_(e);
      if(!n || !e.siswa.some(x=>x.nilai!==null)) return;
      const s = sheetSum(n), nilai = new Map(e.siswa.map(x=>[x.id, x.nilai]));
      let xml = kepala(s.xml, n, String(e.peta['B3']||'').trim());
      s.siswa.forEach(x=>{ const v = nilai.get(x.id); if(v!==null && v!==undefined) xml = rdmSet_(xml, 'F'+x.baris, v); });
      tpl.zip.file(s.path, xml, {createFolders:false});
      laporan.push(`${s.nama}: disalin dari ekspor`);
    });
  }
  let total = 0;
  _rdmTP_.forEach((t,i)=>{
    const n = mulai + i, s = sheetSum(n);
    const r = rdmIsiNilai_(s, rdmPilihSumber_(semua, t.pilih), null, kelas);
    total += r.terisi;
    if(!r.terisi){ laporan.push(r.ket + ' (sheet dibiarkan kosong)'); return; }
    tpl.zip.file(s.path, kepala(r.xml, n, t.materi.trim()), {createFolders:false});
    laporan.push(r.ket + (t.materi.trim() ? '' : '. Materi masih kosong'));
  });
  if(!total) throw new Error('Tidak ada nilai yang bisa diisi. ' + laporan.join(' | '));
  await w.unduh(fT.name);
  return laporan;
}

/* ---------- Tampilan ---------- */
function rdmMateriBawaan_(n){
  const k = getKelasObj(rdmEl_('rdmKelas').value);
  return k ? (materiTPGet_(rdmEl_('rdmMapel').value, k.kelompok)[n-1] || '') : '';
}
function rdmGambarTP_(){
  const sumber = rdmSumber_(), mulai = rdmTPTerakhir_() + 1;
  rdmEl_('rdmInfoTP').textContent = _rdmEks_ ? `Ekspor berisi sampai TP ${mulai-1}. TP baru mulai dari TP ${mulai}.` : 'Tanpa file ekspor, TP mulai dari 1.';
  rdmEl_('rdmTPList').innerHTML = _rdmTP_.map((t,i)=> `<div class="settings-block" data-i="${i}" style="margin-bottom:8px;">
    <div style="display:flex;justify-content:space-between;align-items:center;"><strong>TP ${mulai+i} (sheet SUM ${mulai+i})</strong><button type="button" class="btn secondary rdm-hapus">Hapus</button></div>
    <details${t.pilih.size?'':' open'}><summary class="rdm-ringkas" style="padding:8px 0;">${t.pilih.size} nilai dipilih</summary>${rdmCentang_(sumber, t.pilih, 'class="rdm-c"')}</details>
    <div class="field"><label>Materi TP</label><textarea class="rdm-materi" rows="2" maxlength="300">${escapeHtml(t.materi)}</textarea></div>
  </div>`).join('');
}
function rdmTambahTP_(){
  _rdmTP_.push({pilih: new Set(), materi: rdmMateriBawaan_(rdmTPTerakhir_() + _rdmTP_.length + 1)});
  rdmGambarTP_();
}
function rdmReset_(){
  _rdmTP_ = [];
  rdmEl_('rdmSasList').innerHTML = rdmCentang_(rdmSumber_(), new Set(), '');
  rdmEl_('rdmLaporan').innerHTML = '';
  rdmTambahTP_();
}
async function rdmJalankan_(btn, proses){
  const lap = rdmEl_('rdmLaporan');
  btn.disabled = true; lap.textContent = 'Memproses…';
  try{
    _raporTPDibuat_ = false;
    const baris = await proses();
    lap.innerHTML = '<div class="ok"><strong>File terunduh.</strong></div><ul style="margin-left:18px;">' + baris.map(b=>`<li>${escapeHtml(b)}</li>`).join('') + '</ul>';
  }catch(e){
    logWarn_('Isi template RDM gagal:', e);
    lap.innerHTML = `<div class="bad">${escapeHtml(e.message||'Gagal memproses file.')}</div>`;
  }finally{
    if(_raporTPDibuat_){ _raporTPDibuat_ = false; saveDB(); }
    btn.disabled = false; lap.scrollIntoView({block:'nearest'});
  }
}
function rdmBuka_(){
  fillKelasSelect(rdmEl_('rdmKelas')); fillMapelSelect(rdmEl_('rdmMapel'));
  rdmReset_();
  rdmEl_('rdmLayar').style.display = 'block';
}
(function(){
  const file = (id, label)=> `<div class="field"><label>${label}</label><input type="file" id="${id}" accept=".xlsx"></div>`;
  const layar = document.createElement('div');
  layar.id = 'rdmLayar';
  layar.style.cssText = 'display:none;position:fixed;inset:0;z-index:900;overflow:auto;background:var(--bg,#f6f7f9);padding:calc(env(safe-area-inset-top,0px) + 12px) 12px 40px;';
  layar.innerHTML = `<div style="max-width:720px;margin:0 auto;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><h2>Isi Template RDM</h2><button type="button" class="btn secondary" id="rdmTutup">Tutup</button></div>
    <div class="card"><div class="row"><div class="field"><label>Kelas</label><select id="rdmKelas"></select></div><div class="field"><label>Mapel</label><select id="rdmMapel"></select></div></div>
      <label><input type="checkbox" id="rdmBulat" checked> Bulatkan nilai</label></div>
    <div class="card"><h3>SAS</h3>
      <small class="hint">Nilai ekspor dan setiap nilai yang dicentang dirata-ratakan dengan bobot sama.</small>
      ${file('rdmSasTpl','Template SAS')}${file('rdmSasEks','Hasil ekspor SAS')}
      <div id="rdmSasList"></div>
      <button type="button" class="btn" id="rdmSasBtn">Isi template SAS</button></div>
    <div class="card"><h3>Sumatif</h3>
      ${file('rdmSumTpl','Template Sumatif')}${file('rdmSumEks','Hasil ekspor Sumatif (penentu nomor TP)')}
      <p id="rdmInfoTP"></p>
      <div class="field"><label>KKTP</label><input type="number" id="rdmKKTP" value="70" min="0" max="100"></div>
      <label style="display:block;margin-bottom:8px;"><input type="checkbox" id="rdmSalinLama"> Salin juga TP lama dari ekspor ke template</label>
      <div id="rdmTPList"></div>
      <button type="button" class="btn secondary" id="rdmTambah">+ Tambah TP</button>
      <button type="button" class="btn" id="rdmSumBtn">Isi template Sumatif</button></div>
    <div id="rdmLaporan" style="margin-top:10px;"></div>
  </div>`;
  document.body.appendChild(layar);

  const tombol = document.createElement('button');
  tombol.type = 'button'; tombol.className = 'btn'; tombol.textContent = '📤 Isi Template RDM';
  tombol.style.cssText = 'display:block;width:100%;margin-bottom:12px;';
  tombol.addEventListener('click', rdmBuka_);
  ['dashPeriod','isiTplCard'].forEach((id,i)=>{
    const p = rdmEl_(id);
    if(!p) return;
    const t = i ? tombol.cloneNode(true) : tombol;
    if(i) t.addEventListener('click', rdmBuka_);
    p.parentNode.insertBefore(t, p);
  });

  rdmEl_('rdmTutup').addEventListener('click', ()=>{ layar.style.display = 'none'; });
  ['rdmKelas','rdmMapel'].forEach(id=> rdmEl_(id).addEventListener('change', rdmReset_));
  rdmEl_('rdmTambah').addEventListener('click', rdmTambahTP_);
  rdmEl_('rdmSumEks').addEventListener('change', async e=>{
    _rdmEks_ = null;
    try{
      if(e.target.files[0]){
        const d = await rdmBaca_(e.target.files[0]); rdmCocok_(d, 'Ekspor Sumatif'); _rdmEks_ = d;
        const k = d.sheets.map(s=> String(s.peta['B5']||'').trim()).find(Boolean);
        if(k) rdmEl_('rdmKKTP').value = k;
      }
      rdmEl_('rdmLaporan').innerHTML = '';
    }catch(err){ rdmEl_('rdmLaporan').innerHTML = `<div class="bad">${escapeHtml(err.message)}</div>`; showToast(err.message); }
    const awal = rdmTPTerakhir_() + 1;
    _rdmTP_.forEach((t,i)=>{ if(!t.materi) t.materi = rdmMateriBawaan_(awal+i); });
    rdmGambarTP_();
  });
  const list = rdmEl_('rdmTPList');
  const idx = el=> +el.closest('[data-i]').getAttribute('data-i');
  list.addEventListener('change', e=>{
    if(!e.target.matches('.rdm-c')) return;
    const t = _rdmTP_[idx(e.target)];
    if(e.target.checked) t.pilih.add(e.target.value); else t.pilih.delete(e.target.value);
    e.target.closest('details').querySelector('.rdm-ringkas').textContent = t.pilih.size + ' nilai dipilih';
  });
  list.addEventListener('input', e=>{ if(e.target.matches('.rdm-materi')) _rdmTP_[idx(e.target)].materi = e.target.value; });
  list.addEventListener('click', e=>{ if(e.target.matches('.rdm-hapus')){ _rdmTP_.splice(idx(e.target),1); rdmGambarTP_(); } });
  rdmEl_('rdmSasBtn').addEventListener('click', e=> rdmJalankan_(e.target, rdmProsesSAS_));
  rdmEl_('rdmSumBtn').addEventListener('click', e=> rdmJalankan_(e.target, rdmProsesSumatif_));
})();
