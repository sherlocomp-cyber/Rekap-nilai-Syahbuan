const NAMA_3A = PETA_NAMA_V2['3A'].map(p=>p[1]);
const NAMA_3B = PETA_NAMA_V2['3B'].map(p=>p[1]);
const NAMA_4A = PETA_NAMA_V2['4A'].map(p=>p[1]);
const NAMA_4B = PETA_NAMA_V2['4B'].map(p=>p[1]);

function defaultDB(){
  return {
    mapelList: ["Bahasa Arab","Akidah Akhlak","Fikih","Qur'an Hadits"],
    // Setiap siswa punya "id" permanen (dibuat sekali, tidak pernah berubah
    // walau namanya diedit) SELAIN "nama" (yang boleh diedit bebas). "id"
    // inilah yang dipakai untuk mencocokkan siswa yang sama saat data dari
    // beberapa perangkat digabung (sinkron Firebase) — lihat mergeDeep_,
    // yang secara otomatis memakai field "id" sebagai kunci penggabungan
    // kalau field itu ada, jadi TIDAK bergantung lagi pada nama yang harus
    // persis sama sampai ke spasi. Ini memperbaiki akar masalah "siswa
    // beranak/duplikat" yang sebelumnya hanya ditambal lewat pencocokan
    // nama (lihat bersihkanNamaSiswa_, perbaikiDuplikatSiswaAkibatMerge).
    kelasList: [
      {id:"3A", nama:"3A", kelompok:"3", siswa: PETA_NAMA_V2['3A'].map(p=>({id:hashIdTetap_('3A|'+p[0].toLowerCase()), nama:bersihkanNamaSiswa_(p[1])}))},
      {id:"3B", nama:"3B", kelompok:"3", siswa: PETA_NAMA_V2['3B'].map(p=>({id:hashIdTetap_('3B|'+p[0].toLowerCase()), nama:bersihkanNamaSiswa_(p[1])}))},
      {id:"4A", nama:"4A", kelompok:"4", siswa: PETA_NAMA_V2['4A'].map(p=>({id:hashIdTetap_('4A|'+p[0].toLowerCase()), nama:bersihkanNamaSiswa_(p[1])}))},
      {id:"4B", nama:"4B", kelompok:"4", siswa: PETA_NAMA_V2['4B'].map(p=>({id:hashIdTetap_('4B|'+p[0].toLowerCase()), nama:bersihkanNamaSiswa_(p[1])}))}
    ],
    raporKonfigJson: '', // pengaturan Rapor Ringkas kustom (JSON string, disimpan utuh)
    materiTPJson: '',    // daftar materi per TP untuk isi template Excel (JSON string: "mapel||kelompok" -> [materi TP1, TP2, ...])
    ujianList: [{id: UJIAN_DEFAULT_ID, nama: UJIAN_DEFAULT_NAMA}], // daftar ujian [{id,nama}]
    utsLain: {},   // idUjian (selain default) -> {"mapel||kelas": data UTS, sama seperti uts}
    uts: {},       // key "mapel||kelas" -> {batasBawah,batasAtas,jumlahTP,maksBagian,siswa:[{nama,a,b,c,tp:[]}]}
    kunciJawaban: {}, // "mapel||kelompok" -> {jumlahSoal, jawaban:[ 'A'|'B'|'C'|'D'|'BONUS'|null, ... ]} (kelompok = tingkat kelas, mis. "3" utk 3A&3B, "4" utk 4A&4B)
    // "kelompok" pada tugas = kode kelas paralel (mis. "3" berarti berlaku utk semua kelas
    // yang kelompok-nya "3", misal 3A & 3B), BUKAN id kelas satuan.
    tugas: [],     // [{id,mapel,kelompok,tp,nama,nilaiMaks,keterangan,tanggal,jenis,skalaMax,checklistNilai,checklistNilaiTidak,predikatBawah,predikatAtas,jumlahSoal,pilihanNilai}]
    nilaiHarian: {}, // tugasId -> { namaSiswa: rawValue }
    hnKolomConfig: {}, // "mapel||kelasId" -> [tugasId,...]
    namaSekolah: '',
    namaGuru: '',
    headerCatatanPdf: '',
    footerCatatanPdf: '',
    // Penanda ("tombstone") tugas yang sudah dihapus: id -> waktu hapus (ms).
    // Dipakai SEMATA-MATA supaya penggabungan data saat sinkron (lihat
    // mergeDeep_ & pushToFirebase) tidak menghidupkan lagi tugas yang baru
    // saja dihapus pengguna. Tanpa ini, mergeDeep_ untuk larik ber-id hanya
    // MENGGABUNGKAN (union) — tugas yang masih ada di server tapi sudah
    // dihapus di perangkat ini akan selalu "menang" dan muncul lagi setiap
    // kali sinkron berjalan (±45 detik / beberapa detik setelah edit).
    tugasTombstone: {},
    // Tombstone umum untuk mapel/kelas/siswa/kunci uts & hnKolomConfig: "jenis:kunci" -> waktu hapus (+)
    // atau waktu dihidupkan kembali (-). Mencegah data yang sengaja dihapus hidup lagi saat sinkron.
    tombstone: {},
    // Riwayat nilai hasil Isi Template RDM (fitur/riwayat-rdm.js): id -> entri (tidak diubah setelah dibuat)
    riwayatRdm: {},
    updatedAt: 0
  };
}

