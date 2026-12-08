/* =========================================================================
   NILAI AKHIR RDM = (2 x rata-rata Sumatif + 1 x SAS) / 3, dan TP tambahan.
   Tab "Nilai Akhir" di halaman Isi Template RDM (template-rdm.js).
   Tidak punya input file sendiri: memakai file RDM yang sudah dipilih di bagian atas
   halaman (ekspor nilai Sumatif/SAS kedua kelas, plus template kosong bila perlu).
   Template tidak dibuat ulang: template asli yang ada diisi lewat XML (rdmSet_).
   Nama file hasil SAMA dengan file asal (jangan diubah: RDM tidak mengenali nama lain).
   Nilai Sumatif: kumulatif = TP dari file ekspor Sumatif + TP baru dari tab Sumatif (bila di sana
   sudah ditekan "Lihat hasil"). TP baru menimpa TP bernomor sama di ekspor.
   Nilai SAS: bila di tab SAS sudah ditekan "Lihat hasil", SAS baru dari menu itu yang dipakai
   (menggantikan SAS di file ekspor). Bila belum, SAS dari file ekspor SAS.
   TP tambahan: nilai akhir terendah dari 2 kelas naik ke batas bawah, siswa
   lain naik secara linear (urutan tetap, tidak ada yang turun, maks 100).
   SAS (opsional): hanya dinaikkan untuk siswa yang masih di bawah batas minimal.
   Alur: "Lihat nilai" (pratinjau, tanpa file) -> "Unduh file hasil" (sama persis dengan pratinjau).
   Bergantung pada template-rdm.js (dimuat lebih dulu atau sesudah, keduanya aman).
   ========================================================================= */

// Hasil pratinjau yang siap diunduh (apa yang dilihat = apa yang diunduh).
// Wajib `var`, bukan `let`: template-rdm.js bisa memanggil naSegarkan_ -> naBasi_ SEBELUM baris ini
// dieksekusi (satu scope bersama), dan `let` akan melempar "Cannot access 'naPlan_' before initialization".
var naPlan_ = null;

// ---------- Ambil berkas RDM yang sudah dipilih di halaman ----------
function naMapelNorm_(){ const m = rdmEl_('rdmMapel'); return m && m.value ? rdmMapelKunci_(m.value) : null; }
function naBerkas_(jenis, isi){
  const m = naMapelNorm_();
  return m ? _rdmBerkas_.filter(b=> b.jenis===jenis && b.isi===isi && b.data.mapel===m) : [];
}
function naNamaKelas_(norm){ const k = rdmKelasObj_(norm); return k ? k.nama : norm; }

// SAS baru dari menu SAS (hasil "Lihat hasil" di tab SAS): Map(objek kelas -> Map(nama ternormalisasi -> nilai))
function naSasMenu_(){
  const out = new Map();
  const rc = (typeof _rdmRencana_!=='undefined' && _rdmRencana_) ? _rdmRencana_.sas : null;
  if(!rc || !rc.kelas) return out;
  rc.kelas.forEach(k=>{
    const m = new Map();
    k.baris.forEach(x=>{ if(x.hasil!==null && x.hasil!==undefined && isFinite(x.hasil)) m.set(tplNorm_(x.nama), x.hasil); });
    if(m.size) out.set(k.kelas, m);
  });
  return out;
}

// Sumatif baru dari menu Sumatif (hasil "Lihat hasil" di tab Sumatif): [{kelas, tp:[{no, nama, baris}]}]
function naSumMenu_(){
  const rc = (typeof _rdmRencana_!=='undefined' && _rdmRencana_) ? _rdmRencana_.sum : null;
  if(!rc || !rc.kelas) return [];
  return rc.kelas.map(k=> ({kelas: k.kelas, tp: k.tp.filter(t=> t.terisi)})).filter(k=> k.tp.length);
}
function naCocokKelas_(norm, kl){ return norm===tplNormKelas_(kl.nama) || norm===tplNormKelas_(kl.id); }

