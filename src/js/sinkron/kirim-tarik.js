// ---------------------------------------------------------------------
// PUSH: GET -> gabung (mergeDeep_ + tombstone) -> PUT bersyarat (if-match ETag).
// Kalau server berubah di antara GET dan PUT (HTTP 412), ulangi dari GET (maks 3x).
// ---------------------------------------------------------------------
async function pushKeFirebase_(silent){
  if(!SYNC.url){ if(!silent) showToast('Isi dulu URL Firebase di menu Pengaturan.'); return; }
  migrasiNamaSiswaTidakValid(DB);
  perbaikiDuplikatSiswaAkibatMerge(DB);
  bersihkanDuplikatDiDataUts_(DB);
  if(window._namaSiswaDibersihkanLog && window._namaSiswaDibersihkanLog.length){
    saveDB(false, false);
    window._namaSiswaDibersihkanLog = null;
  }
  if(!navigator.onLine){
    tandaiPending_(true);
    setSyncStatus('Sedang offline. Perubahan akan dikirim otomatis begitu internet tersambung lagi.', 'bad');
    return;
  }
  setSyncStatus('Menggabungkan dengan data terbaru di Firebase…', 'busy');
  try{
    let sukses = false;
    for(let coba = 1; coba <= 3 && !sukses; coba++){
      let remote = null, etag = null;
      try{
        const r = await ambilRemoteDenganEtag_();
        remote = r.data; etag = r.etag;
        if(remote && remote.error) remote = null; // mis. permission error saat baca — lanjut tanpa merge
      }catch(eGet){
        logWarn_('Gagal menarik data server sebelum merge (lanjut simpan data lokal apa adanya):', eGet);
        etag = null;
      }
      if(remote && typeof remote === 'object' && Object.keys(remote).length) gabungkanRemoteKeDB_(remote);
      setSyncStatus('Menyimpan ke Firebase…', 'busy');
      const seqKirim = EDIT_SEQ;                 // edit setelah titik ini belum ikut terkirim
      const body = JSON.stringify(DB);
      const headers = {'Content-Type': 'application/json'};
      if(etag) headers['if-match'] = etag;
      let res;
      try{
        res = await fetchDenganRetry_(buildFirebaseEndpoint_(), {method: 'PUT', headers, body});
      }catch(ePut){
        if(ePut && ePut.httpStatus === 412){ continue; } // server berubah sejak GET → gabung ulang
        if(etag && !(ePut && ePut.httpStatus)){
          ETAG_DIDUKUNG_ = false; // header if-match kemungkinan ditolak: kirim tanpa if-match
          res = await fetchDenganRetry_(buildFirebaseEndpoint_(), {method: 'PUT', headers: {'Content-Type': 'application/json'}, body});
        } else { throw ePut; }
      }
      const json = await res.json();
      if(json && json.error){
        tandaiPending_(true);
        setSyncStatus('Gagal menyimpan ke Firebase: ' + json.error, 'bad');
        return;
      }
      sukses = true;
      if(EDIT_SEQ === seqKirim){ tandaiPending_(false); }
      else { tandaiPending_(true); scheduleAutoPush(); } // ada edit saat PUT berjalan → kirim lagi
      setSyncStatus('Tersimpan ke Firebase (tergabung dengan data terbaru) • ' + new Date().toLocaleTimeString('id-ID'), 'ok');
      if(!silent) showToast('Data berhasil digabung & disimpan ke Firebase.');
      refreshAllDropdowns();
    }
    if(!sukses){
      tandaiPending_(true);
      setSyncStatus('Data di Firebase berubah terus saat dikirim. Akan dicoba lagi otomatis.', 'bad');
      scheduleAutoPush();
    }
  }catch(err){
    logWarn_('Gagal push ke Firebase:', err);
    tandaiPending_(true);
    if(err && err.httpStatus >= 400 && err.httpStatus < 500){
      setSyncStatus('Firebase menolak data ini (HTTP ' + err.httpStatus + (err.pesanServer ? ': ' + err.pesanServer : '') + '). Ini bukan masalah koneksi — periksa Rules/Secret/URL Firebase.', 'bad');
    } else {
      setSyncStatus('Gagal terhubung ke Firebase setelah beberapa percobaan. Cek URL/Secret/koneksi internet.', 'bad');
    }
  }
}