// Harus dideklarasikan SEBELUM loadDB()/saveDB() pertama dipanggil (menghindari TDZ -> script berhenti, layar kosong).
const SIMPAN_DEBOUNCE_MS = 350;
let simpanTimer_ = null;
let simpanMenunggu_ = false;
let sinkronTerakhir_ = null; // waktu (ms) sinkron Firebase terakhir yang sukses, hanya untuk tampilan
let DB = loadDB();
// Jangan simpan apa pun kalau pemuatan data tadi gagal sementara (lihat
// DB_GAGAL_BACA_SEMENTARA) — DB saat ini hanyalah data kosong sebagai
// pengganti darurat di memori, MENYIMPANnya sekarang akan menimpa data asli
// yang sebenarnya masih ada di localStorage.
if(!DB_GAGAL_BACA_SEMENTARA){
  saveDB(false, false); // simpan hasil migrasi struktural (jika ada) tanpa menyentuh jam terakhir ubah
  if(window._namaSiswaDibersihkanLog && window._namaSiswaDibersihkanLog.length){
    const daftar = window._namaSiswaDibersihkanLog.map(x=> `• ${x.kelas}: "${x.lama}" → "${x.baru}"`).join('\n');
    setTimeout(()=>{
      alertDialog('ℹ️ Beberapa nama siswa mengandung karakter yang TIDAK BOLEH dipakai Firebase (titik/garis miring/dll), sehingga membuat penyimpanan ke Firebase gagal. Nama berikut sudah dirapikan otomatis (nilai yang sudah ada TETAP AMAN, hanya dipindahkan ke nama baru):\n\n' + daftar);
    }, 400);
    window._namaSiswaDibersihkanLog = null;
  }
  if(window._duplikatSiswaDigabungLog && window._duplikatSiswaDigabungLog.length){
    const jumlahSiswaBeda = new Set(window._duplikatSiswaDigabungLog.map(x=>x.ke)).size;
    setTimeout(()=>{
      alertDialog('⚠️ Ditemukan '+window._duplikatSiswaDigabungLog.length+' entri siswa "kembar" (duplikat) di '+jumlahSiswaBeda+' nama, akibat bug sinkron Firebase sebelumnya. Semua duplikat sudah digabungkan kembali ke satu entri per siswa, dan nilai yang sempat tersimpan di salinan duplikat sudah dipindahkan supaya tidak hilang.\n\nSilakan periksa sekali lagi daftar siswa & nilai di tab Nilai Harian / Rekap per Mapel untuk memastikan semua sudah benar.');
    }, 900);
    window._duplikatSiswaDigabungLog = null;
  }
}