function naBaca_(){
  const menu = naSasMenu_(), menuSum = naSumMenu_();
  const berkas = [...naBerkas_('sum', true), ...naBerkas_('sas', true)];
  if(!berkas.length) throw new Error('Belum ada file ekspor nilai Sumatif untuk mapel ini. Pilih file RDM di bagian atas.');
  const kelas = {};
  for(const b of berkas){
    const d = b.data;
    const k = kelas[d.kelas] || (kelas[d.kelas] = {siswa: new Map(), tp: new Set()});
    d.sheets.forEach(sh=>{
      const sas = /^SAS/i.test(sh.nama), m = sh.nama.match(/^(?:SUM\s*)?(\d+)$/i);
      if((!sas && !m) || !sh.siswa.some(x=>x.nilai!==null)) return;
      const kunci = sas ? 'sas' : +m[1];
      if(!sas) k.tp.add(kunci);
      sh.siswa.forEach(x=>{
        const s = k.siswa.get(x.id) || {id: x.id, nama: x.nama, nilai: {}};
        k.siswa.set(x.id, s);
        if(x.nilai===null) return;
        if(x.nilai<0 || x.nilai>100) throw new Error(`${b.nama}: nilai ${x.nama} di luar 0-100.`);
        if(s.nilai[kunci]!==undefined && s.nilai[kunci]!==x.nilai)
          throw new Error(`Kelas ${naNamaKelas_(d.kelas)}: ${sas ? 'SAS' : 'TP '+kunci} punya dua nilai berbeda untuk ${x.nama}. Pakai satu file saja.`);
        s.nilai[kunci] = x.nilai;
      });
    });
  }
  const nama = Object.keys(kelas).sort();
  const tingkat = n=>{ const m = String(n).trim().match(/^(\d+|[IVXivx]+)/); return m ? m[1].toUpperCase() : String(n); };
  if(nama.length>2 || new Set(nama.map(tingkat)).size>1) throw new Error('Pilih file dari maksimal 2 kelas setingkat.');
  // Salinan nilai asli dari file ekspor (sebelum ditambah/ditimpa menu Sumatif/SAS), untuk Riwayat
  nama.forEach(n=>{
    const k = kelas[n];
    k.tpEks = [...k.tp].sort((a,b)=> a-b);
    k.siswa.forEach(s=>{ s.eks = Object.assign({}, s.nilai); });
  });
  const sasMenu = [];   // nama kelas yang SAS-nya diambil dari menu SAS
  const sumMenu = [];   // {kelas, tp:[no]}: TP baru yang diambil dari menu Sumatif
  nama.forEach(n=>{
    const k = kelas[n];
    if(!k.tp.size) throw new Error(`Kelas ${naNamaKelas_(n)}: belum ada file ekspor nilai Sumatif.`);
    // Sumatif baru dari menu Sumatif ditambahkan ke TP ekspor (kumulatif); nomor sama = menimpa
    const ms = menuSum.find(m=> naCocokKelas_(n, m.kelas));
    if(ms){
      const perNama = new Map([...k.siswa.values()].map(s=> [tplNorm_(s.nama), s]));
      const dipakai = [];
      ms.tp.forEach(t=>{
        let ada = false;
        t.baris.forEach(x=>{
          const s = perNama.get(tplNorm_(x.nama));
          if(!s) return;
          if(x.hasil===null || x.hasil===undefined || !isFinite(x.hasil)) return;
          s.nilai[t.no] = x.hasil; ada = true;
        });
        if(ada){ k.tp.add(t.no); dipakai.push(t.no); }
      });
      if(dipakai.length) sumMenu.push({kelas: naNamaKelas_(n), tp: dipakai.sort((a,b)=>a-b)});
    }
    // SAS baru dari menu SAS menggantikan SAS di file ekspor
    let peta = null;
    menu.forEach((m, kl)=>{ if(naCocokKelas_(n, kl)) peta = m; });
    if(peta){
      let ada = false;
      k.siswa.forEach(s=>{ const v = peta.get(tplNorm_(s.nama)); if(v!==undefined){ s.nilai.sas = v; ada = true; } });
      if(ada) sasMenu.push(naNamaKelas_(n));
    }
    k.siswa.forEach(s=>{
      const tp = [...k.tp].map(i=>s.nilai[i]);
      s.lengkap = s.nilai.sas!==undefined && tp.every(v=>v!==undefined);
      if(!s.lengkap) return;
      s.n = tp.length; s.jml = tp.reduce((a,b)=>a+b,0); s.sas = s.nilai.sas;
      s.na = (2*s.jml/s.n + s.sas)/3;
    });
  });
  return {kelas, nama, mapel: naMapelNorm_(), sasMenu, sumMenu};
}