// Antrean sync: push/pull berjalan satu per satu (tidak tumpang tindih).
let syncChain_ = Promise.resolve();
let pushMenunggu_ = false, pullMenunggu_ = false;
function pushToFirebase(silent){
  if(pushMenunggu_) return syncChain_;
  pushMenunggu_ = true;
  syncChain_ = syncChain_.then(()=>{ pushMenunggu_ = false; return pushKeFirebase_(silent); })
    .catch(e=> logWarn_('Push gagal:', e));
  return syncChain_;
}


async function tarikDariFirebase_(manual){
  if(!SYNC.url){ if(manual) showToast('Isi dulu URL Firebase di menu Pengaturan.'); return; }
  if(!navigator.onLine){
    setSyncStatus('Sedang offline. Akan dicoba lagi otomatis begitu internet tersambung.', 'bad');
    if(manual) showToast('Sedang offline, coba lagi nanti.');
    return;
  }
  setSyncStatus('Menarik data dari Firebase…', 'busy');
  try{
    const res = await fetchDenganRetry_(buildFirebaseEndpoint_('t=' + Date.now()));
    const remote = await res.json(); // GET Firebase REST mengembalikan objek DB langsung, atau null kalau kosong
    if(remote && remote.error){
      setSyncStatus('Gagal menarik dari Firebase: ' + remote.error, 'bad');
      return;
    }
    if(remote && typeof remote === 'object' && Object.keys(remote).length){
      const remoteTime = remote.updatedAt || 0;
      const localTime = DB.updatedAt || 0;
      if(manual || isLocalDataEmpty() || remoteTime > localTime){
        // Jaring pengaman: simpan kondisi lokal SEBELUM ditimpa oleh data dari Firebase,
        // baik saat ditarik manual maupun otomatis oleh polling 45 detik.
        if(!isLocalDataEmpty()) simpanSnapshotDarurat('tarik data dari Firebase');
        if(manual && !isLocalDataEmpty()) unduhCadanganFile(DB, 'sebelum-tarik-firebase');
        const gabungLokal = adaPerubahanBelumTerkirim && !isLocalDataEmpty();
        if(gabungLokal){
          // Ada perubahan lokal yang belum terkirim: GABUNGKAN (jangan timpa), lalu kirim hasilnya.
          gabungkanRemoteKeDB_(remote);
          scheduleAutoPush();
        } else {
        DB = Object.assign(defaultDB(), remote);
        migrateKelasKelompok(DB);
        migrateKunciJawabanKelompok(DB);
        migrasiNamaSiswaTidakValid(DB);
        perbaikiDuplikatSiswaAkibatMerge(DB);
        bersihkanDuplikatDiDataUts_(DB);
        migrasiSiswaKeId_(DB); migrasiDaftarNamaV2_(DB);
        saveDB(false, false); // simpan apa adanya, pertahankan jam ubah asli dari remote
        }
        refreshAllDropdowns();
        gotoPage(currentPageId());
        setSyncStatus('Data diperbarui dari Firebase • ' + new Date().toLocaleTimeString('id-ID'), 'ok');
        if(manual) showToast(gabungLokal ? 'Data Firebase digabung dengan perubahan lokal yang belum terkirim.' : 'Data terbaru berhasil ditarik dari Firebase.');
      } else {
        setSyncStatus('Data di perangkat ini sudah paling baru.', 'ok');
      }
    } else {
      setSyncStatus('Belum ada data tersimpan di Firebase.', 'abu');
    }
  }catch(err){
    logWarn_('Gagal pull dari Firebase:', err);
    if(err && err.httpStatus >= 400 && err.httpStatus < 500){
      setSyncStatus('Firebase menolak permintaan ini (HTTP ' + err.httpStatus + (err.pesanServer ? ': ' + err.pesanServer : '') + '). Ini bukan masalah koneksi — cek Secret/Rules.', 'bad');
    } else {
      setSyncStatus('Gagal terhubung ke Firebase setelah beberapa percobaan. Cek URL/Secret/koneksi internet.', 'bad');
    }
  }
}

// Antrean sync: push/pull tidak boleh jalan bersamaan (timer, tombol manual, event online, dan polling).
function pullFromFirebase(manual){
  if(pullMenunggu_ && !manual) return syncChain_;
  pullMenunggu_ = true;
  syncChain_ = syncChain_.then(()=>{ pullMenunggu_ = false; return tarikDariFirebase_(manual); })
    .catch(e=> logWarn_('Pull gagal:', e));
  return syncChain_;
}