// Data disimpan terkompresi (prefix "LZ1:") supaya muat lebih banyak sebelum
// kena batas localStorage (~5-10 MB per browser). Data lama yang masih polos
// JSON (belum ada prefix, tersimpan sebelum fitur ini ada) tetap bisa dibaca.
function tulisKeLocalStorage_(key, rawString){
  if(window.LZString){
    try{
      localStorage.setItem(key, 'LZ1:' + LZString.compressToUTF16(rawString));
      return;
    }catch(e){ logWarn_('Gagal simpan terkompresi, coba tanpa kompresi:', e); }
  }
  localStorage.setItem(key, rawString); // fallback: LZString gagal dimuat / gagal kompres
}
// PENTING (jaring pengaman data): kalau prefix "LZ1:" ada tapi pustaka
// kompresi (LZString, dimuat dari CDN) belum siap — biasanya karena koneksi
// internet lambat/putus saat membuka aplikasi — LEMPAR error bertanda khusus
// (bukan error biasa). loadDB() di bawah membedakan error ini dari data yang
// betul-betul rusak, supaya TIDAK pernah keliru menganggap "data hilang" lalu
// menimpanya dengan data kosong. Data asli di localStorage tidak pernah
// disentuh oleh fungsi ini — hanya proses BACA yang gagal sementara.
function bacaDariLocalStorage_(key){
  const raw = localStorage.getItem(key);
  if(raw === null) return null;
  if(raw.startsWith('LZ1:')){
    if(!window.LZString){
      const err = new Error('Pustaka kompresi belum termuat (cek koneksi internet), coba muat ulang halaman.');
      err.kodeLzBelumSiap = true;
      throw err;
    }
    const hasil = LZString.decompressFromUTF16(raw.slice(4));
    if(hasil === null || hasil === undefined) throw new Error('Data terkompresi rusak/tidak terbaca.');
    return hasil;
  }
  return raw; // format lama: JSON polos tanpa kompresi
}

function loadDB(){
  let rawMentah_ = null;
  try{
    const raw = bacaDariLocalStorage_(STORAGE_KEY);
    rawMentah_ = raw;
    if(!raw){ const d = defaultDB(); migrateKelasKelompok(d); migrateKunciJawabanKelompok(d); migrasiNamaSiswaTidakValid(d); perbaikiDuplikatSiswaAkibatMerge(d); bersihkanDuplikatDiDataUts_(d); migrasiSiswaKeId_(d); migrasiDaftarNamaV2_(d); return d; }
    const parsed = JSON.parse(raw);
    const def = defaultDB();
    const merged = Object.assign(def, parsed);
    migrateKelasKelompok(merged);
    migrateKunciJawabanKelompok(merged);
    migrasiNamaSiswaTidakValid(merged);
    perbaikiDuplikatSiswaAkibatMerge(merged);
    bersihkanDuplikatDiDataUts_(merged);
    migrasiSiswaKeId_(merged); migrasiDaftarNamaV2_(merged);
    return merged;
  }catch(e){
    logWarn_('Gagal memuat data, memakai data awal.', e);
    // Data ada tapi tidak bisa di-parse (rusak): simpan salinan mentahnya supaya tidak hilang saat DB baru ditulis.
    if(rawMentah_ && !(e && e.kodeLzBelumSiap)) lsSet_(STORAGE_KEY + '_corruptBackup', rawMentah_);
    if(e && e.kodeLzBelumSiap){
      // JANGAN anggap data hilang: data ASLI masih utuh di localStorage,
      // hanya belum bisa dibaca saat ini. Tandai supaya kode lain tahu untuk
      // tidak menimpa apa pun, lalu tampilkan peringatan yang jelas ke
      // pengguna supaya tidak panik / tidak mengira data benar-benar hilang.
      DB_GAGAL_BACA_SEMENTARA = true;
      setTimeout(()=>{
        alertDialog('⚠️ Data tersimpan di perangkat ini BELUM BISA dibaca karena pustaka kompresi gagal dimuat (biasanya karena koneksi internet lambat/terputus saat membuka aplikasi).\n\nData Anda TIDAK hilang. JANGAN mengisi ulang data secara manual.\n\nSilakan: 1) pastikan internet tersambung, lalu 2) muat ulang (refresh) halaman ini.');
      }, 300);
    }
    const d = defaultDB();
    migrateKelasKelompok(d);
    migrateKunciJawabanKelompok(d);
    migrasiNamaSiswaTidakValid(d);
    perbaikiDuplikatSiswaAkibatMerge(d);
    bersihkanDuplikatDiDataUts_(d);
    migrasiSiswaKeId_(d); migrasiDaftarNamaV2_(d);
    return d;
  }
}

// Data lama (sebelum fitur "kelompok paralel" ada) belum punya field
// kelompok per kelas, sehingga tiap kelas dianggap kelompoknya sendiri.
// Fungsi ini menebak kelompok dari angka di depan nama kelas
// (mis. "3A"/"3B" -> kelompok "3"), supaya tugas otomatis tergabung.
function migrateKelasKelompok(db){
  (db.kelasList||[]).forEach(k=>{
    if(!k.kelompok || !String(k.kelompok).trim()){
      const m = /^(\d+)/.exec(k.nama||'');
      k.kelompok = m ? m[1] : k.nama;
    }
  });
}