// ---------- Hitungan (tidak berubah) ----------
// Hitung TP tambahan dan/atau SAS baru; mengembalikan jumlah TP baru (k, 0 = TP dimatikan)
function naRencana_(data, bawah, atas, maksK, pakaiTP, pakaiSAS){
  const semua = data.nama.flatMap(n=> [...data.kelas[n].siswa.values()].filter(s=>s.lengkap));
  if(!semua.length) throw new Error('Belum ada siswa dengan nilai lengkap.');
  const min = Math.min(...semua.map(s=>s.na)), max = Math.max(...semua.map(s=>s.na));
  const lo = Math.max(bawah, min), hi = Math.max(atas, max, lo);
  semua.forEach(s=>{
    s.target = max>min ? lo + (s.na-min)/(max-min)*(hi-lo) : lo;
  });
  const nilaiTP = (s,t,k)=> ((s.n+k)*(3*t - s.sas)/2 - s.jml)/k;   // nilai TP agar nilai akhir = t
  const puncak = (s,k)=> (2*(s.jml+100*k)/(s.n+k) + s.sas)/3;      // nilai akhir bila TP baru 100
  // Jumlah TP = paling sedikit yang membuat semua siswa (yang mungkin) mencapai batas bawah
  const bisa = semua.filter(s=> puncak(s,maksK)>=lo);
  let k = pakaiTP ? 1 : 0;
  while(pakaiTP && k<maksK && !bisa.every(s=> Math.max(s.na, puncak(s,k))>=lo)) k++;
  // Target yang mustahil diturunkan, tanpa membalik urutan nilai akhir
  let plafon = Infinity;
  [...semua].sort((a,b)=> b.na-a.na).forEach(s=>{
    plafon = Math.min(plafon, s.target, Math.max(s.na, puncak(s,k)));
    s.target = Math.max(s.na, plafon);
  });
  semua.forEach(s=>{
    s.tpBaru = k ? Math.max(0, Math.min(100, Math.ceil(nilaiTP(s,s.target,k) - 1e-9))) : 0;
    const rata = (s.jml + k*s.tpBaru)/(s.n+k);
    s.sasBaru = s.sas;
    if(pakaiSAS && Math.round((2*rata + s.sas)/3)<bawah)
      s.sasBaru = Math.min(100, Math.max(s.sas, Math.ceil(3*bawah - 2*rata - 1e-9)));
    s.naBaru = (2*rata + s.sasBaru)/3;
  });
  return k;
}

// ---------- Tampilan hasil ----------
function naTabel_(data, batas, k, sas){
  const baru = k>0 || sas;
  const f = v=> Math.round(v*10)/10;
  const tanda = v=> Math.round(v)<batas ? `<td class="bad"><strong>⚠️ ${Math.round(v)}</strong></td>` : `<td class="ok">${Math.round(v)}</td>`;
  return data.nama.map(n=>{
    const a = [...data.kelas[n].siswa.values()];
    const kurang = a.filter(s=> s.lengkap && Math.round(baru ? s.naBaru : s.na)<batas).length;
    const belum = a.filter(s=>!s.lengkap).length;
    return `<h4 style="margin:12px 0 4px;">Kelas ${escapeHtml(naNamaKelas_(n))}: ${kurang} siswa di bawah ${batas}${belum ? `, ${belum} nilai belum lengkap` : ''}</h4>
      <div class="table-wrap"><table><thead><tr><th>Nama</th><th>Sumatif</th><th>SAS</th><th>Nilai Akhir</th>${k ? '<th>TP baru</th>' : ''}${sas ? '<th>SAS baru</th>' : ''}${baru ? '<th>Akhir baru</th>' : ''}</tr></thead><tbody>${a.map(s=> s.lengkap
        ? `<tr><td class="nama">${escapeHtml(s.nama)}</td><td>${f(s.jml/s.n)}</td><td>${s.sas}</td>${tanda(s.na)}${k ? `<td>${s.tpBaru}</td>` : ''}${sas ? `<td>${s.sasBaru!==s.sas ? `<strong>${s.sasBaru}</strong>` : s.sas}</td>` : ''}${baru ? tanda(s.naBaru) : ''}</tr>`
        : `<tr><td class="nama">${escapeHtml(s.nama)}</td><td class="bad" colspan="${3 + (k?1:0) + (sas?1:0) + (baru?1:0)}">⚠️ belum lengkap, tidak dihitung</td></tr>`).join('')}</tbody></table></div>`;
  }).join('');
}

