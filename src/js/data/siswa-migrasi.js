function uid(){ return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
// Sama seperti uid(), tapi HASIL TETAP/DETERMINISTIK untuk masukan yang sama
// (bukan acak). Dipakai KHUSUS saat memberi id pertama kali ke siswa yang
// SUDAH ADA (migrasi data lama & seed data awal) — supaya kalau ada lebih
// dari satu perangkat yang kebetulan migrasi/seed dari nama yang sama
// secara terpisah (belum sempat sinkron), keduanya menghasilkan id yang
// SAMA PERSIS untuk siswa yang sama, bukan id acak yang berbeda. Kalau
// pakai id acak (uid()) untuk ini, dua perangkat yang migrasi sendiri²
// justru akan membuat SATU siswa lama punya DUA id berbeda — begitu
// disinkron, mergeDeep_ (yang mencocokkan lewat id) akan menganggapnya
// dua siswa berbeda dan siswa itu malah "beranak dua" — persis bug yang
// sedang diperbaiki di sini, bukannya selesai malah muncul lagi.
// Siswa yang BENAR-BENAR baru (ditambah lewat textarea roster setelah
// migrasi ini selesai) tetap pakai uid() acak seperti biasa — itu aman
// karena penambahan siswa baru selalu berasal dari SATU perangkat dulu,
// baru menyebar ke perangkat lain lewat sinkron (bukan terjadi berbarengan
// di banyak perangkat tanpa saling tahu, seperti kasus migrasi ini).
function hashIdTetap_(s){
  let h = 5381;
  for(let i=0;i<s.length;i++){ h = ((h*33) ^ s.charCodeAt(i)) >>> 0; }
  return 's' + h.toString(36);
}

// ---------------------------------------------------------------------
// PEMBERSIH NAMA SISWA UNTUK KEY FIREBASE
// Nama siswa dipakai LANGSUNG sebagai key objek di DB.nilaiHarian
// (mis. DB.nilaiHarian[idTugas][namaSiswa] = nilai). Firebase Realtime
// Database MELARANG karakter . $ # [ ] / (dan kontrol karakter) di
// dalam key — kalau salah satu nama siswa mengandung karakter ini,
// SELURUH proses simpan ke Firebase akan ditolak (bukan cuma nilai siswa
// itu saja), karena aplikasi mengirim seluruh isi DB dalam satu PUT.
// Fungsi ini membersihkan nama dari karakter terlarang tsb (diganti spasi,
// spasi ganda dirapikan) supaya nama tetap terbaca mirip aslinya.
function bersihkanNamaSiswa_(nama){
  return String(nama||'')
    .replace(/[.#$\[\]\/]/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Migrasi sekali jalan: bersihkan nama siswa YANG SUDAH TERLANJUR
// tersimpan dengan karakter terlarang (dari sebelum fungsi pembersih di
// atas ada), dan pindahkan seluruh nilai terkait (nilaiHarian, uts)
// dari key nama lama ke nama baru supaya tidak ada
// data nilai yang hilang. Dipanggil setiap kali DB dimuat/dipulihkan.
function migrasiNamaSiswaTidakValid(db){
  const log = [];
  // --- Tahap 1: nama siswa yang MASIH ADA di daftar kelas saat ini -----
  (db.kelasList||[]).forEach(k=>{
    if(!Array.isArray(k.siswa)) return;
    // Kelas yang siswanya SUDAH bermigrasi ke format {id,nama} (lihat
    // migrasiSiswaKeId_ di bawah) dilewati di sini — pembersihan karakter
    // untuk kelas itu sudah tidak relevan lagi (nama siswa tidak lagi
    // dipakai sebagai key Firebase apa pun setelah migrasi id).
    if(k.siswa.length && typeof k.siswa[0] !== 'string') return;
    k.siswa.forEach((namaLama, i)=>{
      let namaBaru = bersihkanNamaSiswa_(namaLama);
      if(!namaBaru) namaBaru = 'Siswa Tanpa Nama ' + (i+1);
      if(namaBaru === namaLama) return;
      // Pastikan tidak bentrok dengan nama lain yang sudah ada di kelas ini.
      let final = namaBaru, n = 2;
      while(k.siswa.includes(final) && final !== namaLama){ final = namaBaru + ' (' + n + ')'; n++; }
      k.siswa[i] = final;
      log.push({kelas: k.nama||k.id, lama: namaLama, baru: final});
      // Pindahkan nilai harian per tugas dari key nama lama -> nama baru.
      Object.keys(db.nilaiHarian||{}).forEach(tid=>{
        const kolom = db.nilaiHarian[tid];
        if(kolom && Object.prototype.hasOwnProperty.call(kolom, namaLama)){
          if(!(final in kolom) || kolom[final]===null || kolom[final]===undefined) kolom[final] = kolom[namaLama];
          delete kolom[namaLama];
        }
      });
      // Perbarui data UTS/STS (larik objek siswa {nama,...} per key mapel+kelas).
      semuaEntriUts_(db).forEach(({key, entri})=>{
        if(entri && Array.isArray(entri.siswa)){
          entri.siswa.forEach(s=>{ if(s && s.nama===namaLama) s.nama = final; });
        }
      });
    });
  });
  // --- Tahap 2 (JARING PENGAMAN): key APAPUN di nilaiHarian yang masih
  // tidak valid setelah Tahap 1. Ini menangkap entri "yatim" — nilai milik
  // nama siswa yang KARAKTERNYA sudah tidak valid TAPI namanya sendiri
  // sudah terlanjur diubah/dihapus dari daftar kelas (mis. diedit ulang di
  // textarea, diimpor dari cadangan lama, atau ditambahkan lewat cara lain)
  // sehingga tidak ketemu/tercakup di Tahap 1 di atas. Tanpa jaring
  // pengaman ini, entri semacam itu akan terus membuat SELURUH proses
  // simpan ke Firebase gagal walau semua siswa di daftar sudah bersih.
  Object.keys(db.nilaiHarian||{}).forEach(tid=>{
    const kolom = db.nilaiHarian[tid];
    if(!kolom || typeof kolom !== 'object') return;
    Object.keys(kolom).forEach(namaLama=>{
      let namaBaru = bersihkanNamaSiswa_(namaLama);
      if(!namaBaru) namaBaru = 'Data Tidak Dikenal';
      if(namaBaru === namaLama) return;
      let final = namaBaru, n = 2;
      while(Object.prototype.hasOwnProperty.call(kolom, final) && final !== namaLama){ final = namaBaru + ' (' + n + ')'; n++; }
      if(!(final in kolom) || kolom[final]===null || kolom[final]===undefined) kolom[final] = kolom[namaLama];
      delete kolom[namaLama];
      log.push({kelas: '(data lama, tidak terhubung siswa manapun)', lama: namaLama, baru: final});
    });
  });
  // --- Tahap 3: key gabungan "mapel||kelas" di uts / hnKolomConfig /
  // kunciJawaban juga bisa memuat karakter terlarang kalau nama mapel atau
  // nama kelas/kelompok mengandung karakter tsb. Rapikan tiap segmennya.
  ['uts','hnKolomConfig','kunciJawaban'].forEach(field=>{
    if(!db[field] || typeof db[field] !== 'object') return;
    Object.keys(db[field]).forEach(key=>{
      if(key.indexOf('||') === -1) return;
      const bagian = key.split('||').map(seg=> bersihkanNamaSiswa_(seg) || seg);
      const keyBaru = bagian.join('||');
      if(keyBaru === key) return;
      if(!(keyBaru in db[field])) db[field][keyBaru] = db[field][key];
      delete db[field][key];
      log.push({kelas: field, lama: key, baru: keyBaru});
    });
  });
  Object.keys(db.utsLain||{}).forEach(id=>{
    const st = db.utsLain[id];
    if(!st || typeof st !== 'object') return;
    Object.keys(st).forEach(key=>{
      if(key.indexOf('||') === -1) return;
      const keyBaru = key.split('||').map(seg=> bersihkanNamaSiswa_(seg) || seg).join('||');
      if(keyBaru === key) return;
      if(!(keyBaru in st)) st[keyBaru] = st[key];
      delete st[key];
      log.push({kelas: 'utsLain', lama: key, baru: keyBaru});
    });
  });
  if(log.length){
    logWarn_('Data dengan karakter tidak valid untuk Firebase dibersihkan otomatis (. # $ [ ] /):', log);
    window._namaSiswaDibersihkanLog = log; // dibaca sekali oleh peringatan setelah DB dimuat
  }
}

// ---------------------------------------------------------------------
// PERBAIKAN DARURAT: siswa "beranak" jadi banyak salinan bernomor.
// Bug ini terjadi (sebelum diperbaiki di mergeDeep_ di atas) karena setiap
// siklus sinkron menarik salinan LAMA dari server yang namanya beda TIPIS
// (spasi ganda/karakter tak valid) dari versi lokal yang sudah dirapikan,
// lalu penggabungan keliru menganggapnya SISWA BARU dan menambahkannya —
// menghasilkan entri seperti "Nama (6)", "Nama (9)", dst yang terus
// bertambah tiap sinkron. Fungsi ini menyatukan kembali semua salinan
// bernomor itu ke SATU entri asli, memindahkan nilai yang ada (kalau entri
// asli belum punya nilai untuk tugas tsb) supaya tidak ada nilai hilang.
function perbaikiDuplikatSiswaAkibatMerge(db){
  const polaSufiks = /\s*\(\d+\)\s*$/;
  const log = [];
  (db.kelasList||[]).forEach(k=>{
    if(!Array.isArray(k.siswa) || k.siswa.length < 2) return;
    // CATATAN (diperbaiki): dulu kode ini melewati (skip) kelas yang
    // siswanya sudah berformat {id,nama}, dengan asumsi duplikat baru tidak
    // mungkin muncul lagi setelah pakai id. Itu benar untuk DUPLIKAT BARU,
    // tapi DUPLIKAT LAMA (dibuat sebelum migrasi id, mis. "Nama (2)" s/d
    // "Nama (21)") ikut ter-migrasi jadi objek {id,nama} juga — jadi kalau
    // tetap di-skip di sini, duplikat lama itu TIDAK PERNAH bisa dibersihkan
    // walau tombol "Bersihkan Duplikat" diklik berkali-kali. Sekarang fungsi
    // ini menangani KEDUA format: array nama string (data sangat lama) dan
    // array objek {id,nama} (data setelah migrasi id).
    const namaDariEntri = (entri)=> typeof entri === 'string' ? entri : (entri && entri.nama) || '';
    const grup = {}; // nama-dasar -> [index,...] semua kemunculan (asli & bernomor)
    k.siswa.forEach((entri, i)=>{
      const dasar = namaDariEntri(entri).replace(polaSufiks, '').trim();
      if(!dasar) return;
      if(!grup[dasar]) grup[dasar] = [];
      grup[dasar].push(i);
    });
    const idxDihapus = [];
    Object.keys(grup).forEach(dasar=>{
      const idxList = grup[dasar];
      if(idxList.length < 2) return; // tidak ada duplikat untuk nama dasar ini
      // Entri kanonik: yang namanya PERSIS sama dengan nama dasar (tanpa
      // sufiks nomor) kalau ada; kalau tidak ada, pakai kemunculan pertama.
      let idxUtama = idxList.find(i=> namaDariEntri(k.siswa[i]) === dasar);
      if(idxUtama === undefined) idxUtama = idxList[0];
      const namaUtama = namaDariEntri(k.siswa[idxUtama]);
      idxList.forEach(i=>{
        if(i === idxUtama) return;
        const namaDup = namaDariEntri(k.siswa[i]);
        // Pindahkan nilai dari entri duplikat ke entri utama (kalau entri
        // utama belum terisi untuk tugas itu), lalu hapus entri duplikat.
        Object.keys(db.nilaiHarian||{}).forEach(tid=>{
          const kolom = db.nilaiHarian[tid];
          if(kolom && Object.prototype.hasOwnProperty.call(kolom, namaDup)){
            if(!(namaUtama in kolom) || kolom[namaUtama]===null || kolom[namaUtama]===undefined){
              kolom[namaUtama] = kolom[namaDup];
            }
            delete kolom[namaDup];
          }
        });
        semuaEntriUts_(db).forEach(({key, entri})=>{
          if(entri && Array.isArray(entri.siswa)){
            entri.siswa = entri.siswa.filter(s=> !(s && s.nama===namaDup));
          }
        });
        idxDihapus.push(i);
        log.push({kelas: k.nama||k.id, gabung: namaDup, ke: namaUtama});
      });
    });
    if(idxDihapus.length){
      const setHapus = new Set(idxDihapus);
      k.siswa = k.siswa.filter((_,i)=> !setHapus.has(i));
    }
  });
  if(log.length){
    logWarn_('Siswa duplikat (akibat bug sinkron sebelumnya) digabungkan kembali:', log);
    window._duplikatSiswaDigabungLog = log;
  }
}

// ---------------------------------------------------------------------
// PERBAIKAN TAMBAHAN: baris "hantu" bernomor yang HANYA nyangkut di data
// Nilai UTS/STS (DB.uts[mapel||kelas].siswa), bukan lagi di roster kelas.
// Ini bisa terjadi karena getUtsData() SENGAJA tidak pernah menghapus
// entri siswa dari data UTS walau siswanya sudah tidak ada di roster kelas
// (supaya nilai historis siswa yang dikeluarkan dari kelas tidak hilang).
// Akibatnya, kalau dulu roster sempat "beranak" (mis. "Nama (2)" s/d
// "Nama (21)") lalu baris-baris itu SUDAH TERLANJUR muncul di tabel UTS,
// membersihkan roster saja (perbaikiDuplikatSiswaAkibatMerge di atas)
// TIDAK CUKUP — baris hantunya tetap nangkring permanen di data UTS.
// Fungsi ini secara terpisah menggabungkan baris-baris bernomor itu
// langsung di dalam tiap data UTS per mapel+kelas, memindahkan nilai
// A/B/C yang sudah terisi (kalau ada) ke entri utama sebelum menghapus
// baris hantunya, supaya tidak ada nilai yang hilang.
function bersihkanDuplikatDiDataUts_(db){
  const polaSufiks = /\s*\(\d+\)\s*$/;
  const log = [];
  semuaEntriUts_(db).forEach(({key, entri, store})=>{
    if(!entri || !Array.isArray(entri.siswa) || entri.siswa.length < 2) return;
    const grup = {};
    entri.siswa.forEach((s, i)=>{
      if(!s || !s.nama) return;
      const dasar = s.nama.replace(polaSufiks, '').trim();
      if(!dasar) return;
      if(!grup[dasar]) grup[dasar] = [];
      grup[dasar].push(i);
    });
    const idxDihapus = [];
    Object.keys(grup).forEach(dasar=>{
      const idxList = grup[dasar];
      if(idxList.length < 2) return;
      // Entri utama: PRIORITASKAN yang sudah punya nilai A/B/C terisi (data
      // asli lebih berharga daripada baris hantu kosong), lalu yang namanya
      // persis nama dasar, baru kalau tidak ada juga pakai kemunculan pertama.
      const adaNilai = i => { const s=entri.siswa[i]; return s && (s.a!==null&&s.a!==undefined || s.b!==null&&s.b!==undefined || s.c!==null&&s.c!==undefined); };
      let idxUtama = idxList.find(adaNilai);
      if(idxUtama === undefined) idxUtama = idxList.find(i=> entri.siswa[i].nama === dasar);
      if(idxUtama === undefined) idxUtama = idxList[0];
      const utama = entri.siswa[idxUtama];
      idxList.forEach(i=>{
        if(i === idxUtama) return;
        const dup = entri.siswa[i];
        // Pindahkan nilai A/B/C dari baris hantu ke entri utama, hanya kalau
        // entri utama belum terisi untuk bagian itu.
        ['a','b','c'].forEach(f=>{
          if((utama[f]===null || utama[f]===undefined) && dup[f]!==null && dup[f]!==undefined) utama[f] = dup[f];
        });
        idxDihapus.push(i);
        log.push({data: key, gabung: dup.nama, ke: utama.nama});
      });
    });
    if(idxDihapus.length){
      const setHapus = new Set(idxDihapus);
      entri.siswa = entri.siswa.filter((_,i)=> !setHapus.has(i));
      store[key] = entri;
    }
  });
  if(log.length){
    logWarn_('Baris hantu duplikat di data UTS/STS digabungkan kembali:', log);
    window._duplikatUtsDigabungLog = log;
  }
}

// ---------------------------------------------------------------------
// MIGRASI: beri setiap siswa "id" permanen (SEKALI JALAN, aman diulang).
// Dijalankan SETELAH migrasiNamaSiswaTidakValid & perbaikiDuplikatSiswaAkibatMerge
// di atas, supaya nama sudah bersih & tidak dobel dulu sebelum diberi id.
// Sebelum ini, DB.kelasList[i].siswa adalah larik STRING nama saja — nama
// itulah satu-satunya "identitas" siswa di seluruh aplikasi (dipakai
// sebagai key nilai harian, dicocokkan di UTS, dst). Masalahnya:
// nama BUKAN identitas yang stabil (bisa beda tipis antar perangkat saat
// sinkron, atau kebetulan sama antara dua siswa berbeda), itulah akar
// masalah "siswa duplikat/beranak" yang sebelumnya berulang kali ditambal
// dengan heuristik pencocokan nama saja (lihat fungsi-fungsi di atas).
// Mulai sekarang tiap siswa juga punya "id" acak yang PERMANEN & tidak
// pernah berubah walau namanya diedit — dan mergeDeep_ (lihat di atas)
// otomatis memakai "id" sebagai kunci penggabungan begitu field itu ada,
// jadi penggabungan data antar perangkat jadi akurat berbasis identitas
// asli, bukan lagi tebak-tebak berdasar ejaan nama.
// CATATAN CAKUPAN: migrasi ini memberi id pada roster kelas (kelasList)
// dan menandai entri UTS/STS yang sudah ada dengan id yang cocok. Nilai
// harian (nilaiHarian) TETAP memakai nama sebagai key seperti sebelumnya
// — itu aman karena nilaiHarian adalah OBJEK biasa (bukan larik), dan
// mergeDeep_ menggabung objek per-key apa adanya (tidak pernah "beranak"
// seperti larik).
function migrasiSiswaKeId_(db){
  if(!Array.isArray(db.kelasList)) return;
  let changed = false;
  db.kelasList.forEach(k=>{
    if(!Array.isArray(k.siswa) || !k.siswa.length || typeof k.siswa[0] !== 'string') return;
    changed = true;
    // Peta "nama (huruf kecil, rapi)" -> id baru, dipakai sebentar lagi
    // untuk menandai entri UTS lama milik siswa yang sama.
    const petaId = {};
    k.siswa = k.siswa.map(nama=>{
      const kunci = bersihkanNamaSiswa_(nama).toLowerCase();
      const id = hashIdTetap_(k.id + '|' + kunci);
      petaId[kunci] = id;
      return {id, nama};
    });
    // Tandai entri UTS/STS yang sudah ada (siswa: [{nama,a,b,c,tp}]) milik
    // kelas ini dengan id yang baru dibuat, dicocokkan lewat nama — supaya
    // riwayat UTS yang sudah pernah diisi juga ikut aman dari duplikasi
    // saat sinkron berikutnya, bukan cuma roster kelasnya saja.
    semuaEntriUts_(db).forEach(({key, entri})=>{
      if(key.split('||')[1] !== k.id) return;
      if(!entri || !Array.isArray(entri.siswa)) return;
      entri.siswa.forEach(s=>{
        if(!s || s.id) return; // sudah punya id (siswa baru yang ditambahkan setelah migrasi)
        const kunciS = bersihkanNamaSiswa_(s.nama).toLowerCase();
        // kalau nama tidak lagi ada di roster (siswa sudah dihapus dari
        // kelas), tetap beri id deterministik sendiri (berbasis key UTS +
        // nama) supaya konsisten lintas perangkat juga untuk kasus ini.
        s.id = petaId[kunciS] || hashIdTetap_(key + '|orphan|' + kunciS);
      });
    });
  });
  if(changed) logInfo_('Migrasi id siswa selesai: setiap siswa kini punya id permanen selain nama.');
}
// Menyelaraskan daftar siswa dengan daftar resmi (PETA_NAMA_V2) pada data yang SUDAH tersimpan:
// ganti ejaan nama (id siswa tetap), pindahkan nilai harian & data UTS ke nama baru, tambah siswa
// yang belum ada, dan urutkan sesuai file Excel. Aman dijalankan berulang (idempoten).
function migrasiDaftarNamaV2_(db){
  try{
    if(!db || !Array.isArray(db.kelasList)) return;
    const peta = {}, susunan = {}, idLama = {};
    Object.keys(PETA_NAMA_V2).forEach(kid=>{
      susunan[kid] = [];
      PETA_NAMA_V2[kid].forEach(p=>{
        const baru = bersihkanNamaSiswa_(p[1]);
        peta[bersihkanNamaSiswa_(p[0]).toLowerCase()] = baru;
        peta[baru.toLowerCase()] = baru;
        susunan[kid].push(baru);
        idLama[kid+'|'+baru.toLowerCase()] = hashIdTetap_(kid+'|'+p[0].toLowerCase());
      });
    });
    const ganti = n => { if(typeof n !== 'string') return n; return peta[bersihkanNamaSiswa_(n).toLowerCase()] || n; };
    db.kelasList.forEach(k=>{
      if(!susunan[k.id] || !Array.isArray(k.siswa)) return;
      k.siswa.forEach(s=>{ if(s && typeof s === 'object') s.nama = ganti(s.nama); });
      const ada = new Set(k.siswa.map(s=>s && String(s.nama||'').toLowerCase()));
      susunan[k.id].forEach(n=>{ if(!ada.has(n.toLowerCase())) k.siswa.push({id: idLama[k.id+'|'+n.toLowerCase()], nama: n}); });
      const urut = susunan[k.id].map(n=>n.toLowerCase());
      k.siswa = k.siswa.map((s,i)=>({s, i, p: urut.indexOf(String(s.nama||'').toLowerCase())}))
        .sort((x,y)=>((x.p<0?1e6+x.i:x.p)-(y.p<0?1e6+y.i:y.p))).map(o=>o.s);
    });
    if(db.nilaiHarian && typeof db.nilaiHarian === 'object'){
      Object.keys(db.nilaiHarian).forEach(tid=>{
        const o = db.nilaiHarian[tid]; if(!o || typeof o !== 'object') return;
        Object.keys(o).forEach(key=>{
          const nk = ganti(key); if(nk === key) return;
          if(!(nk in o) || o[nk] === '' || o[nk] == null) o[nk] = o[key];
          delete o[key];
        });
      });
    }
    semuaEntriUts_(db).forEach(({entri})=>{
      if(entri && Array.isArray(entri.siswa)) entri.siswa.forEach(s=>{ if(s && s.nama) s.nama = ganti(s.nama); });
    });
  }catch(e){ logWarn_('Gagal menyelaraskan daftar nama siswa.', e); }
}