// Kunci Jawaban dulu disimpan per-MAPEL SAJA (satu kunci berlaku untuk semua
// kelas/tingkat sekaligus). Sekarang disimpan per-mapel + per-kelompok
// (tingkat kelas), supaya kelas 3 (3A & 3B) dan kelas 4 (4A & 4B) bisa punya
// kunci soal yang berbeda meskipun nama mapelnya sama (mis. "Bahasa Arab").
// Migrasi ini menyalin data lama (key = nama mapel saja) ke format baru
// (key = "mapel||kelompok") untuk SETIAP kelompok yang ada saat ini, supaya
// kunci yang sudah pernah diisi tidak hilang — silakan disesuaikan lagi per
// kelompok kalau memang soal ujiannya berbeda per tingkat.
function migrateKunciJawabanKelompok(db){
  if(!db.kunciJawaban || typeof db.kunciJawaban !== 'object'){ db.kunciJawaban = {}; return; }
  const kelompokIds = (db.kelasList||[]).map(k=>k.kelompok).filter((v,i,a)=> v && a.indexOf(v)===i);
  const hasil = {};
  Object.keys(db.kunciJawaban).forEach(key=>{
    const val = db.kunciJawaban[key];
    if(key.indexOf('||') !== -1){
      // sudah format baru ("mapel||kelompok"), biarkan apa adanya
      hasil[key] = val;
    } else if(kelompokIds.length){
      // format lama (nama mapel saja) -> salin ke tiap kelompok yang ada,
      // masing-masing sebagai SALINAN terpisah supaya tidak saling menimpa
      kelompokIds.forEach(g=>{
        const newKey = key + '||' + g;
        if(!hasil[newKey]) hasil[newKey] = JSON.parse(JSON.stringify(val));
      });
    }
  });
  db.kunciJawaban = hasil;
}

// Penyimpanan ke localStorage di-debounce: JSON.stringify + kompresi LZ seluruh DB cukup berat,
// jadi rentetan edit (mis. mengetik nilai) digabung jadi satu tulis. Penanda "ada perubahan"
// (updatedAt, EDIT_SEQ, pending) tetap diset SEGERA. Tulis tertunda DIJAMIN dikirim saat tab
// disembunyikan/ditutup (lihat flushSaveDB_). Set SIMPAN_DEBOUNCE_MS = 0 untuk kembali ke tulis langsung.
// (deklarasi SIMPAN_DEBOUNCE_MS, simpanTimer_, simpanMenunggu_, sinkronTerakhir_ ada di atas `let DB = loadDB()`)

// Indikator header: simpan otomatis + status online/sinkron. Murni tampilan, tidak menyentuh data.
function perbaruiStatusHeader_(){
  const box = document.getElementById('headerSyncStatus');
  if(!box) return;
  const txt = box.querySelector('span:last-child');
  if(!txt) return;
  let state = 'ok', msg = 'Tersimpan di perangkat';
  try{
    const banner = document.getElementById('saveErrorBanner');
    const punyaSync = !!(SYNC && SYNC.url);
    if(banner && banner.style.display === 'block'){ state = 'error'; msg = 'Gagal menyimpan di perangkat'; }
    else if(!navigator.onLine){
      state = 'offline';
      msg = (adaPerubahanBelumTerkirim && punyaSync) ? 'Offline • perubahan menunggu dikirim' : 'Offline • tersimpan di perangkat';
    }
    else if(simpanMenunggu_){ state = 'saving'; msg = 'Menyimpan…'; }
    else if(punyaSync && adaPerubahanBelumTerkirim){ state = 'pending'; msg = 'Tersimpan • menunggu sinkron'; }
    else if(punyaSync){
      msg = 'Tersimpan • tersinkron' + (sinkronTerakhir_ ? ' ' + new Date(sinkronTerakhir_).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}) : '');
    }
  }catch(e){ /* variabel belum siap saat awal muat: pakai teks bawaan */ }
  box.dataset.state = state;
  if(txt.textContent !== msg) txt.textContent = msg;
}
window.addEventListener('online', perbaruiStatusHeader_);
window.addEventListener('offline', perbaruiStatusHeader_);