function naRingkas_(data, kkm, k, sas){
  let naik = 0, kurang = 0, total = 0;
  data.nama.forEach(n=> data.kelas[n].siswa.forEach(s=>{
    if(!s.lengkap) return;
    total++;
    if(s.sasBaru!==s.sas) naik++;
    if(Math.round(s.naBaru)<kkm) kurang++;
  }));
  const bagian = [];
  if(k) bagian.push(`${k} TP baru`);
  if(sas) bagian.push(`SAS naik untuk ${naik} siswa`);
  return `<div class="${kurang ? 'bad' : 'ok'}"><strong>${bagian.join(', ')}. ${kurang ? `${kurang} dari ${total} siswa masih di bawah ${kkm}.` : `Semua ${total} siswa sudah ${kkm} ke atas.`}</strong> Cek tabel, lalu tekan "Unduh file hasil".</div>`;
}

function naAngka_(id, a, b){
  const el = rdmEl_(id), v = Number(el.value);
  if(el.value==='' || !(v>=a && v<=b)) throw new Error(`Isian "${el.dataset.label}" harus ${a} sampai ${b}.`);
  return v;
}

async function naPratinjau_(){
  naPlan_ = null; rdmEl_('naBuat').disabled = true; rdmEl_('naUnduh').innerHTML = '';
  const hasil = rdmEl_('naHasil');
  if(!naMapelNorm_()) throw new Error('Pilih mapel dulu.');
  hasil.textContent = 'Memproses…';
  const data = naBaca_(), kkm = naAngka_('naKKM',0,100);
  const catatSas = data.sasMenu.length
    ? `<div class="rdm-catatan">Kolom SAS memakai nilai baru dari menu SAS (kelas ${escapeHtml(data.sasMenu.join(', '))}).</div>`
    : '<div class="rdm-catatan">Kolom SAS memakai nilai dari file ekspor SAS (belum ada hasil dari menu SAS).</div>';
  const tpTeks = a=> a.length>1 ? `TP ${a[0]}–${a[a.length-1]}` : `TP ${a[0]}`;
  const catatSum = data.sumMenu.length
    ? `<div class="rdm-catatan">Kolom Sumatif = rata-rata TP dari file ekspor + TP baru dari menu Sumatif (${escapeHtml(data.sumMenu.map(x=> `${x.kelas}: ${tpTeks(x.tp)}`).join('; '))}).</div>`
    : '<div class="rdm-catatan">Kolom Sumatif memakai TP dari file ekspor saja (belum ada hasil "Lihat hasil" di menu Sumatif).</div>';
  const pakaiTP = rdmEl_('naPakaiTP').checked, pakaiSAS = rdmEl_('naPakaiSAS').checked;
  if(!pakaiTP && !pakaiSAS){ hasil.innerHTML = catatSum + catatSas + naTabel_(data, kkm, 0, false); return; }
  const atas = pakaiTP ? naAngka_('naAtas',kkm,100) : kkm;
  const maks = pakaiTP ? Math.round(naAngka_('naMaks',1,10)) : 0;
  const k = naRencana_(data, kkm, atas, maks, pakaiTP, pakaiSAS);
  naPlan_ = {data, kkm, k, pakaiSAS};
  hasil.innerHTML = naRingkas_(data, kkm, k, pakaiSAS) + catatSum + catatSas + naTabel_(data, kkm, k, pakaiSAS);
  rdmEl_('naBuat').disabled = false;
}

