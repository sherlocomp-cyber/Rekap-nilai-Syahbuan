// ---------------------------------------------------------------------
// PENGGABUNGAN DATA (MERGE) — dipakai supaya beberapa perangkat bisa
// menyimpan HAMPIR bersamaan tanpa saling menghapus data satu sama lain.
// Sebelumnya, "Simpan ke Firebase" langsung PUT seluruh DB lokal dan
// MENIMPA TOTAL apa pun yang sudah tersimpan di server (termasuk
// perubahan guru lain yang baru saja disimpan). Sekarang, sebelum PUT,
// app menarik data server dulu lalu MENGGABUNGKAN-nya dengan data lokal
// per-item (per tugas, per nilai, dst) memakai
// mergeDeep_ di bawah, baru hasil gabungannya yang dikirim.
//
// Cara kerja mergeDeep_ secara umum:
// - Objek (dictionary, mis. nilaiHarian, uts, kunciJawaban): digabung
//   per-key secara rekursif. Key yang cuma ada di salah satu sisi tetap
//   dipertahankan (tidak hilang).
// - Larik berisi objek yang punya field "id" (tugas) atau
//   "nama" (siswa di dalam UTS): digabung berdasarkan id/nama itu,
//   jadi entri baru dari kedua perangkat tetap masuk semua.
// - Larik teks biasa (mis. daftar mapel, daftar nama siswa per kelas):
//   digabung sebagai gabungan tanpa duplikat, urutan lokal diutamakan.
// - Nilai tunggal (angka/teks/boolean) yang sama-sama diisi di kedua
//   sisi: yang dipakai adalah versi PERANGKAT INI (dianggap paling baru
//   diketik oleh penggunanya saat ini). Ini satu-satunya kasus yang
//   masih bisa "kalah" kalau 2 orang mengedit SEL YANG SAMA PERSIS
//   pada saat yang nyaris bersamaan — sangat jarang terjadi.
function mergeDeep_(local, remote){
  // PENTING (bug diperbaiki): sebelumnya baris ini juga menganggap `null`
  // sama dengan `undefined` ("belum diisi"), padahal aplikasi ini memakai
  // `null` untuk MEWAKILI NILAI YANG SENGAJA DIKOSONGKAN/DIHAPUS pengguna
  // (mis. nilai A/B/C UTS yang dihapus). Akibatnya: begitu pengguna
  // menghapus sebuah nilai lalu sinkron berjalan (otomatis tiap ±45 detik
  // atau beberapa detik setelah mengedit), versi REMOTE yang masih berisi
  // angka LAMA dianggap "menang" dan ditarik balik ke perangkat — nilai
  // yang baru saja dihapus muncul lagi sendiri, berulang kali. Sekarang
  // hanya `undefined` (field benar-benar tidak ada di sisi itu) yang
  // dianggap "belum diisi"; `null` yang sengaja diisi/dikosongkan pengguna
  // tetap dihormati sebagai nilai lokal yang sah dan menang atas remote.
  if(remote === undefined) return local;
  if(local === undefined) return remote;
  if(remote === null) return local;
  if(local === null) return local; // null di lokal = sengaja dikosongkan, JANGAN diganti remote
  if(Array.isArray(local) && Array.isArray(remote)){
    const cariKeyField = arr => {
      for(const item of arr){
        if(item && typeof item === 'object'){
          if('id' in item) return 'id';
          if('nama' in item) return 'nama';
        }
      }
      return null;
    };
    const keyField = cariKeyField(local) || cariKeyField(remote);
    if(keyField){
      // Untuk key berupa NAMA (bukan id acak buatan mesin), pakai versi
      // yang sudah dirapikan (lihat bersihkanNamaSiswa_) sebagai kunci
      // pembanding — supaya "Nama" dan "Nama " (beda spasi tipis saja,
      // mis. dari sisa data sebelum dirapikan) dikenali sebagai ORANG YANG
      // SAMA, bukan malah dianggap dua entri terpisah saat digabung.
      const kunciDari = item => keyField==='nama' ? bersihkanNamaSiswa_(item[keyField]) : item[keyField];
      const map = new Map();
      remote.forEach(item=>{ if(item && item[keyField] !== undefined) map.set(kunciDari(item), item); });
      local.forEach(item=>{
        if(!item || item[keyField] === undefined) return;
        const k = kunciDari(item);
        const existing = map.get(k);
        map.set(k, existing ? mergeDeep_(item, existing) : item);
      });
      return Array.from(map.values());
    }
    // Larik tanpa field id/nama (mis. daftar string, atau larik angka):
    // gabung tanpa duplikat, urutan lokal dulu baru tambahan dari remote.
    // PENTING: dua string dianggap "sama" kalau versi RAPINYA (lihat
    // bersihkanNamaSiswa_) sama persis — bukan cuma exact-match mentah.
    // Ini mencegah nama yang beda TIPIS saja (spasi ganda, spasi di akhir,
    // sisa karakter tidak valid dari sebelum dirapikan) dianggap sebagai
    // SISWA BARU YANG TERPISAH saat digabung dengan salinan lama di server
    // — itulah yang sebelumnya menyebabkan nama siswa "beranak" jadi
    // banyak salinan (mis. "... (6)", "... (9)", dst) setiap kali sinkron.
    // TAMBAHAN: akhiran nomor pembeda "(8)", "(9)", dst (bekas duplikat
    // lama, lihat perbaikiDuplikatSiswaAkibatMerge di bawah) JUGA dibuang
    // sebelum dibandingkan. Tanpa ini, kalau SALINAN LAMA berakhiran nomor
    // masih tersimpan di server (belum sempat ditimpa versi bersih), setiap
    // kali "Tarik dari Firebase" akan menganggapnya siswa baru yang beda
    // dari versi lokal yang sudah bersih ("Nama" vs "Nama (8)"), lalu
    // menambahkannya lagi — duplikat "numpang lahir lagi" walau sudah
    // pernah dibersihkan. Dengan potongan ini, "Nama" dan "Nama (8)"
    // dikenali sebagai SATU orang yang sama, jadi tidak ditambah dobel.
    const polaSufiksGabung_ = /\s*\(\d+\)\s*$/;
    const bentukPembanding = v => typeof v === 'string' ? bersihkanNamaSiswa_(v).replace(polaSufiksGabung_, '').trim() : JSON.stringify(v);
    const merged = local.slice();
    remote.forEach(item=>{
      const kunci = bentukPembanding(item);
      const sudahAda = merged.some(x=> bentukPembanding(x) === kunci);
      if(!sudahAda) merged.push(item);
    });
    return merged;
  }
  if(typeof local === 'object' && typeof remote === 'object' && !Array.isArray(local) && !Array.isArray(remote)){
    const keys = new Set([...Object.keys(remote), ...Object.keys(local)]);
    const hasil = {};
    keys.forEach(k=>{ hasil[k] = mergeDeep_(local[k], remote[k]); });
    return hasil;
  }
  // Tipe beda atau keduanya nilai tunggal: utamakan versi lokal.
  return local;
}
// ---------------------------------------------------------------------
// TOMBSTONE UMUM (mapel/kelas/siswa/kunci uts & hnKolomConfig)
// Nilai > 0 = waktu dihapus; nilai < 0 = waktu dihidupkan kembali (menang kalau lebih baru).
// Kunci di-encode karena Firebase melarang karakter . $ # [ ] / pada nama key.
// ---------------------------------------------------------------------
function kunciTomb_(jenis, kunci){
  return jenis + ':' + String(kunci).replace(/[.$#\[\]\/%]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}
function tandaiHapus_(db, jenis, kunci){
  if(kunci === undefined || kunci === null) return;
  if(!db.tombstone) db.tombstone = {};
  db.tombstone[kunciTomb_(jenis, kunci)] = Date.now();
}
function tandaiHidup_(db, jenis, kunci){
  const k = kunciTomb_(jenis, kunci);
  if(db.tombstone && db.tombstone[k] > 0) db.tombstone[k] = -Date.now();
}
function sudahDihapus_(db, jenis, kunci){
  return !!(db.tombstone && db.tombstone[kunciTomb_(jenis, kunci)] > 0);
}
function gabungTombstone_(a, b){
  const hasil = Object.assign({}, b || {});
  Object.keys(a || {}).forEach(k=>{
    const x = a[k], y = hasil[k];
    if(y === undefined || Math.abs(x) >= Math.abs(y)) hasil[k] = x;
  });
  return hasil;
}
// Membuang item yang SENGAJA dihapus (agar tidak hidup lagi dari perangkat lain).
function terapkanTombstone_(db){
  if(Array.isArray(db.mapelList) && db.tombstone) db.mapelList = db.mapelList.filter(m => !sudahDihapus_(db, 'mapel', m));
  if(Array.isArray(db.kelasList) && db.tombstone){
    db.kelasList = db.kelasList.filter(k => !(k && sudahDihapus_(db, 'kelas', k.id)));
    db.kelasList.forEach(k=>{
      if(Array.isArray(k.siswa)) k.siswa = k.siswa.filter(x => !(x && x.id && sudahDihapus_(db, 'siswa', x.id)));
    });
  }
  if(db.tombstone){
    Object.keys(db.uts || {}).forEach(k=>{ if(sudahDihapus_(db, 'uts', k)) delete db.uts[k]; });
    Object.keys(db.utsLain || {}).forEach(id=>{
      Object.keys(db.utsLain[id] || {}).forEach(k=>{ if(sudahDihapus_(db, 'utsl', id+'@@'+k)) delete db.utsLain[id][k]; });
    });
    Object.keys(db.hnKolomConfig || {}).forEach(k=>{ if(sudahDihapus_(db, 'hnkol', k)) delete db.hnKolomConfig[k]; });
    Object.keys(db.riwayatRdm || {}).forEach(k=>{ if(sudahDihapus_(db, 'rdm', k)) delete db.riwayatRdm[k]; });
  }
  const th = db.tugasTombstone;
  if(th){
    // th[id] > 0 = dihapus; th[id] < 0 = dihidupkan kembali (undo) -> TIDAK dibuang.
    if(Array.isArray(db.tugas)) db.tugas = db.tugas.filter(t => !(t && th[t.id] > 0));
    Object.keys(th).forEach(id=>{ if(th[id] > 0 && db.nilaiHarian) delete db.nilaiHarian[id]; });
    Object.keys(db.hnKolomConfig || {}).forEach(k=>{
      if(Array.isArray(db.hnKolomConfig[k])) db.hnKolomConfig[k] = db.hnKolomConfig[k].filter(id => !(th[id] > 0));
    });
  }
}

// Menggabungkan data server (remote) ke DB lokal, hasilnya menjadi DB baru dan disimpan lokal.
function gabungkanRemoteKeDB_(remote){
  migrasiNamaSiswaTidakValid(remote);
  perbaikiDuplikatSiswaAkibatMerge(remote);
  bersihkanDuplikatDiDataUts_(remote);
  migrasiSiswaKeId_(remote); migrasiDaftarNamaV2_(remote);
  // Tombstone tugas digabung: nilai dengan waktu |abs| lebih baru menang (positif=hapus, negatif=undo).
  const thGabung = gabungTombstone_(DB.tugasTombstone, remote.tugasTombstone);
  if(remote.tugas && Array.isArray(remote.tugas)){
    remote.tugas = remote.tugas.filter(t => !(t && thGabung[t.id] > 0));
  }
  if(DB.tugas && Array.isArray(DB.tugas)){
    DB.tugas = DB.tugas.filter(t => !(t && thGabung[t.id] > 0));
  }
  const tombGabung = gabungTombstone_(DB.tombstone, remote.tombstone);
  const merged = mergeDeep_(DB, remote);
  merged.tombstone = tombGabung;
  merged.tugasTombstone = thGabung;
  terapkanTombstone_(merged);
  migrateKelasKelompok(merged);
  migrateKunciJawabanKelompok(merged);
  bersihkanDuplikatDiDataUts_(merged);
  merged.updatedAt = Date.now();
  DB = merged;
  saveDB(false, false);
}

// GET dengan ETag Firebase (untuk cek tabrakan saat PUT). Kalau header tidak bisa dipakai
// (mis. diblokir CORS), otomatis turun ke GET biasa tanpa ETag.
let ETAG_DIDUKUNG_ = true;
async function ambilRemoteDenganEtag_(){
  const url = buildFirebaseEndpoint_('t=' + Date.now());
  if(ETAG_DIDUKUNG_){
    try{
      const res = await fetchDenganRetry_(url, {headers: {'X-Firebase-ETag': 'true'}}, 2);
      const etag = res.headers.get('ETag');
      const data = await res.json();
      if(!etag) ETAG_DIDUKUNG_ = false;
      return {data, etag: etag || null};
    }catch(e){
      if(e && e.httpStatus) throw e;
      ETAG_DIDUKUNG_ = false; // kemungkinan header ditolak: coba lagi tanpa ETag
    }
  }
  const res = await fetchDenganRetry_(url);
  return {data: await res.json(), etag: null};
}