function saveDB(triggerSync, touchTimestamp){
  // Jaring pengaman terakhir: kalau pemuatan awal gagal karena pustaka
  // kompresi belum siap (lihat DB_GAGAL_BACA_SEMENTARA), tolak SEMUA
  // penyimpanan sampai halaman dimuat ulang — supaya data kosong di memori
  // tidak pernah menimpa data asli di localStorage maupun terkirim ke Firebase.
  if(typeof DB_GAGAL_BACA_SEMENTARA !== 'undefined' && DB_GAGAL_BACA_SEMENTARA) return;
  if(touchTimestamp !== false){ DB.updatedAt = Date.now(); EDIT_SEQ++; tandaiPending_(true); }
  simpanMenunggu_ = true;
  perbaruiStatusHeader_();
  if(SIMPAN_DEBOUNCE_MS > 0){
    clearTimeout(simpanTimer_);
    simpanTimer_ = setTimeout(flushSaveDB_, SIMPAN_DEBOUNCE_MS);
  } else {
    flushSaveDB_();
  }
  if(triggerSync !== false) scheduleAutoPush();
}

// Tulis nyata ke localStorage (selalu memakai DB TERBARU di memori saat dipanggil).
function flushSaveDB_(){
  clearTimeout(simpanTimer_); simpanTimer_ = null;
  if(!simpanMenunggu_) return;
  simpanMenunggu_ = false;
  if(typeof DB_GAGAL_BACA_SEMENTARA !== 'undefined' && DB_GAGAL_BACA_SEMENTARA) return;
  const banner = document.getElementById('saveErrorBanner');
  let sizeChars = 0;
  try{
    const json = JSON.stringify(DB);
    sizeChars = json.length;
    tulisKeLocalStorage_(STORAGE_KEY, json);
    if(banner) banner.style.display = 'none';
  }catch(e){
    logWarn_('Gagal menyimpan data:', e);
    showToast('Gagal menyimpan data di perangkat ini.');
    // Toast cepat hilang dan mudah terlewat — perubahan yang gagal tersimpan
    // di localStorage berisiko HILANG kalau tab ditutup. Tampilkan peringatan
    // permanen di layar sampai pengguna mengunduh cadangan / membereskan ruang.
    if(banner) banner.style.display = 'block';
  }
  cekPeringatanStorageGlobal_(sizeChars);
  perbaruiStatusHeader_();
}
// Pastikan tulis tertunda tidak hilang saat aplikasi ditutup / pindah ke aplikasi lain.
window.addEventListener('pagehide', flushSaveDB_);
document.addEventListener('visibilitychange', ()=>{ if(document.hidden) flushSaveDB_(); });

// Peringatan ukuran data ditampilkan di SEMUA tab (tidak hanya tab
// Pengaturan) supaya pengguna sadar sebelum benar-benar kehabisan ruang.
// sizeChars (opsional) = panjang JSON yang baru saja ditulis, supaya tidak stringify ulang.
function cekPeringatanStorageGlobal_(sizeChars){
  const el = document.getElementById('globalStorageBanner');
  if(!el) return;
  const chars = sizeChars || JSON.stringify(DB).length;
  const sizeKB = Math.round((chars / 1024) * 10) / 10;
  if(sizeKB > STORAGE_WARN_KB){
    el.style.display = 'block';
    el.textContent = `⚠️ Data sudah ${sizeKB} KB, mendekati batas aman penyimpanan browser. Buka tab ⚙️ Pengaturan → unduh cadangan, lalu arsipkan/hapus data lama.`;
  } else {
    el.style.display = 'none';
  }
}

// Data lokal dianggap "kosong" (belum ada isian nyata dari pengguna) kalau
// belum ada tugas, nilai harian, maupun nilai UTS/STS sama sekali. Dipakai
// supaya penarikan data dari Firebase di perangkat baru tidak terhambat
// oleh perbandingan waktu (lihat pullFromFirebase).
function isLocalDataEmpty(){
  const noTugas = !DB.tugas || DB.tugas.length === 0;
  const noNilaiHarian = !DB.nilaiHarian || Object.values(DB.nilaiHarian).every(
    obj => !obj || Object.keys(obj).length === 0
  );
  const noUts = !DB.uts || Object.keys(DB.uts).length === 0;
  return noTugas && noNilaiHarian && noUts;
}