// ---------- Tulis ke template yang sudah ada ----------
async function naUnduh_(){
  if(!naPlan_) throw new Error('Tekan "Lihat nilai" dulu untuk melihat hasilnya.');
  const {data, kkm, k} = naPlan_;
  const materi = rdmEl_('naMateri').value.trim();
  const siap = [];
  // Siapkan semua kelas dulu, baru sajikan unduhan, supaya tidak ada hasil setengah jadi
  for(const n of (k ? data.nama : [])){
    const b = naBerkas_('sum', false).find(x=> x.data.kelas===n);
    if(!b) throw new Error(`Template Sumatif kosong untuk kelas ${naNamaKelas_(n)} belum dipilih (mapel harus sama).`);
    const d = await rdmBaca_(b.file), w = rdmPenulis_(d), mulai = Math.max(...data.kelas[n].tp) + 1;
    // TP baru dari menu Sumatif ikut ditulis ke file ini (satu file berisi TP menu + TP tambahan)
    const ms = naSumMenu_().find(m=> naCocokKelas_(n, m.kelas));
    if(ms) ms.tp.forEach(t=>{
      const sh = d.sheets.find(s=> new RegExp('^SUM\\s*'+t.no+'$','i').test(s.nama));
      if(!sh) throw new Error(`Template kelas ${naNamaKelas_(n)} tidak punya sheet SUM ${t.no}.`);
      let xml = rdmSet_(rdmSet_(sh.xml, 'B2', t.no), 'B5', kkm);
      const i = _rdmRencana_.sum.kelas.find(x=> x.kelas===ms.kelas).tp.indexOf(t);
      const teksMateri = ((typeof _rdmTP_!=='undefined' && _rdmTP_[i] ? _rdmTP_[i].materi : '') || rdmMateriBawaan_(t.no) || '').trim();
      if(teksMateri) xml = rdmSet_(xml, 'B3', w.teks(teksMateri), 's');
      t.baris.forEach(x=>{ if(x.hasil!==null && x.hasil!==undefined) xml = rdmSet_(xml, 'F'+x.b, x.hasil); });
      d.zip.file(sh.path, xml, {createFolders:false});
    });
    for(let no=mulai; no<mulai+k; no++){
      const sh = d.sheets.find(s=> new RegExp('^SUM\\s*'+no+'$','i').test(s.nama));
      if(!sh) throw new Error(`Template kelas ${naNamaKelas_(n)} tidak punya sheet SUM ${no}.`);
      if(sh.siswa.some(x=>x.nilai!==null)) throw new Error(`Sheet SUM ${no} kelas ${naNamaKelas_(n)} sudah terisi. Pakai template kosong.`);
      let xml = rdmSet_(rdmSet_(sh.xml, 'B2', no), 'B5', kkm);
      const teksMateri = materi || (rdmMateriBawaan_(no) || '').trim();
      if(teksMateri) xml = rdmSet_(xml, 'B3', w.teks(teksMateri), 's');
      sh.siswa.forEach(x=>{ const s = data.kelas[n].siswa.get(x.id); if(s && s.lengkap) xml = rdmSet_(xml, 'F'+x.baris, s.tpBaru); });
      d.zip.file(sh.path, xml, {createFolders:false});
    }
    siap.push({nama: b.nama, blob: await w.blob()});
  }
  // SAS: hanya kelas yang ada perubahannya; semua nilai SAS ditulis agar tidak ada yang kosong.
  // Template SAS dipakai bila ada; bila tidak, salinan file ekspor SAS yang diisi ulang.
  // Nama file TIDAK diubah: RDM tidak mengenali file dengan nama lain.
  // Bagian atas (sel B2, gabungan B2:C2) diisi nama sheet, mis. "SAS 1", seperti pilihan dropdown di template.
  const ubah = data.nama.filter(n=> [...data.kelas[n].siswa.values()].some(s=> s.lengkap && s.sasBaru!==s.sas));
  for(const n of ubah){
    const b = naBerkas_('sas', false).find(x=> x.data.kelas===n) || naBerkas_('sas', true).find(x=> x.data.kelas===n);
    if(!b) throw new Error(`File SAS untuk kelas ${naNamaKelas_(n)} belum dipilih (mapel harus sama).`);
    const d = await rdmBaca_(b.file), w = rdmPenulis_(d), sh = d.sheets.find(s=> /^SAS/i.test(s.nama));
    if(!sh) throw new Error(`File SAS kelas ${naNamaKelas_(n)} tidak punya sheet SAS.`);
    let xml = sh.xml;
    xml = rdmSet_(xml, 'B2', w.teks(String(sh.nama).trim() || 'SAS 1'), 's');
    sh.siswa.forEach(x=>{
      const s = data.kelas[n].siswa.get(x.id);
      const v = s && (s.lengkap ? s.sasBaru : s.nilai.sas);
      if(v!==undefined) xml = rdmSet_(xml, 'F'+x.baris, v);
    });
    d.zip.file(sh.path, xml, {createFolders:false});
    siap.push({nama: b.nama, blob: await w.blob()});
  }
  // Riwayat: rapor akhir asli (hanya dari ekspor) dan hasil perubahannya. Sekali per "Lihat nilai".
  if(!naPlan_.tersimpan && typeof rrSimpan_==='function'){ naRiwayat_(naPlan_); naPlan_.tersimpan = true; }
  if(!siap.length) throw new Error('Tidak ada file yang perlu dibuat: semua siswa sudah mencapai batas minimal. Nilainya tetap dicatat di tab Riwayat.');
  rdmUnduhan_(rdmEl_('naUnduh'), siap);
}

