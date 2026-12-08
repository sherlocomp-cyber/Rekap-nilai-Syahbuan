/* =========================================================================
   ISI TEMPLATE RDM (halaman utama): Sumatif, SAS, dan Nilai Akhir dalam satu halaman.
   - Semua file RDM (template kosong dan hasil ekspor) dipilih sekaligus; jenis, kelas
     dan mapel dikenali sendiri dari isi file.
   - Setiap tab punya pratinjau ("Lihat hasil") sebelum file dibuat.
   - Template asli diisi lewat XML (pembantu tpl* di template-excel.js): hanya kolom
     Nilai, nama sheet, materi dan KKTP yang berubah.
   - Nilai Akhir (Sumatif 2 : SAS 1) ada di nilai-akhir-rdm.js dan memakai file yang sama.
   Sumatif : tiap TP = rata-rata nilai yang dicentang; nomor TP melanjutkan ekspor.
   SAS     : rata-rata (nilai ekspor + tiap nilai yang dicentang).
   ========================================================================= */
let _rdmBerkas_ = [];                 // [{nama, file, data, jenis:'sas'|'sum', isi:boolean}]
let _rdmTP_ = [];                     // Sumatif: [{pilih:Set, materi:'', buka:boolean}]
let _rdmSasPilih_ = new Set();        // SAS: nilai yang dicentang
let _rdmRencana_ = {sum: null, sas: null};   // hasil pratinjau yang siap diunduh
let _rdmKunci_ = '';                  // kelas|mapel yang sedang dikerjakan; isian TP hanya dikosongkan bila ini berganti

function rdmEl_(id){ return document.getElementById(id); }

/* ---------- Baca file RDM ---------- */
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
  return {zip, sheets, ss, e2, kelas: tplNormKelas_((bagi[0]||'').trim()), mapel: rdmMapelKunci_(bagi.slice(1).join('/'))};
}
// Kunci mapel yang memaklumi beda ejaan antara RDM dan aplikasi,
// mis. "Al Qur`an Hadis" = "Qur'an Hadits", "Fiqih" = "Fikih", "Aqidah Akhlaq" = "Akidah Akhlak".
function rdmMapelKunci_(s){
  return tplNorm_(s)
    .replace(/alquran/g, 'quran').replace(/quran/g, 'quran')
    .replace(/hadi(ts|st|th)/g, 'hadis')
    .replace(/fi(qi|ki|q)h|fikh/g, 'fikih')
    .replace(/aqidah|aqidah|akidah/g, 'akidah').replace(/akhlaq/g, 'akhlak')
    .replace(/^ski$/, 'sejarahkebudayaanislam');
}
function rdmNoSum_(nama){ const m = String(nama).match(/^(?:SUM\s*)?(\d+)$/i); return m ? +m[1] : null; }
// Template kosong atau hasil ekspor? Sumatif atau SAS? null = bukan file yang dikenal
function rdmKenali_(d){
  const sas = d.sheets.filter(s=> /^SAS/i.test(s.nama)), sum = d.sheets.filter(s=> rdmNoSum_(s.nama)!==null);
  if(!!sas.length === !!sum.length) return null;
  const grup = sas.length ? sas : sum;
  return {jenis: sas.length ? 'sas' : 'sum', isi: grup.some(s=> s.siswa.some(x=>x.nilai!==null))};
}
function rdmNomorEks_(s){ const m = String(s.nama).match(/(\d+)/) || String(s.peta['B2']||'').match(/(\d+)/); return m ? +m[1] : 0; }
function rdmTPTerakhirDari_(d){
  return Math.max(0, ...d.sheets.filter(s=> rdmNoSum_(s.nama)!==null && s.siswa.some(x=>x.nilai!==null)).map(rdmNomorEks_));
}

/* ---------- Pilihan kelas & mapel, dan file yang cocok ---------- */
function rdmKelasObj_(norm){ return DB.kelasList.find(k=> tplNormKelas_(k.nama)===norm || tplNormKelas_(k.id)===norm) || null; }
function rdmMapelNama_(norm){ return DB.mapelList.find(m=> rdmMapelKunci_(m)===norm) || null; }
function rdmPilihan_(){ return {kelas: getKelasObj(rdmEl_('rdmKelas').value), mapel: rdmEl_('rdmMapel').value}; }
function rdmKelasCocok_(b, kelas){ return b.data.kelas===tplNormKelas_(kelas.nama) || b.data.kelas===tplNormKelas_(kelas.id); }
// Kelas paralel = semua kelas satu tingkat (kelompok) dengan kelas yang dipilih, mis. 4A dan 4B
function rdmParalel_(){
  const k = rdmPilihan_().kelas;
  return k ? (DB.kelasList||[]).filter(x=> String(x.kelompok)===String(k.kelompok)) : [];
}
function rdmBerkasUntuk_(jenis, isi, kls){
  const p = rdmPilihan_(), kelas = kls || p.kelas, mapel = p.mapel;
  if(!kelas || !mapel) return [];
  return _rdmBerkas_.filter(b=> b.jenis===jenis && b.isi===isi && rdmKelasCocok_(b, kelas) && b.data.mapel===rdmMapelKunci_(mapel));
}
function rdmEksSum_(kls){
  const a = rdmBerkasUntuk_('sum', true, kls);
  return a.length ? a.reduce((p,q)=> rdmTPTerakhirDari_(q.data) > rdmTPTerakhirDari_(p.data) ? q : p) : null;
}
// Dengan kelas: TP terakhir di ekspor kelas itu. Tanpa kelas: yang terbesar di antara kelas paralel (untuk penomoran tampilan).
function rdmTPTerakhir_(kls){
  if(kls){ const e = rdmEksSum_(kls); return e ? rdmTPTerakhirDari_(e.data) : 0; }
  return Math.max(0, ...rdmParalel_().map(k=> rdmTPTerakhir_(k)));
}
function rdmJenisTeks_(b){ return (b.jenis==='sum' ? 'Sumatif' : 'SAS') + (b.isi ? ' ekspor' : ' template'); }

async function rdmTambahBerkas_(files){
  const galat = [];
  for(const f of files){
    try{
      const d = await rdmBaca_(f), j = rdmKenali_(d);
      if(!j){ galat.push(`${f.name}: bukan template atau ekspor Sumatif/SAS RDM.`); continue; }
      _rdmBerkas_ = _rdmBerkas_.filter(b=> b.nama!==f.name);
      _rdmBerkas_.push({nama: f.name, file: f, data: d, jenis: j.jenis, isi: j.isi});
    }catch(e){
      logWarn_('Baca file RDM gagal:', e);
      galat.push(`${f.name}: gagal dibaca (bukan .xlsx RDM yang valid?).`);
    }
  }
  rdmSelaraskan_(); rdmGambarDaftar_(galat); rdmSelarasUlang_();
}
// Bila pilihan kelas/mapel sekarang belum punya file, pindah ke kelas & mapel dari file yang baru dipilih
function rdmSelaraskan_(){
  const sudah = rdmBerkasUntuk_('sum', false).length + rdmBerkasUntuk_('sum', true).length + rdmBerkasUntuk_('sas', false).length + rdmBerkasUntuk_('sas', true).length;
  if(sudah) return;
  for(const b of _rdmBerkas_){
    const k = rdmKelasObj_(b.data.kelas), m = rdmMapelNama_(b.data.mapel);
    if(k && m){ rdmEl_('rdmKelas').value = k.id; rdmEl_('rdmMapel').value = m; return; }

  }
}
function rdmGambarDaftar_(galat){
  const el = rdmEl_('rdmDaftar');
  if(!_rdmBerkas_.length && !(galat||[]).length){ el.innerHTML = '<div class="empty-note">Belum ada file. Pilih template dan hasil ekspor RDM sekaligus.</div>'; return; }
  const urut = [..._rdmBerkas_].sort((a,b)=> (a.data.kelas+a.data.mapel).localeCompare(b.data.kelas+b.data.mapel) || a.jenis.localeCompare(b.jenis) || (a.isi-b.isi));
  el.innerHTML = urut.map(b=>{
    const k = rdmKelasObj_(b.data.kelas), m = rdmMapelNama_(b.data.mapel);
    const info = b.jenis==='sum' && b.isi ? `sampai TP ${rdmTPTerakhirDari_(b.data)}` : `${(b.data.sheets.find(s=>s.siswa.length)||{siswa:[]}).siswa.length} siswa`;
    return `<div class="rdm-berkas"><span class="pill ${b.isi ? 'hijau' : 'abu'}">${rdmJenisTeks_(b)}</span>
      <div class="rdm-ket"><strong>${escapeHtml(k ? k.nama : b.data.kelas)} · ${escapeHtml(m || b.data.mapel)}</strong>${(k && m) ? '' : ' <span class="bad">tidak ada di aplikasi</span>'}
      <small>${escapeHtml(b.nama)} · ${info}</small></div>
      <button type="button" class="rdm-x" data-nama="${escapeHtml(b.nama)}" aria-label="Hapus ${escapeHtml(b.nama)}">Hapus</button></div>`;
  }).join('') + (galat||[]).map(g=> `<div class="bad rdm-galat">${escapeHtml(g)}</div>`).join('');
}