// ---------- Riwayat (riwayat-rdm.js) ----------
// Kolom: semua TP (ekspor + menu Sumatif), TP tambahan, rata Sumatif, SAS, Nilai Akhir.
// "Asli" = hanya dari file ekspor; "baru" = yang dipakai/dihasilkan di sini.
function naRiwayat_(plan){
  const {data, kkm, k, pakaiSAS} = plan;
  const mapel = rdmEl_('rdmMapel').value;
  data.nama.forEach(n=>{
    const kl = data.kelas[n], tp = [...kl.tp].sort((a,b)=> a-b);
    const mulai = Math.max(...kl.tp) + 1, tambah = Array.from({length: k}, (_, i)=> mulai + i);
    const kolom = [...tp.map(no=> 'TP '+no), ...tambah.map(no=> 'TP '+no+' (tambahan)'), 'Rata Sumatif', 'SAS', 'Nilai Akhir'];
    let naik = 0;
    const baris = [...kl.siswa.values()].map(s=>{
      const eks = s.eks || {};
      const rA = rrRata_(kl.tpEks.map(no=> eks[no]));
      const naA = (rA!==null && rrAda_(eks.sas)) ? Math.round((2*rA + eks.sas)/3) : null;
      const asli = [...tp.map(no=> eks[no]), ...tambah.map(()=> null), rrBulat_(rA, 1), eks.sas, naA];
      let baru;
      if(s.lengkap){
        const rata = (s.jml + k*s.tpBaru)/(s.n + k);
        if(s.sasBaru!==s.sas) naik++;
        baru = [...tp.map(no=> s.nilai[no]), ...tambah.map(()=> s.tpBaru), rrBulat_(rata, 1), s.sasBaru, Math.round(s.naBaru)];
      }else{
        baru = [...tp.map(no=> s.nilai[no]), ...tambah.map(()=> null), null, s.nilai.sas, null];
      }
      return {nama: s.nama, asli, baru};
    });
    const nm = naNamaKelas_(n), ket = [`Batas minimal ${kkm}`];
    const sm = (data.sumMenu||[]).find(x=> x.kelas===nm);
    if(sm) ket.push(`TP ${sm.tp.join(', ')} dari menu Sumatif`);
    if((data.sasMenu||[]).includes(nm)) ket.push('SAS dari menu SAS');
    if(k) ket.push(`${k} TP tambahan`);
    if(pakaiSAS) ket.push(`SAS dinaikkan untuk ${naik} siswa`);
    rrSimpan_('na', mapel, nm, kolom, baris, ket.join(', ') + '. Nilai asli = hanya dari file ekspor.');
  });
  rrSelesai_(data.nama.length);
}

// ---------- Status berkas & penyegaran tab ----------
function naSyarat_(){
  const pakaiTP = rdmEl_('naPakaiTP').checked, pakaiSAS = rdmEl_('naPakaiSAS').checked;
  const adaMenu = naSasMenu_().size > 0;
  const d = [
    {teks:'Ekspor nilai Sumatif', ada: naBerkas_('sum', true).length>0, wajib:true},
    {teks:'Sumatif baru dari menu Sumatif', ada: naSumMenu_().length>0, wajib:false},
    {teks:'SAS baru dari menu SAS', ada: adaMenu, wajib:false}
  ];
  d.push({teks:'Ekspor nilai SAS', ada: naBerkas_('sas', true).length>0, wajib: !adaMenu});
  if(pakaiTP) d.push({teks:'Template Sumatif kosong', ada: naBerkas_('sum', false).length>0, wajib:true});
  if(pakaiSAS) d.push({teks:'Template SAS', ada: naBerkas_('sas', false).length>0, wajib:false});
  rdmSyarat_(rdmEl_('naSyarat'), d);
}

function naBasi_(){
  naPlan_ = null;
  const b = rdmEl_('naBuat'); if(b) b.disabled = true;
  ['naHasil','naUnduh'].forEach(id=>{ const e = rdmEl_(id); if(e) e.innerHTML = ''; });
}

// Dipanggil template-rdm.js saat daftar file, kelas/mapel, atau tab berubah
function naSegarkan_(){
  if(!rdmEl_('rdmPanelNA')) return;
  if(!rdmEl_('naHitung')) naPasang_();
  naBasi_(); naSyarat_();
}

function naPasang_(){
  const angka = (id, label, v)=> `<div class="field"><label for="${id}">${label}</label><input type="number" id="${id}" data-label="${label}" value="${v}"></div>`;
  rdmEl_('rdmPanelNA').innerHTML = `<h3>Nilai Akhir (Sumatif 2 : SAS 1)</h3>
    <div class="sub">Memakai file RDM yang sudah dipilih di atas: ekspor nilai Sumatif (dan SAS bila belum ada hasil di menu SAS). Bila di tab Sumatif sudah ditekan "Lihat hasil", TP baru dari sana ikut dihitung bersama TP ekspor (kumulatif). Bila di tab SAS sudah ditekan "Lihat hasil", nilai SAS baru dari sana yang dipakai. Template kosong hanya perlu untuk TP baru. Template asli diisi, tidak dibuat ulang.</div>
    <div class="rdm-syarat" id="naSyarat"></div>
    <div class="row">${angka('naKKM','Batas minimal (ditandai & target)',70)}</div>
    <h4 style="margin:14px 0 4px;">Fitur tambahan</h4>
    <label style="display:block;padding:6px 0;"><input type="checkbox" id="naPakaiTP" checked> TP tambahan otomatis</label>
    <label style="display:block;padding:6px 0;"><input type="checkbox" id="naPakaiSAS"> Ubah SAS bila TP belum cukup</label>
    <div id="naBagTP"><div class="row">${angka('naAtas','Batas atas',98)}${angka('naMaks','Maksimal TP baru',5)}</div>
      <div class="field"><label for="naMateri">Materi TP tambahan (kosong = ikut daftar materi)</label><textarea id="naMateri" rows="2" maxlength="300"></textarea></div></div>
    <div class="rdm-tombol"><button type="button" class="btn secondary" id="naHitung">Lihat nilai</button>
    <button type="button" class="btn" id="naBuat" disabled>Unduh file hasil</button></div>
    <small class="rdm-petunjuk">Tekan "Lihat nilai" dulu. "Unduh file hasil" aktif setelah hasilnya tampil.</small>
    <div data-rdm-hasil id="naHasil"></div>
    <div data-rdm-hasil id="naUnduh"></div>`;
  // Isian diingat di perangkat
  ['naKKM','naAtas','naMaks','naMateri'].forEach(id=>{
    const el = rdmEl_(id), simpan = lsGet_(id);
    if(simpan!==null && simpan!==undefined) el.value = simpan;
    el.addEventListener('change', ()=> lsSet_(id, el.value));
  });
  [['naPakaiTP','naBagTP'],['naPakaiSAS',null]].forEach(([id,bag])=>{
    const cek = rdmEl_(id), simpan = lsGet_(id);
    if(simpan!==null && simpan!==undefined) cek.checked = simpan==='1';
    const tampil = ()=>{ if(bag) rdmEl_(bag).style.display = cek.checked ? '' : 'none'; };
    cek.addEventListener('change', ()=>{ lsSet_(id, cek.checked ? '1' : '0'); tampil(); naBasi_(); naSyarat_(); });
    tampil();
  });
  // Isian yang memengaruhi hitungan: pratinjau lama dibuang, tombol unduh mati
  ['naKKM','naAtas','naMaks','naMateri'].forEach(id=>{
    rdmEl_(id).addEventListener('change', naBasi_);
    if(rdmEl_(id).type==='number') rdmEl_(id).addEventListener('input', naBasi_);
  });
  [['naHitung', naPratinjau_],['naBuat', naUnduh_]].forEach(([id,fn])=> rdmEl_(id).addEventListener('click', async e=>{
    const tombol = e.currentTarget;
    tombol.disabled = true;
    try{ await fn(); }
    catch(err){ logWarn_('Nilai akhir RDM gagal:', err); rdmEl_('naHasil').innerHTML = `<div class="bad">${escapeHtml(err.message||'Gagal memproses file.')}</div>`; if(fn===naPratinjau_) naPlan_ = null; }
    finally{ tombol.disabled = fn===naUnduh_ ? !naPlan_ : false; }
  }));
}

// Bila template-rdm.js sudah dimuat, pasang sekarang; bila belum, naSegarkan_ dipanggil olehnya
if(typeof rdmEl_==='function' && rdmEl_('rdmPanelNA')) naSegarkan_();