/* ---------- Daftar nilai yang bisa dipilih ---------- */
function rdmSumber_(kls){
  const kelas = kls || getKelasObj(rdmEl_('rdmKelas').value), mapel = rdmEl_('rdmMapel').value;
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
  if(!sumber.length) return '<div class="empty-note">Belum ada nilai untuk kelas dan mapel ini di aplikasi.</div>';
  const grup = [...new Set(sumber.map(s=>s.grup))];
  return grup.map(g=> `<div class="rdm-grup"><div class="rdm-grup-j">${escapeHtml(g)}</div><div class="rk-cek">` +
    sumber.filter(s=>s.grup===g).map(s=> `<label><input type="checkbox" ${attr} value="${escapeHtml(s.k)}"${pilih.has(s.k)?' checked':''}> <span>${escapeHtml(s.label)}</span></label>`).join('') + '</div></div>').join('');
}
function rdmPilihSumber_(semua, set, kelas){
  const a = semua.filter(s=> set.has(s.k));
  if(a.length!==set.size) throw new Error((kelas ? `Kelas ${kelas.nama}: ` : '') + 'ada pilihan nilai yang belum ada di kelas ini. Pilih ulang.');
  return a;
}

/* ---------- Tulis ke template ---------- */
function rdmPenulis_(tpl){
  const baru = [], idx = new Map(); let ref = 0;
  return {
    teks(t){ if(!idx.has(t)){ idx.set(t, tpl.ss.length + baru.length); baru.push(t); } ref++; return idx.get(t); },
    async blob(){
      if(baru.length){
        const f = tpl.zip.file('xl/sharedStrings.xml');
        if(!f) throw new Error('Template tidak punya daftar teks bersama.');
        let sx = await f.async('string');
        sx = sx.replace('</sst>', ()=> baru.map(t=> `<si><t xml:space="preserve">${tplEsc_(t)}</t></si>`).join('') + '</sst>');

        sx = sx.replace(/uniqueCount="(\d+)"/, (m,n)=> `uniqueCount="${+n+baru.length}"`);
        sx = sx.replace(/(<sst[^>]*?\scount=")(\d+)"/, (m,a,n)=> a + (+n+ref) + '"');
        tpl.zip.file('xl/sharedStrings.xml', sx, {createFolders:false});
      }
      return tpl.zip.generateAsync({type:'blob', compression:'DEFLATE', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    }
  };
}
// Nilai di kolom F selalu dijaga 0..100
function rdmSet_(xml, ref, val, tipe){
  if(/^F\d+$/.test(ref) && typeof val==='number') val = Math.max(0, Math.min(100, val));
  const x = tplIsiSel_(xml, ref, val, tipe);
  if(x===null) throw new Error(`Sel ${ref} tidak ada di template.`);
  return x;
}
// Unduhan: satu file langsung diunduh; beberapa file disediakan satu per satu
// (di APK, menu Bagikan Android hanya bisa menangani satu file per unduhan) plus satu ZIP.
function rdmUnduhan_(wadah, files){
  const unik = {}, daftar = files.map(f=>{
    let n = f.nama; if(unik[n]){ n = n.replace(/(\.xlsx)?$/i, '_' + unik[n] + '.xlsx'); } unik[f.nama] = (unik[f.nama]||0)+1;
    return {nama: n, blob: f.blob};
  });
  wadah.innerHTML = `<div class="ok">${daftar.length===1 ? 'File dibuat.' : daftar.length + ' file siap. Unduh satu per satu agar semuanya tersimpan.'}</div>
    <div class="btn-row">${daftar.map((f,i)=> `<button type="button" class="btn secondary" data-i="${i}">Unduh ${escapeHtml(f.nama)}</button>`).join('')}${daftar.length>1 ? '<button type="button" class="btn" data-zip="1">Semua sekaligus (ZIP)</button>' : ''}</div>`;
  wadah.onclick = async e=>{
    const t = e.target.closest('button'); if(!t) return;
    if(t.dataset.zip){
      const z = new JSZip(); daftar.forEach(f=> z.file(f.nama, f.blob, {createFolders:false}));
      tplUnduh_(await z.generateAsync({type:'blob'}), 'Template_RDM_Terisi.zip');
    }else if(t.dataset.i!==undefined){ const f = daftar[+t.dataset.i]; tplUnduh_(f.blob, f.nama); }
  };
  if(daftar.length===1) tplUnduh_(daftar[0].blob, daftar[0].nama);

}
async function rdmJalankan_(tombol, wadah, fn){
  tombol.disabled = true; wadah.innerHTML = '<div class="empty-note">Memproses…</div>';
  try{
    _raporTPDibuat_ = false;
    await muatPustaka_('jszip');
    await fn(wadah);
  }catch(e){
    logWarn_('Isi template RDM gagal:', e);
    wadah.innerHTML = `<div class="bad">${escapeHtml(e.message||'Gagal memproses file.')}</div>`;
  }finally{
    if(_raporTPDibuat_){ _raporTPDibuat_ = false; saveDB(); }
    tombol.disabled = false;
  }
}

/* ---------- Hitung & pratinjau ---------- */
// Hitung nilai untuk satu sheet (belum menulis apa pun)
function rdmHitung_(sheet, sumber, eks, kelas, bulat){
  const app = getSiswaList(kelas.id).map(s=>s.nama);
  const baris = [], takCocok = [], kurang = [];
  sheet.siswa.forEach(s=>{
    const nama = app.find(n=> tplNorm_(n)===tplNorm_(s.nama));
    if(sumber.length && !nama){ takCocok.push(s.nama); baris.push({b: s.baris, nama: s.nama, sel: [], hasil: null, lengkap: false}); return; }
    const nilai = sumber.map(x=> x.f(nama));
    if(eks) nilai.push(eks.has(s.id) ? eks.get(s.id) : null);
    const v = rataArr_(nilai);
    const lengkap = !nilai.some(x=> x===null || x===undefined || !isFinite(x));
    if(!lengkap) kurang.push(s.nama);
    baris.push({b: s.baris, nama: s.nama, sel: nilai, hasil: v===null ? null : (bulat ? Math.round(v) : v), lengkap});
  });
  return {baris, takCocok, kurang, terisi: baris.filter(r=> r.hasil!==null).length};

}
const rdmAngka_ = v=> (v===null || v===undefined || !isFinite(v)) ? '–' : String(Math.round(v*100)/100);
// kolom: [judul]; baris: [{nama, sel:[{t, c}]}]  (c = kelas CSS opsional)
function rdmTabel_(kolom, baris){
  return `<div class="table-wrap"><table><thead><tr><th>No</th><th>Nama</th>${kolom.map(k=>`<th>${escapeHtml(k)}</th>`).join('')}</tr></thead><tbody>${baris.map((r,i)=>
    `<tr><td>${i+1}</td><td class="nama">${escapeHtml(r.nama)}</td>${r.sel.map(s=>`<td${s.c ? ` class="${s.c}"` : ''}>${s.t}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function rdmCatatan_(takCocok, kurang){
  let h = '';
  if(takCocok.length) h += `<div class="rdm-catatan bad">Nama di template yang tidak ada di aplikasi (dikosongkan): ${escapeHtml([...new Set(takCocok)].join('; '))}</div>`;
  if(kurang.length) h += `<div class="rdm-catatan warn">Ada nilai sumber yang kosong, periksa: ${escapeHtml([...new Set(kurang)].join('; '))}</div>`;
  return h;
}
function rdmBasi_(jenis){
  _rdmRencana_[jenis] = null;
  const u = rdmEl_(jenis==='sum' ? 'rdmSumBuat' : 'rdmSasBuat'); if(u) u.disabled = true;
  rdmEl_(jenis==='sum' ? 'rdmHasilSum' : 'rdmHasilSas').innerHTML = '';
  rdmEl_(jenis==='sum' ? 'rdmUnduhSum' : 'rdmUnduhSas').innerHTML = '';
}

/* ----- Pembantu kelas paralel ----- */
function rdmNamaUnik_(files, nama, kelas){
  return files.some(f=> f.nama===nama) ? nama.replace(/(\.xlsx)?$/i, '_' + String(kelas.nama).replace(/[^\w]+/g,'') + '.xlsx') : nama;
}
function rdmCatatanKelas_(diproses, semua){
  const lewat = semua.filter(k=> !diproses.some(x=> x.id===k.id));
  return '<div class="rdm-catatan">Diproses: ' + escapeHtml(diproses.map(k=>k.nama).join(', ')) + '.' +
    (lewat.length ? ' Dilewati (tidak ada file): ' + escapeHtml(lewat.map(k=>k.nama).join(', ')) + '.' : '') + '</div>';
}

/* ----- SAS ----- */
// Semua kelas paralel (satu tingkat) yang file SAS-nya dipilih diproses bersama; hasilnya satu file per kelas.
async function rdmPratinjauSas_(wadah){
  const {kelas, mapel} = rdmPilihan_();
  if(!kelas || !mapel) throw new Error('Pilih kelas dan mapel dulu.');
  const par = rdmParalel_();
  const daftar = par.map(k=>{
    const eksB = rdmBerkasUntuk_('sas', true, k)[0] || null;
    return {kelas: k, eksB, tplB: rdmBerkasUntuk_('sas', false, k)[0] || eksB};
  }).filter(x=> x.tplB);
  if(!daftar.length) throw new Error('Belum ada file template SAS untuk kelas dan mapel ini. Pilih file RDM di bagian atas.');
  const bulat = rdmEl_('rdmBulat').checked;
  const rencana = daftar.map(x=>{
    const sheet = x.tplB.data.sheets.find(y=> /^SAS/i.test(y.nama));
    let eks = null;
    if(x.eksB){
      const s = x.eksB.data.sheets.find(y=> /^SAS/i.test(y.nama));
      eks = new Map(s.siswa.map(z=>[z.id, z.nilai]));
    }
    if(!_rdmSasPilih_.size && !eks) throw new Error(`Kelas ${x.kelas.nama}: centang nilai atau pilih file ekspor SAS.`);
    const sumber = rdmPilihSumber_(rdmSumber_(x.kelas), _rdmSasPilih_, x.kelas);
    const r = rdmHitung_(sheet, sumber, eks, x.kelas, bulat);
    if(!r.terisi) throw new Error(`Kelas ${x.kelas.nama}: tidak ada nilai yang bisa diisi.`);
    return Object.assign({kelas: x.kelas, tplB: x.tplB, eksB: x.eksB, sumber, adaEks: !!eks}, r);
  });
  _rdmRencana_.sas = {kelas: rencana.map(r=> ({kelas: r.kelas, tplB: r.tplB, baris: r.baris, adaEks: r.adaEks}))};
  const banyak = rencana.length > 1;
  const bagian = rencana.map(r=>{
    const kolom = (r.adaEks ? ['Ekspor'] : []).concat(r.sumber.map(s=> s.grup + ' · ' + s.label), ['SAS']);
    const rows = r.baris.map(x=>{
      const nilai = x.sel.length ? x.sel.slice() : Array(r.sumber.length + (r.adaEks ? 1 : 0)).fill(null);
      const e = r.adaEks ? nilai.pop() : null;          // nilai ekspor ada di urutan terakhir; tampilkan di depan
      const sel = (r.adaEks ? [e] : []).concat(nilai).map(v=> ({t: rdmAngka_(v)}));
      sel.push({t: `<strong>${x.hasil===null ? '–' : rdmAngka_(x.hasil)}</strong>`, c: x.lengkap ? 'ok' : (x.hasil===null ? 'bad' : '')});
      return {nama: x.nama, sel};
    });
    const tanpaTpl = r.tplB===r.eksB && !rdmBerkasUntuk_('sas', false, r.kelas).length;
    return (banyak ? `<h4 class="rdm-kelas-j">${escapeHtml(r.kelas.nama)}: ${r.terisi} dari ${r.baris.length} siswa terisi</h4>` : '') +
      (tanpaTpl ? `<div class="rdm-catatan warn">Template kosong ${escapeHtml(r.kelas.nama)} tidak ada, hasil menimpa salinan file ekspor.</div>` : '') +
      rdmCatatan_(r.takCocok, r.kurang) + rdmTabel_(kolom, rows);
  });
  const total = rencana.reduce((a,r)=> a + r.terisi, 0), jml = rencana.reduce((a,r)=> a + r.baris.length, 0);
  wadah.innerHTML = `<div class="ok">${banyak ? `${rencana.length} file (satu per kelas), ` : ''}${total} dari ${jml} siswa terisi. Cek tabel, lalu tekan "Siapkan file".</div>` +
    (banyak || par.length>1 ? rdmCatatanKelas_(rencana.map(r=>r.kelas), par) : '') + bagian.join('');
  rdmEl_('rdmSasBuat').disabled = false;
}
async function rdmUnduhSas_(wadah){
  const rc = _rdmRencana_.sas;
  if(!rc) throw new Error('Tekan "Lihat hasil" dulu.');
  const files = [];
  for(const k of rc.kelas){
    const tpl = await rdmBaca_(k.tplB.file), sheet = tpl.sheets.find(s=> /^SAS/i.test(s.nama));
    const w = rdmPenulis_(tpl);
    let xml = sheet.xml;
    // Bagian atas (sel B2, gabungan B2:C2) diisi nama sheet, mis. "SAS 1", seperti pilihan dropdown di template
    xml = rdmSet_(xml, 'B2', w.teks(String(sheet.nama).trim() || 'SAS 1'), 's');
    k.baris.forEach(x=>{ if(x.hasil!==null) xml = rdmSet_(xml, 'F'+x.b, x.hasil); });
    tpl.zip.file(sheet.path, xml, {createFolders:false});
    files.push({nama: rdmNamaUnik_(files, k.tplB.nama, k.kelas), blob: await w.blob()});
  }
  rdmUnduhan_(wadah, files);
  // Riwayat: SAS asli (ekspor) -> SAS hasil. Sekali per pratinjau (unduh ulang tidak mencatat dobel).
  if(!rc.tersimpan && typeof rrSimpan_==='function'){
    const mapel = rdmPilihan_().mapel;
    rc.kelas.forEach(k=> rrSimpan_('sas', mapel, k.kelas.nama, ['SAS'],
      k.baris.map(x=> ({nama: x.nama, asli: [k.adaEks && x.sel.length ? x.sel[x.sel.length-1] : null], baru: [x.hasil]})),
      k.adaEks ? 'SAS = rata-rata nilai ekspor dan nilai yang dicentang.' : 'SAS = rata-rata nilai yang dicentang (tanpa file ekspor SAS).'));
    rc.tersimpan = true;
    rrSelesai_(rc.kelas.length);
  }
}

/* ----- Sumatif ----- */
// Semua kelas paralel yang template Sumatif kosongnya dipilih diproses bersama; hasilnya satu file per kelas.
// Pilihan nilai dan materi TP berlaku sama untuk semua kelas; nilai dihitung dari data siswa tiap kelas.
async function rdmPratinjauSum_(wadah){
  const {kelas, mapel} = rdmPilihan_();
  if(!kelas || !mapel) throw new Error('Pilih kelas dan mapel dulu.');
  const par = rdmParalel_();
  const daftar = par.map(k=> ({kelas: k, tplB: rdmBerkasUntuk_('sum', false, k)[0]})).filter(x=> x.tplB);
  if(!daftar.length) throw new Error('Belum ada file template Sumatif kosong untuk kelas dan mapel ini. Pilih file RDM di bagian atas.');
  if(!_rdmTP_.length || _rdmTP_.some(t=>!t.pilih.size)) throw new Error('Setiap TP baru harus punya minimal satu nilai yang dicentang.');
  const awal = daftar.map(x=> rdmTPTerakhir_(x.kelas));
  if(new Set(awal).size > 1) throw new Error('TP terakhir di ekspor berbeda antar kelas (' + daftar.map((x,i)=> `${x.kelas.nama}: TP ${awal[i]}`).join(', ') + '). Pilih file ekspor yang sama panjangnya agar nomor TP baru sama.');
  const bulat = rdmEl_('rdmBulat').checked, mulai = awal[0] + 1;
  const rencana = daftar.map(x=>{
    const semua = rdmSumber_(x.kelas);
    const tp = _rdmTP_.map((t,i)=>{
      const n = mulai + i, s = x.tplB.data.sheets.find(y=> new RegExp('^SUM\\s*' + n + '$','i').test(y.nama));
      if(!s) throw new Error(`Template ${x.kelas.nama} tidak punya sheet SUM ${n}.`);
      return Object.assign({no: n, nama: s.nama}, rdmHitung_(s, rdmPilihSumber_(semua, t.pilih, x.kelas), null, x.kelas, bulat));
    });
    if(!tp.some(y=>y.terisi)) throw new Error(`Kelas ${x.kelas.nama}: tidak ada nilai yang bisa diisi.`);
    return {kelas: x.kelas, tplB: x.tplB, tp};
  });
  _rdmRencana_.sum = {kelas: rencana};
  const banyak = rencana.length > 1;
  const jangkauan = _rdmTP_.length>1 ? `TP ${mulai}–${mulai+_rdmTP_.length-1}` : `TP ${mulai}`;
  const bagian = rencana.map(r=>{
    const rows = r.tp[0].baris.map((x,i)=> ({nama: x.nama, sel: r.tp.map(t=>{
      const y = t.baris[i];
      return {t: y.hasil===null ? '–' : rdmAngka_(y.hasil) + (y.lengkap ? '' : '*'), c: y.hasil===null ? 'bad' : (y.lengkap ? '' : 'warn')};
    })}));
    return (banyak ? `<h4 class="rdm-kelas-j">${escapeHtml(r.kelas.nama)}</h4>` : '') +
      rdmCatatan_(r.tp.flatMap(t=>t.takCocok), r.tp.flatMap(t=>t.kurang)) + rdmTabel_(r.tp.map(t=>'TP '+t.no), rows);
  });
  wadah.innerHTML = `<div class="ok">${banyak ? `${rencana.length} file (satu per kelas), ` : ''}${jangkauan} (sheet SUM ${mulai}${_rdmTP_.length>1 ? '–'+(mulai+_rdmTP_.length-1) : ''}). Cek tabel, lalu tekan "Siapkan file".</div>` +
    (par.length>1 ? rdmCatatanKelas_(rencana.map(r=>r.kelas), par) : '') + bagian.join('') +
    (rencana.some(r=> r.tp.some(t=>t.kurang.length)) ? '<small class="hint">* = salah satu nilai sumber kosong, rata-rata hanya dari nilai yang ada.</small>' : '');
  rdmEl_('rdmSumBuat').disabled = false;
}
async function rdmUnduhSum_(wadah){
  const rc = _rdmRencana_.sum;
  if(!rc) throw new Error('Tekan "Lihat hasil" dulu.');
  const kktp = rdmEl_('rdmKKTP').value.trim(), mode = rdmKKTPMode_(), files = [];
  const kktpAngka = (kktp && isFinite(Number(kktp))) ? Number(kktp) : null;
  // KKTP kosong/bukan angka padahal mode mengisi KKTP: hentikan agar tidak menghasilkan file dengan KKTP kosong tanpa sadar
  if(mode!=='kosong' && kktpAngka===null) throw new Error('Angka KKTP kosong atau bukan angka. Isi angka KKTP, atau pilih "Jangan isi KKTP".');
  const angkaSel = t=>{ t = String(t==null ? '' : t).trim().replace(',','.'); return (t!=='' && isFinite(Number(t))) ? Number(t) : null; };
  for(const k of rc.kelas){
    const tpl = await rdmBaca_(k.tplB.file), w = rdmPenulis_(tpl), eks = rdmEksSum_(k.kelas);
    const sheetSum = n=> tpl.sheets.find(x=> new RegExp('^SUM\\s*' + n + '$','i').test(x.nama));
    // lama = KKTP asli di ekspor (hanya untuk TP lama yang disalin); undefined = TP baru
    const kepala = (xml, n, materi, lama)=>{
      xml = rdmSet_(xml, 'B2', n);
      if(materi) xml = rdmSet_(xml, 'B3', w.teks(materi), 's');
      const v = mode==='kosong' ? null : ((mode==='baru' && lama!==undefined) ? lama : kktpAngka);
      if(v!==null) xml = rdmSet_(xml, 'B5', v);
      return xml;
    };
    if(eks && rdmEl_('rdmSalinLama').checked){
      eks.data.sheets.forEach(e=>{
        const n = rdmNomorEks_(e);
        if(rdmNoSum_(e.nama)===null || !n || !e.siswa.some(x=>x.nilai!==null)) return;
        const s = sheetSum(n); if(!s) throw new Error(`Template ${k.kelas.nama} tidak punya sheet SUM ${n}.`);
        const nilai = new Map(e.siswa.map(x=>[x.id, x.nilai]));
        let xml = kepala(s.xml, n, String(e.peta['B3']||'').trim(), angkaSel(e.peta['B5']));
        s.siswa.forEach(x=>{ const v = nilai.get(x.id); if(v!==null && v!==undefined) xml = rdmSet_(xml, 'F'+x.baris, v); });
        tpl.zip.file(s.path, xml, {createFolders:false});
      });
    }
    k.tp.forEach((t,i)=>{
      if(!t.terisi) return;
      const s = sheetSum(t.no);
      let xml = s.xml;
      t.baris.forEach(x=>{ if(x.hasil!==null) xml = rdmSet_(xml, 'F'+x.b, x.hasil); });
      tpl.zip.file(s.path, kepala(xml, t.no, (_rdmTP_[i] ? _rdmTP_[i].materi : '').trim()), {createFolders:false});
    });
    files.push({nama: rdmNamaUnik_(files, k.tplB.nama, k.kelas), blob: await w.blob()});
  }
  rdmUnduhan_(wadah, files);
  if(!rc.tersimpan && typeof rrSimpan_==='function'){ rdmRiwayatSum_(rc); rc.tersimpan = true; }
}
// Riwayat Sumatif: TP lama dari ekspor (tetap) + TP baru, dan rata-rata Sumatif sebelum/sesudah
function rdmRiwayatSum_(rc){
  const mapel = rdmPilihan_().mapel;
  rc.kelas.forEach(k=>{
    const eks = rdmEksSum_(k.kelas), lama = [];
    if(eks) eks.data.sheets.forEach(e=>{
      const n = rdmNomorEks_(e);
      if(rdmNoSum_(e.nama)===null || !n || !e.siswa.some(x=>x.nilai!==null)) return;
      lama.push({no: n, nilai: new Map(e.siswa.map(x=> [tplNorm_(x.nama), x.nilai]))});
    });
    lama.sort((a,b)=> a.no-b.no);
    const baru = k.tp.filter(t=> t.terisi);
    const kolom = [...lama.map(t=> 'TP '+t.no), ...baru.map(t=> 'TP '+t.no+' (baru)'), 'Rata Sumatif'];
    const baris = (k.tp[0] ? k.tp[0].baris : []).map((x,i)=>{
      const vLama = lama.map(t=> t.nilai.get(tplNorm_(x.nama)));
      const vBaru = baru.map(t=> t.baris[i] ? t.baris[i].hasil : null);
      const rA = rrRata_(vLama), rB = rrRata_([...vLama, ...vBaru]);
      return {nama: x.nama,
        asli: [...vLama, ...vBaru.map(()=> null), rrBulat_(rA, 1)],
        baru: [...vLama, ...vBaru, rrBulat_(rB, 1)]};
    });
    rrSimpan_('sum', mapel, k.kelas.nama, kolom, baris,
      `${baru.length} TP baru` + (lama.length ? `, TP lama ${lama.length} dari ekspor.` : ' (tanpa file ekspor Sumatif).'));
  });
  rrSelesai_(rc.kelas.length);
}

/* ---------- Pengisian KKTP di template hasil ---------- */
const RDM_KKTP_MODE_ = ['semua', 'baru', 'kosong'];
function rdmKKTPMode_(){ const v = rdmEl_('rdmKKTPMode').value; return RDM_KKTP_MODE_.includes(v) ? v : 'semua'; }
function rdmKKTPSegarkan_(){
  const m = rdmKKTPMode_(), a = rdmEl_('rdmKKTP').value.trim() || '(kosong)';
  rdmEl_('rdmKKTP').disabled = (m==='kosong');
  rdmEl_('rdmKKTPInfo').textContent =
    m==='semua' ? `Semua sheet SUM yang diisi, termasuk TP lama yang disalin dari ekspor, mendapat KKTP ${a}.` :
    m==='baru'  ? `TP baru mendapat KKTP ${a}. TP lama yang disalin memakai KKTP aslinya di ekspor.` :
                  'Sel KKTP tidak diubah; isi manual di Excel bila perlu.';
}

/* ---------- Materi TP dari AI: prompt dan tempel hasil ---------- */
// Prompt berformat tetap supaya hasil AI selalu bisa dibaca rdmUraiMateri_.
// Contoh materi per mapel agar AI meniru panjang dan gaya yang pas untuk mapel itu.
// Kunci dicocokkan dengan nama mapel (huruf kecil, tanpa tanda baca); urutan penting (yang spesifik dulu).
const RDM_CONTOH_MATERI_ = [
  [/arab/,                       {cakup:'kosakata, percakapan, atau kaidah', pas:'Memahami kosakata nama-nama hewan beserta ciri dan tempat hidupnya dalam bahasa Arab', pendek:'Hewan'}],
  [/inggris|english/,            {cakup:'kosakata, ungkapan, atau tata bahasa', pas:'Menggunakan ungkapan meminta dan memberi izin dalam percakapan sehari-hari di sekolah', pendek:'Asking permission'}],
  [/akidah|akhlak/,              {cakup:'konsep keimanan, sifat, atau akhlak', pas:'Memahami makna iman kepada kitab-kitab Allah serta nama kitab dan rasul penerimanya', pendek:'Iman kepada kitab'}],
  [/fik(i|ih)|fiqh/,             {cakup:'ketentuan, syarat, rukun, atau tata cara', pas:'Mempraktikkan tata cara salat jamak dan qasar bagi orang yang sedang bepergian', pendek:'Salat jamak'}],
  [/qur.?an|hadi(s|ts)/,         {cakup:'surah/hadis, bacaan, arti, atau kandungan', pas:'Membaca dan memahami arti serta kandungan Surah Al-\'Asr tentang menghargai waktu', pendek:'Surah Al-\'Asr'}],
  [/sejarah|ski|kebudayaan/,     {cakup:'tokoh, peristiwa, atau nilai keteladanan', pas:'Meneladani kesabaran Nabi Muhammad dalam kisah dakwah beliau di Makkah', pendek:'Dakwah Nabi'}],
  [/matematika|mtk/,             {cakup:'konsep, operasi, atau penerapan soal cerita', pas:'Menyelesaikan soal cerita penjumlahan dan pengurangan pecahan berpenyebut berbeda', pendek:'Pecahan'}],
  [/ipa|ipas|sains|alam/,        {cakup:'konsep, proses, atau contoh di lingkungan', pas:'Mengidentifikasi bagian-bagian tumbuhan beserta fungsinya bagi kelangsungan hidup tumbuhan', pendek:'Tumbuhan'}],
  [/ips|sosial/,                 {cakup:'konsep, contoh, atau peran di masyarakat', pas:'Menjelaskan jenis-jenis pekerjaan di lingkungan sekitar beserta manfaatnya bagi masyarakat', pendek:'Pekerjaan'}],
  [/indonesia/,                  {cakup:'jenis teks, unsur kebahasaan, atau keterampilan', pas:'Menemukan ide pokok dan informasi penting dari teks bacaan sederhana', pendek:'Ide pokok'}],
  [/pancasila|pkn|ppkn|kewarga/, {cakup:'nilai, sikap, atau penerapan dalam kehidupan', pas:'Menerapkan nilai sila ketiga Pancasila dalam kehidupan di rumah dan sekolah', pendek:'Sila ketiga'}],
  [/jawa|sunda|daerah/,          {cakup:'kosakata, unggah-ungguh, atau jenis teks', pas:'Menggunakan kosakata anggota tubuh dalam kalimat sederhana bahasa daerah', pendek:'Anggota tubuh'}],
  [/pjok|olahraga|jasmani/,      {cakup:'gerak dasar, teknik, atau pola hidup sehat', pas:'Mempraktikkan variasi gerak dasar lokomotor melalui permainan lari dan lompat', pendek:'Lari'}],
  [/seni|sbdp|budaya|prakarya/,  {cakup:'unsur karya, teknik, atau apresiasi', pas:'Membuat karya kolase dari bahan alam dengan memperhatikan komposisi warna', pendek:'Kolase'}],
  [/tik|informatika|komputer/,   {cakup:'konsep, perangkat, atau keterampilan digital', pas:'Mengenal bagian-bagian komputer beserta fungsinya untuk kegiatan belajar', pendek:'Komputer'}]
];
function rdmContohMateri_(mapel){
  const m = String(mapel||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ');
  const x = RDM_CONTOH_MATERI_.find(([re])=> re.test(m));
  return x ? x[1] : null;
}
function rdmPromptMateri_(mapel, kelompok, mulai, jumlah){
  const akhir = mulai + jumlah - 1;
  const c = rdmContohMateri_(mapel);
  const cakup = c ? c.cakup : 'konsep, keterampilan, atau kegiatan';
  const contoh = c
    ? [`- Contoh panjang yang pas untuk ${mapel}: "${c.pas}".`,
       `- Terlalu pendek (hindari): "${c.pendek}". Terlalu panjang (hindari): lebih dari satu kalimat atau berisi rincian soal.`]
    : ['- Terlalu pendek (hindari): hanya judul bab. Terlalu panjang (hindari): lebih dari satu kalimat atau berisi rincian soal.'];
  return [
    `Dari soal atau buku yang saya lampirkan, buat ${jumlah} materi TP untuk mapel ${mapel||'-'} kelas ${kelompok||'-'}, yaitu TP ${mulai} sampai TP ${akhir}.`,
    '',
    'Aturan:',
    '- Setiap materi berupa satu frasa padat 8-15 kata (maksimal satu baris, kira-kira 100 karakter).',
    '- AWALI setiap materi dengan satu kata kerja operasional, mis. Memahami, Menyebutkan, Mengidentifikasi, Menjelaskan, Membedakan, Membaca, Menulis, Menerjemahkan, Menghafal, Menerapkan, Mempraktikkan, Menyelesaikan.',
    '- Pilih kata kerja yang SESUAI bentuk soal atau isi materi di lampiran: soal menyebutkan/hafalan -> Menyebutkan atau Menghafal; soal arti/terjemah -> Menerjemahkan atau Memahami; soal tata cara/praktik -> Mempraktikkan; soal hitungan/soal cerita -> Menyelesaikan; soal membedakan/mengelompokkan -> Membedakan atau Mengelompokkan; soal bacaan -> Membaca atau Memahami isi.',
    '- Jangan memakai kata kerja yang sama untuk semua TP bila bentuk soalnya berbeda.',
    `- Sebutkan pokok bahasan DAN cakupannya yang khas sesuai mapel ${mapel||'ini'} (mis. ${cakup} apa), bukan hanya judul bab.`,
    ...contoh,
    '- JANGAN memakai subjek seperti "Siswa mampu...", "Peserta didik dapat...", atau sejenisnya: langsung mulai dari kata kerjanya.',
    '- Isi materi hanya dari soal atau buku yang saya lampirkan, jangan menambah dari luar.',
    '- Urutkan sesuai urutan di lampiran.',
    `- Jumlahnya tepat ${jumlah} materi.`,
    '',
    'Format jawaban (satu materi per baris, bernomor, tanpa kalimat pembuka atau penutup, tanpa tabel, tanpa tebal/miring):',
    `${mulai}. Kata kerja + materi`,
    `${mulai+1}. Kata kerja + materi`,
    '...'
  ].join('\n');
}
// Hasil tempelan AI -> daftar materi (satu per TP). Tahan terhadap nomor, bullet, markdown, dan kalimat pembuka.
function rdmUraiMateri_(teks){
  const baris = String(teks||'').replace(/\r/g,'').split('\n')
    .map(s=> s.replace(/[*`#>]/g,'').trim())
    .filter(s=> s && !/^[-–—=|:\s]+$/.test(s));
  const nomor = /^(?:TP\s*)?\d+\s*[.):\-–—]\s*/i;
  const bernomor = baris.filter(s=> nomor.test(s));
  const pakai = bernomor.length ? bernomor : baris.filter(s=> !/:$/.test(s)).map(s=> s.replace(/^[-•·]\s*/, ''));
  return pakai
    .map(s=> s.replace(nomor, '').replace(/^(?:peserta didik|siswa|murid)\s+(?:mampu|dapat|bisa)\s+(?:untuk\s+)?/i, '').replace(/[.;]+$/, '').trim())
    .filter(Boolean)
    .map(s=> (s.charAt(0).toUpperCase() + s.slice(1)).slice(0, 300));
}
async function rdmSalinTeks_(teks){
  try{ if(navigator.clipboard && navigator.clipboard.writeText){ await navigator.clipboard.writeText(teks); return true; } }catch(e){}
  try{
    const t = document.createElement('textarea'); t.value = teks; t.style.cssText = 'position:fixed;opacity:0;';
    document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
  }catch(e){ return false; }
}
function rdmAiInfo_(teks, galat){
  const el = rdmEl_('rdmAiInfo'); el.className = galat ? 'bad' : 'ok'; el.textContent = teks;
}
function rdmAiBatas_(){   // sisa nomor TP yang masih muat di daftar materi (maks TPL_MAKS_TP)
  return Math.max(0, TPL_MAKS_TP - rdmTPTerakhir_());
}
async function rdmAiSalin_(){
  const muat = rdmAiBatas_();
  if(!muat){ rdmAiInfo_(`Nomor TP sudah mencapai batas ${TPL_MAKS_TP}.`, true); return; }
  const jumlah = Math.min(muat, Math.max(1, parseInt(rdmEl_('rdmAiJumlah').value, 10) || 1));
  rdmEl_('rdmAiJumlah').value = jumlah;
  const {kelas, mapel} = rdmPilihan_();
  const prompt = rdmPromptMateri_(mapel, kelas && kelas.kelompok, rdmTPTerakhir_() + 1, jumlah);
  if(await rdmSalinTeks_(prompt)) rdmAiInfo_('Prompt disalin. Tempel ke AI bersama soal atau buku, lalu tempel jawabannya di bawah.');
  else{
    rdmAiInfo_('Gagal menyalin otomatis. Salin teks ini secara manual:', true);
    const t = document.createElement('textarea'); t.readOnly = true; t.rows = 8; t.value = prompt; t.style.cssText = 'width:100%;margin-top:6px;';
    rdmEl_('rdmAiInfo').appendChild(t);
  }
}
// Mengisi kartu TP baru (setelah TP terakhir di ekspor); TP dari ekspor tidak disentuh.
function rdmAiIsi_(){
  const materi = rdmUraiMateri_(rdmEl_('rdmAiHasil').value);
  if(!materi.length){ rdmAiInfo_('Tidak ada materi yang terbaca. Tempel jawaban AI dulu.', true); return; }
  const mulai = rdmTPTerakhir_() + 1, muat = rdmAiBatas_();
  if(!muat){ rdmAiInfo_(`Nomor TP sudah mencapai batas ${TPL_MAKS_TP}.`, true); return; }
  const dipakai = materi.slice(0, muat);
  _rdmTP_ = dipakai.map((m,i)=> ({pilih: _rdmTP_[i] ? _rdmTP_[i].pilih : new Set(), materi: m, buka: false}));
  const {kelas, mapel} = rdmPilihan_();
  if(kelas && mapel){
    materiTPSimpanLangsung_();   // amankan ketikan di daftar materi sebelum ditimpa
    const arr = materiTPGet_(mapel, kelas.kelompok);
    while(arr.length < mulai-1) arr.push('');
    dipakai.forEach((m,i)=>{ arr[mulai-1+i] = m; });
    materiTPSimpan_(mapel, kelas.kelompok, arr);
  }
  rdmGambarTP_(); rdmBasi_('sum'); renderMateriTP_(true);
  const lewat = materi.length - dipakai.length;
  rdmAiInfo_(`${dipakai.length} TP terisi: TP ${mulai}${dipakai.length>1 ? '–'+(mulai+dipakai.length-1) : ''}.` + (lewat ? ` ${lewat} materi terakhir tidak dipakai karena batas TP ${TPL_MAKS_TP}.` : ''));
}

/* ---------- Tampilan ---------- */
function rdmMateriBawaan_(n){
  const k = getKelasObj(rdmEl_('rdmKelas').value);
  return k ? (materiTPGet_(rdmEl_('rdmMapel').value, k.kelompok)[n-1] || '') : '';
}
function rdmSyarat_(el, daftar){
  el.innerHTML = daftar.map(d=> `<span class="pill ${d.ada ? 'hijau' : (d.wajib ? 'merah' : 'abu')}">${escapeHtml(d.teks)}: ${d.ada ? 'ada' : (d.wajib ? 'belum ada' : 'tidak ada')}</span>`).join('');
}
function rdmGambarSyarat_(){
  const par = rdmParalel_(), pilih = rdmPilihan_().kelas, banyak = par.length > 1;
  const n = k=> banyak ? k.nama + ' · ' : '';
  const wajib = k=> !!pilih && k.id===pilih.id;
  rdmSyarat_(rdmEl_('rdmSyaratSum'), par.flatMap(k=> [
    {teks: n(k)+'Template Sumatif kosong', ada: rdmBerkasUntuk_('sum', false, k).length>0, wajib: wajib(k)},
    {teks: n(k)+'Ekspor Sumatif', ada: !!rdmEksSum_(k), wajib: false}]));
  rdmSyarat_(rdmEl_('rdmSyaratSas'), par.flatMap(k=> [
    {teks: n(k)+'Template SAS', ada: rdmBerkasUntuk_('sas', false, k).length>0 || rdmBerkasUntuk_('sas', true, k).length>0, wajib: wajib(k)},
    {teks: n(k)+'Ekspor SAS', ada: rdmBerkasUntuk_('sas', true, k).length>0, wajib: false}]));
  const mulai = rdmTPTerakhir_() + 1, beda = new Set(par.filter(k=> rdmBerkasUntuk_('sum', false, k).length).map(k=> rdmTPTerakhir_(k))).size > 1;
  rdmEl_('rdmInfoTP').textContent = (rdmTPTerakhir_() ? `Ekspor berisi sampai TP ${mulai-1}. TP baru mulai dari TP ${mulai}.` : 'Tanpa file ekspor, TP mulai dari 1.') +
    (banyak ? ' Semua kelas paralel (' + par.map(k=>k.nama).join(', ') + ') diproses bersama, hasilnya satu file per kelas.' : '') +
    (beda ? ' Peringatan: TP terakhir di ekspor tiap kelas berbeda.' : '');
}
function rdmGambarTP_(){
  const sumber = rdmSumber_(), mulai = rdmTPTerakhir_() + 1;
  rdmGambarSyarat_();
  // Hanya kartu pertama yang belum punya nilai dicentang yang terbuka; sisanya ringkas (nomor + materi + jumlah nilai)
  const bukaPertama = _rdmTP_.findIndex(t=> !t.pilih.size);
  rdmEl_('rdmTPList').innerHTML = _rdmTP_.map((t,i)=> `<details class="settings-block rdm-tp" data-i="${i}"${(i===bukaPertama || t.buka) ? ' open' : ''}>
    <summary title="Sheet SUM ${mulai+i}"><span class="rdm-jdl"><strong>TP ${mulai+i}</strong><span class="rdm-snip">${escapeHtml(t.materi.trim() || 'Materi belum diisi')}</span></span><span class="pill ${t.pilih.size ? 'hijau' : 'abu'} rdm-n">${t.pilih.size} nilai dipilih</span></summary>
    ${rdmCentang_(sumber, t.pilih, 'class="rdm-c"')}
    <div class="field" style="margin-top:10px;"><label for="rdmMateri${i}">Materi TP ${mulai+i}</label><textarea class="rdm-materi" id="rdmMateri${i}" rows="2" maxlength="300">${escapeHtml(t.materi)}</textarea></div>
    <div class="btn-row">${i>0 ? '<button type="button" class="btn secondary rdm-salin">Samakan dengan TP sebelumnya</button>' : ''}<button type="button" class="btn danger rdm-hapus">Hapus TP ini</button></div>
  </details>`).join('');
  rdmEl_('rdmTPList').querySelectorAll('details.rdm-tp').forEach(d=> d.addEventListener('toggle', ()=>{ const t = _rdmTP_[+d.dataset.i]; if(t) t.buka = d.open; }));
}
function rdmGambarSas_(){
  rdmEl_('rdmSasList').innerHTML = rdmCentang_(rdmSumber_(), _rdmSasPilih_, 'class="rdm-cs"');
}
function rdmTambahTP_(){
  _rdmTP_.push({pilih: new Set(), materi: rdmMateriBawaan_(rdmTPTerakhir_() + _rdmTP_.length + 1), buka: false});
  rdmGambarTP_(); rdmBasi_('sum');
}
function rdmKunci_(){ const {kelas, mapel} = rdmPilihan_(); return (kelas ? kelas.id : '') + '|' + mapel; }
// Dipanggil setelah file ditambah/dihapus. Kelas/mapel sama: isian TP (materi, nilai yang dicentang) dipertahankan,
// hanya tampilan dan pratinjau yang disegarkan. Kelas/mapel berganti: mulai dari awal.
function rdmSelarasUlang_(){
  if(rdmKunci_() !== _rdmKunci_){ rdmReset_(); return; }
  rdmGambarTP_(); rdmGambarSas_(); rdmBasi_('sum'); rdmBasi_('sas');
  renderMateriTP_(true);
  if(typeof naSegarkan_==='function') naSegarkan_();
}
function rdmReset_(){
  _rdmKunci_ = rdmKunci_();
  _rdmTP_ = []; _rdmSasPilih_ = new Set();
  rdmGambarSas_(); rdmBasi_('sas'); rdmBasi_('sum');
  rdmTambahTP_();
  renderMateriTP_(true);
  if(typeof naSegarkan_==='function') naSegarkan_();
}
function rdmTab_(t){
  if(!['sum','sas','na','riw'].includes(t)) t = 'sum';
  rdmEl_('rdmTab').querySelectorAll('button').forEach(b=> b.classList.toggle('active', b.dataset.tab===t));

  [['sum','rdmPanelSum'],['sas','rdmPanelSas'],['na','rdmPanelNA'],['riw','rdmPanelRiw']].forEach(([k,id])=>{ rdmEl_(id).style.display = k===t ? '' : 'none'; });
  rdmEl_('rdmMateriBox').style.display = (t==='sum' || t==='na') ? '' : 'none';
  rdmEl_('rdmFKelas').style.display = (t==='na' || t==='riw') ? 'none' : '';
  rdmEl_('rdmFBulat').style.display = (t==='na' || t==='riw') ? 'none' : '';
  lsSet_('rdmTab', t);
  if(t==='na' && typeof naSegarkan_==='function') naSegarkan_();
  if(t==='riw' && typeof rrSegarkan_==='function') rrSegarkan_();
}
function rdmRender_(){
  fillKelasSelect(rdmEl_('rdmKelas')); fillMapelSelect(rdmEl_('rdmMapel'));
  rdmGambarDaftar_();
  rdmGambarSas_(); rdmGambarTP_(); renderMateriTP_(true);
  if(typeof naSegarkan_==='function') naSegarkan_();
  if(typeof rrSegarkan_==='function') rrSegarkan_();
}

(function(){
  /* ----- gaya halaman ----- */
  const gaya = document.createElement('style');
  gaya.id = 'rdm-gaya';
  gaya.textContent = `
#page-rdm .rdm-berkas{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--garis);}
#page-rdm .rdm-berkas:last-of-type{border-bottom:0;}
#page-rdm .rdm-ket{flex:1;min-width:0;font-size:13px;}
#page-rdm .rdm-ket small{display:block;color:var(--abu);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
#page-rdm .rdm-x{flex:0 0 auto;min-height:36px;padding:0 10px;border:0;border-radius:var(--r-md);background:transparent;color:var(--abu);font-size:12.5px;font-weight:600;cursor:pointer;transition:background .14s,color .14s;}
#page-rdm .rdm-x:hover{background:var(--merah-muda);color:var(--merah);}
#page-rdm .rdm-x:focus-visible{outline:2px solid var(--hijau);outline-offset:2px;}
#page-rdm .rdm-galat,#page-rdm .rdm-catatan{font-size:13px;margin:6px 0;}
#page-rdm .rdm-kelas-j{margin:16px 0 2px;font-size:14px;}
#page-rdm .rdm-catatan.warn,#page-rdm td.warn{color:var(--warn-text);}
#page-rdm .rdm-syarat{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 12px;}
#page-rdm .rdm-grup-j{font-weight:700;font-size:12.5px;color:var(--abu);margin:12px 0 2px;}
#page-rdm .rdm-tp{margin-bottom:8px;}
#page-rdm .rdm-tp summary .rdm-n{margin-left:auto;margin-right:8px;flex:0 0 auto;}
#page-rdm .rdm-tp summary .rdm-jdl{display:flex;flex-direction:column;min-width:0;flex:1;}
#page-rdm .rdm-tp summary .rdm-snip{font-size:12.5px;font-weight:400;color:var(--abu);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
/* Sasaran sentuh minimal 44px */
#page-rdm .segmented button,#page-rdm .btn,#page-rdm .rdm-x,#page-rdm select,#page-rdm input[type=number],#page-rdm .settings-block>summary{min-height:44px;}
#page-rdm .rdm-x{min-width:44px;}
#page-rdm .rk-cek label,#page-rdm label:has(>input[type=checkbox]){min-height:44px;display:flex;align-items:center;gap:8px;}
#page-rdm input[type=checkbox]{width:20px;height:20px;flex:0 0 auto;}
#page-rdm .rdm-petunjuk{display:block;margin-top:8px;color:var(--abu);font-size:12.5px;}

#page-rdm .segmented{margin:12px 0 4px;}
#page-rdm .table-wrap{margin-top:10px;}
#page-rdm [data-rdm-hasil]{margin-top:12px;}
#page-rdm .rdm-tombol{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;}
`;
  document.head.appendChild(gaya);

  /* ----- kerangka halaman ----- */
  const file = (id, label)=> `<div class="field"><label for="${id}">${label}</label><input type="file" id="${id}" accept=".xlsx" multiple></div>`;
  const sec = document.createElement('section');
  sec.className = 'page'; sec.id = 'page-rdm';
  sec.innerHTML = `
  <div class="card">
    <h2>Isi Template RDM</h2>
    <div class="sub">Pilih semua file RDM sekaligus: template kosong dan hasil ekspor. Aplikasi mengenali jenis, kelas, dan mapelnya sendiri. Template asli diisi langsung (tidak dibuat ulang), hanya kolom Nilai dan isian yang diperlukan yang berubah. Untuk kelas paralel (mis. 4A dan 4B), pilih template dan ekspor kedua kelas sekaligus: keduanya diisi bersamaan, lalu diunduh satu file per kelas.</div>
    ${file('rdmFiles','File RDM (.xlsx)')}
    <div id="rdmDaftar"></div>
  </div>
  <div class="card">
    <div class="row">
      <div class="field" id="rdmFKelas"><label for="rdmKelas">Kelas</label><select id="rdmKelas"></select></div>
      <div class="field"><label for="rdmMapel">Mapel</label><select id="rdmMapel"></select></div>
    </div>
    <div class="rk-cek" id="rdmFBulat"><label><input type="checkbox" id="rdmBulat" checked> Bulatkan nilai</label></div>
    <div class="segmented" id="rdmTab" role="tablist" aria-label="Jenis isian">
      <button type="button" role="tab" data-tab="sum">Sumatif</button>
      <button type="button" role="tab" data-tab="sas">SAS</button>
      <button type="button" role="tab" data-tab="na">Nilai Akhir</button>
      <button type="button" role="tab" data-tab="riw">Riwayat</button>
    </div>
  </div>
  <div class="card" id="rdmPanelSum">
    <h3>Sumatif: TP baru</h3>

    <div class="sub" id="rdmInfoTP"></div>
    <div class="rdm-syarat" id="rdmSyaratSum"></div>
    <div class="row">
      <div class="field" style="max-width:160px;"><label for="rdmKKTP">Angka KKTP</label><input type="number" id="rdmKKTP" value="70" min="0" max="100"></div>
      <div class="field"><label for="rdmKKTPMode">Pengisian KKTP di template hasil</label><select id="rdmKKTPMode">
        <option value="semua">Isi semua TP dengan angka KKTP</option>
        <option value="baru">TP lama ikut ekspor, TP baru pakai angka KKTP</option>
        <option value="kosong">Jangan isi KKTP (biarkan kosong)</option>
      </select></div>
    </div>
    <small class="hint" id="rdmKKTPInfo" style="display:block;margin-bottom:8px;"></small>
    <div class="rk-cek"><label><input type="checkbox" id="rdmSalinLama"> Salin juga TP lama dari ekspor ke template</label></div>
    <details class="settings-block" id="rdmAiBox">
      <summary>Isi materi TP dengan AI</summary>
      <div style="margin-top:10px;">
        <small class="hint" style="display:block;margin-bottom:8px;">1) Tentukan jumlah TP, salin prompt. 2) Tempel prompt ke AI bersama soal atau buku. 3) Tempel jawaban AI di bawah: TP baru terisi otomatis, nomornya melanjutkan ekspor.</small>
        <div class="row"><div class="field" style="max-width:160px;"><label for="rdmAiJumlah">Jumlah TP</label><input type="number" id="rdmAiJumlah" value="5" min="1" max="${TPL_MAKS_TP}"></div></div>
        <div class="rdm-tombol"><button type="button" class="btn secondary" id="rdmAiSalin">Salin prompt</button></div>
        <div class="field" style="margin-top:10px;"><label for="rdmAiHasil">Hasil AI (tempel di sini)</label><textarea id="rdmAiHasil" rows="6" placeholder="5. Memahami ...&#10;6. Menyebutkan ..."></textarea></div>
        <div class="rdm-tombol"><button type="button" class="btn" id="rdmAiIsi">Isi TP dari hasil</button></div>
        <div id="rdmAiInfo" class="sub" style="margin-top:8px;"></div>
      </div>
    </details>
    <div id="rdmTPList"></div>
    <div class="rdm-tombol">
      <button type="button" class="btn secondary" id="rdmTambah">Tambah TP</button>
      <button type="button" class="btn secondary" id="rdmSumLihat">Lihat hasil</button>
      <button type="button" class="btn" id="rdmSumBuat" disabled>Siapkan file</button>
    </div>
    <small class="rdm-petunjuk">Tekan "Lihat hasil" untuk mengecek nilainya. "Siapkan file" aktif setelah itu.</small>
    <div data-rdm-hasil id="rdmHasilSum"></div>
    <div data-rdm-hasil id="rdmUnduhSum"></div>
  </div>
  <div class="card" id="rdmPanelSas">
    <h3>SAS</h3>
    <div class="sub">Nilai ekspor dan setiap nilai yang dicentang dirata-ratakan dengan bobot sama.</div>
    <div class="rdm-syarat" id="rdmSyaratSas"></div>
    <div id="rdmSasList"></div>
    <div class="rdm-tombol">
      <button type="button" class="btn secondary" id="rdmSasLihat">Lihat hasil</button>
      <button type="button" class="btn" id="rdmSasBuat" disabled>Siapkan file</button>
    </div>
    <small class="rdm-petunjuk">Tekan "Lihat hasil" untuk mengecek nilainya. "Siapkan file" aktif setelah itu.</small>
    <div data-rdm-hasil id="rdmHasilSas"></div>
    <div data-rdm-hasil id="rdmUnduhSas"></div>
  </div>
  <div class="card" id="rdmPanelNA"></div>
  <div class="card" id="rdmPanelRiw"></div>
  <details class="settings-block" id="rdmMateriBox">
    <summary>Daftar materi per TP</summary>
    <div style="margin-top:10px;">
      <small class="hint" style="display:block;margin-bottom:8px;">Materi TP ke-n dipakai otomatis untuk TP baru ke-n. Daftar berlaku untuk semua kelas paralel satu tingkat (mis. 4A dan 4B) dan tersimpan otomatis. Mapel dan kelas mengikuti pilihan di atas: <strong id="mtJudul"></strong></small>
      <div id="mtList"></div>
    </div>

  </details>`;
  (document.querySelector('main') || document.body).appendChild(sec);
  if(PAGES.indexOf('rdm')<0) PAGES.push('rdm');
  if(typeof DASH_TILE_INFO!=='undefined') DASH_TILE_INFO.rdm = {ic:'📤', label:'Isi Template RDM'};

  /* ----- menu: sidebar, lembar "Semua Menu", beranda ----- */
  const ikon = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M5 20h14"/></svg>';
  const sb = document.querySelector('.sidebar-nav button[data-page="rapor"]');
  if(sb){ const b = document.createElement('button'); b.setAttribute('data-page','rdm'); b.title = 'Isi Template RDM'; b.setAttribute('aria-label','Isi Template RDM');
    b.innerHTML = `<span class="nav-icon" aria-hidden="true">${ikon}</span><span>Isi Template RDM</span>`; sb.after(b); }
  const sh = document.querySelector('#moreSheet button[data-page="rapor"]');
  if(sh){ const b = document.createElement('button'); b.setAttribute('data-page','rdm'); b.setAttribute('popovertarget','moreSheet');
    b.innerHTML = `<span>${ikon}</span>Isi Template RDM`; sh.after(b); }
  const dt = document.querySelector('.dash-tile[data-page="rapor"]');
  if(dt){ const b = document.createElement('button'); b.className = 'dash-tile'; b.setAttribute('data-page','rdm'); b.setAttribute('aria-label','Buka Isi Template RDM');
    b.innerHTML = `<span class="dash-tile-ic">${ikon}</span><span class="dash-tile-label">Isi Template RDM</span><span class="dash-tile-badge"></span>`; dt.after(b); }
  const asli = window.gotoPage;
  window.gotoPage = function(p){ asli(p); if(p==='rdm'){ try{ rdmRender_(); }catch(e){ logWarn_('Halaman RDM gagal:', e); } } };

  /* ----- pengait ----- */
  const ubahPilihan = ()=>{ materiTPSimpanLangsung_(); rdmReset_(); if(typeof rrRender_==='function') rrRender_(); };
  fillKelasSelect(rdmEl_('rdmKelas')); fillMapelSelect(rdmEl_('rdmMapel'));
  rdmEl_('rdmKelas').addEventListener('change', ubahPilihan);
  rdmEl_('rdmMapel').addEventListener('change', ubahPilihan);
  rdmEl_('rdmBulat').addEventListener('change', ()=>{ rdmBasi_('sum'); rdmBasi_('sas'); });
  const modeSimpan = lsGet_('rdmKKTPMode');
  if(RDM_KKTP_MODE_.includes(modeSimpan)) rdmEl_('rdmKKTPMode').value = modeSimpan;
  rdmEl_('rdmKKTPMode').addEventListener('change', ()=>{ lsSet_('rdmKKTPMode', rdmKKTPMode_()); rdmKKTPSegarkan_(); rdmEl_('rdmUnduhSum').innerHTML = ''; });
  rdmEl_('rdmKKTP').addEventListener('input', ()=>{ rdmKKTPSegarkan_(); rdmEl_('rdmUnduhSum').innerHTML = ''; });
  rdmKKTPSegarkan_();
  rdmEl_('rdmTab').addEventListener('click', e=>{ const b = e.target.closest('button[data-tab]'); if(b) rdmTab_(b.dataset.tab); });
  rdmEl_('rdmFiles').addEventListener('change', async e=>{
    const f = [...e.target.files]; e.target.value = '';   // boleh memilih file yang sama lagi nanti
    if(f.length) await rdmTambahBerkas_(f);
  });
  rdmEl_('rdmDaftar').addEventListener('click', e=>{
    const x = e.target.closest('.rdm-x'); if(!x) return;

    _rdmBerkas_ = _rdmBerkas_.filter(b=> b.nama!==x.dataset.nama);
    rdmGambarDaftar_(); rdmSelarasUlang_();
  });
  rdmEl_('rdmSasList').addEventListener('change', e=>{
    if(!e.target.matches('.rdm-cs')) return;
    if(e.target.checked) _rdmSasPilih_.add(e.target.value); else _rdmSasPilih_.delete(e.target.value);
    rdmBasi_('sas');
  });
  rdmEl_('rdmSasLihat').addEventListener('click', e=> rdmJalankan_(e.currentTarget, rdmEl_('rdmHasilSas'), rdmPratinjauSas_));
  rdmEl_('rdmSasBuat').addEventListener('click', e=> rdmJalankan_(e.currentTarget, rdmEl_('rdmUnduhSas'), rdmUnduhSas_));
  rdmEl_('rdmSumLihat').addEventListener('click', e=> rdmJalankan_(e.currentTarget, rdmEl_('rdmHasilSum'), rdmPratinjauSum_));
  rdmEl_('rdmSumBuat').addEventListener('click', e=> rdmJalankan_(e.currentTarget, rdmEl_('rdmUnduhSum'), rdmUnduhSum_));
  rdmEl_('rdmTambah').addEventListener('click', rdmTambahTP_);
  rdmEl_('rdmAiSalin').addEventListener('click', rdmAiSalin_);
  rdmEl_('rdmAiIsi').addEventListener('click', rdmAiIsi_);
  const list = rdmEl_('rdmTPList');
  const idx = el=> +el.closest('[data-i]').getAttribute('data-i');
  list.addEventListener('change', e=>{
    if(!e.target.matches('.rdm-c')) return;
    const t = _rdmTP_[idx(e.target)];
    if(e.target.checked) t.pilih.add(e.target.value); else t.pilih.delete(e.target.value);
    const d = e.target.closest('details'), n = d.querySelector('.rdm-n');
    n.textContent = t.pilih.size + ' nilai dipilih'; n.className = 'pill ' + (t.pilih.size ? 'hijau' : 'abu') + ' rdm-n';
    rdmBasi_('sum');
  });
  list.addEventListener('input', e=>{
    if(!e.target.matches('.rdm-materi')) return;
    _rdmTP_[idx(e.target)].materi = e.target.value;
    e.target.closest('details').querySelector('.rdm-snip').textContent = e.target.value.trim() || 'Materi belum diisi';
  });
  list.addEventListener('click', e=>{
    if(e.target.matches('.rdm-hapus')){ _rdmTP_.splice(idx(e.target),1); if(!_rdmTP_.length) _rdmTP_.push({pilih:new Set(), materi:rdmMateriBawaan_(rdmTPTerakhir_()+1), buka:false}); rdmGambarTP_(); rdmBasi_('sum'); }
    else if(e.target.matches('.rdm-salin')){ const i = idx(e.target); _rdmTP_[i].pilih = new Set(_rdmTP_[i-1].pilih); _rdmTP_[i].buka = true; rdmGambarTP_(); rdmBasi_('sum'); }
  });
  materiTPPasang_();
  rdmGambarDaftar_(); rdmGambarSas_(); rdmTambahTP_();
  _rdmKunci_ = rdmKunci_();
  rdmTab_(lsGet_('rdmTab') || 'sum');
})();
