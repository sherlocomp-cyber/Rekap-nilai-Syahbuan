/* =========================================================================
   PENGATURAN: MAPEL & KELAS
   ========================================================================= */
function renderStorageInfo(){
  const box = document.getElementById('storageInfoBox');
  if(!box) return;
  const json = JSON.stringify(DB);
  const sizeKB = Math.round((json.length / 1024) * 10) / 10;
  const jumlahTugas = DB.tugas.length;
  const jumlahSiswa = DB.kelasList.reduce((a,k)=>a+k.siswa.length, 0);
  let jumlahIsianHarian = 0;
  Object.values(DB.nilaiHarian||{}).forEach(obj=>{
    jumlahIsianHarian += Object.values(obj).filter(v=>v!==null && v!==undefined && v!=='').length;
  });
  const persen = Math.min(100, Math.round((sizeKB/STORAGE_WARN_KB)*100));
  const warn = sizeKB > STORAGE_WARN_KB;
  box.innerHTML = `
    <div class="row" style="gap:16px;">
      <div class="field" style="min-width:110px;flex:0;"><label>Ukuran data</label><div style="font-size:16px;font-weight:700;color:${warn?'var(--merah)':'var(--hijau-tua)'};">${sizeKB} KB</div></div>
      <div class="field" style="min-width:110px;flex:0;"><label>Jumlah siswa</label><div style="font-size:16px;font-weight:700;">${jumlahSiswa}</div></div>
      <div class="field" style="min-width:110px;flex:0;"><label>Jumlah tugas</label><div style="font-size:16px;font-weight:700;">${jumlahTugas}</div></div>
      <div class="field" style="min-width:110px;flex:0;"><label>Nilai harian terisi</label><div style="font-size:16px;font-weight:700;">${jumlahIsianHarian}</div></div>
    </div>
    <div style="background:#eef0f1;border-radius:8px;height:8px;overflow:hidden;margin-top:4px;">
      <div style="width:${persen}%;height:100%;background:${warn?'var(--merah)':'var(--hijau)'};"></div>
    </div>
    <small class="hint">${warn
      ? '⚠️ Data sudah cukup besar. Pertimbangkan mengunduh cadangan lalu arsipkan/hapus data semester/tahun ajaran lama agar aplikasi tetap ringan.'
      : 'Masih sangat longgar dari batas aman penyimpanan browser (~5.000-10.000 KB tergantung perangkat).'}</small>`;
}

function renderBackupReminder(){
  const box = document.getElementById('backupReminderBox');
  if(!box) return;
  const last = Number(lsGet_(LAST_BACKUP_KEY) || 0);
  if(!last){
    box.innerHTML = '<span class="pill merah">Belum pernah unduh cadangan manual</span>';
    return;
  }
  const hari = Math.floor((Date.now()-last) / 86400000);
  if(hari >= 7){
    box.innerHTML = `<span class="pill merah">Terakhir backup ${hari} hari lalu — sebaiknya unduh cadangan baru</span>`;
  } else {
    box.innerHTML = `<span class="pill hijau">Terakhir backup ${hari===0?'hari ini':hari+' hari lalu'}</span>`;
  }
}
function renderSafetySnapshotBox(){
  const box = document.getElementById('safetySnapshotBox');
  if(!box) return;
  const daftar = ambilSemuaSnapshotDarurat();
  if(!daftar.length){ box.innerHTML = ''; return; }
  box.innerHTML = `<div class="col-config">
    <small class="hint">🛟 ${daftar.length} snapshot darurat tersimpan otomatis di perangkat ini (paling baru di atas):</small>
    <div class="btn-row" style="flex-direction:column;align-items:stretch;">
      ${daftar.map((snap,i)=>`
        <button class="btn secondary" data-restore-snap="${i}" style="text-align:left;">
          ↩️ ${escapeHtml(snap.label)} — ${new Date(snap.ts).toLocaleString('id-ID')}
        </button>`).join('')}
    </div>
  </div>`;
  box.querySelectorAll('[data-restore-snap]').forEach(btn=>{
    btn.addEventListener('click', ()=> pulihkanSnapshotDarurat(+btn.dataset.restoreSnap));
  });
}

function renderPengaturan(){
  document.getElementById('syncUrl').value = SYNC.url || '';
  document.getElementById('syncSecret').value = SYNC.secret || '';
  document.getElementById('syncAuto').checked = !!SYNC.auto;
  document.getElementById('namaSekolah').value = DB.namaSekolah || '';
  document.getElementById('namaGuru').value = DB.namaGuru || '';
  document.getElementById('headerCatatanPdf').value = DB.headerCatatanPdf || '';
  document.getElementById('footerCatatanPdf').value = DB.footerCatatanPdf || '';
  renderStorageInfo();
  renderBackupReminder();
  renderSafetySnapshotBox();
  const mBox = document.getElementById('mapelListBox');
  mBox.innerHTML = DB.mapelList.map((m,i)=>`
    <div class="row" style="align-items:center;margin-bottom:6px;">
      <input type="text" data-idx="${i}" class="mapelEditInput" value="${escapeHtml(m)}" style="flex:1;">
      <button class="btn danger" data-del-mapel="${i}" style="max-width:90px;">Hapus</button>
    </div>`).join('') || '<div class="empty-note">Belum ada mapel.</div>';

  mBox.querySelectorAll('.mapelEditInput').forEach(inp=>{
    inp.addEventListener('change', ()=>{
      const idx = +inp.dataset.idx;
      const oldName = DB.mapelList[idx];
      const newName = inp.value.trim();
      if(!newName){ inp.value = oldName; return; }
      tandaiHapus_(DB,'mapel',oldName); tandaiHidup_(DB,'mapel',newName);
      DB.mapelList[idx] = newName;
      // update referensi di uts & tugas
      renameMapelReferences(oldName, newName);
      saveDB(); refreshAllDropdowns(); showToast('Mapel diperbarui.');
    });
  });
  mBox.querySelectorAll('[data-del-mapel]').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const idx = +btn.dataset.delMapel;
      if(!(await confirmDialog('Hapus mapel "'+DB.mapelList[idx]+'"? Data nilai terkait tidak dihapus otomatis.', {confirmLabel:'Hapus', danger:true}))) return;
      const namaMapel = DB.mapelList[idx];
      tandaiHapus_(DB,'mapel',namaMapel);
      DB.mapelList.splice(idx,1);
      saveDB(); refreshAllDropdowns(); renderPengaturan();
      tawarkanUndo_('Mapel "'+namaMapel+'" dihapus.', ()=>{
        if(DB.mapelList.indexOf(namaMapel) === -1) DB.mapelList.splice(Math.min(idx, DB.mapelList.length), 0, namaMapel);
        tandaiHidup_(DB,'mapel',namaMapel);   // tombstone jadi negatif -> menang atas penghapusan di perangkat lain
        saveDB(); refreshAllDropdowns(); renderPengaturan(); showToast('Mapel dipulihkan.');
      });
    });
  });

  const kBox = document.getElementById('kelasListBox');
  kBox.innerHTML = DB.kelasList.map((k,i)=>`
    <div class="kelas-block">
      <div class="head">
        <input type="text" class="kelasNamaInput" data-idx="${i}" value="${escapeHtml(k.nama)}" placeholder="Nama kelas">
        <input type="text" class="kelasKelompokInput" data-idx="${i}" value="${escapeHtml(k.kelompok||'')}" placeholder="Kelompok paralel" style="max-width:150px;">
        <button class="btn danger" data-del-kelas="${i}">Hapus kelas</button>
      </div>
      <small class="hint">${k.siswa.length} siswa — satu nama per baris. Kelas dengan kode "Kelompok paralel" yang SAMA (mis. sama-sama isi "3") akan otomatis berbagi tugas yang sama.</small>
      <textarea class="kelasSiswaInput" data-idx="${i}">${escapeHtml(k.siswa.map(s=>s.nama).join('\n'))}</textarea>
    </div>`).join('') || '<div class="empty-note">Belum ada kelas.</div>';

  kBox.querySelectorAll('.kelasNamaInput').forEach(inp=>{
    inp.addEventListener('change', ()=>{
      const idx = +inp.dataset.idx;
      const val = inp.value.trim();
      if(!val){ inp.value = DB.kelasList[idx].nama; return; }
      DB.kelasList[idx].nama = val;
      saveDB(); refreshAllDropdowns(); showToast('Nama kelas diperbarui.');
    });
  });
  kBox.querySelectorAll('.kelasKelompokInput').forEach(inp=>{
    inp.addEventListener('change', ()=>{
      const idx = +inp.dataset.idx;
      const val = inp.value.trim() || DB.kelasList[idx].nama;
      DB.kelasList[idx].kelompok = val;
      saveDB(); refreshAllDropdowns(); showToast('Kelompok paralel diperbarui.');
    });
  });
  kBox.querySelectorAll('.kelasSiswaInput').forEach(ta=>{
    ta.addEventListener('change', ()=>{
      const idx = +ta.dataset.idx;
      const mentah = ta.value.split('\n').map(s=>bersihkanNamaSiswa_(s)).filter(Boolean);
      // Buang baris yang PERSIS sama (nama kembar tak sengaja ke-paste/ketik
      // dua kali) SEBELUM disimpan, supaya tidak ada dua baris di tabel
      // nilai untuk satu siswa yang sama. Perbandingan tidak peka
      // huruf besar/kecil (mis. "Budi" & "BUDI" dianggap satu orang).
      const terlihat = new Set();
      const namaBersih = [];
      let jumlahBuang = 0;
      mentah.forEach(nama=>{
        const kunci = nama.toLowerCase();
        if(terlihat.has(kunci)){ jumlahBuang++; return; }
        terlihat.add(kunci);
        namaBersih.push(nama);
      });
      // Cocokkan tiap baris dengan siswa yang SUDAH ADA di kelas ini (lewat
      // nama, tidak peka huruf besar/kecil) supaya id lamanya dipertahankan
      // — id itulah yang menjaga nilai UTS tetap terhubung ke siswa yang
      // sama & mencegah duplikat saat sinkron (lihat migrasiSiswaKeId_).
      // Baris yang namanya benar-benar baru diberi id baru. Siswa lama yang
      // barisnya dihapus dari sini TIDAK ikut menghapus nilai yang sudah
      // tersimpan untuknya di tempat lain (sama seperti perilaku sebelumnya).
      const siswaLama = DB.kelasList[idx].siswa || [];
      const petaLama = new Map(siswaLama.map(s=>[bersihkanNamaSiswa_(s.nama).toLowerCase(), s]));
      const list = namaBersih.map(nama=>{
        const cocok = petaLama.get(nama.toLowerCase());
        const baru = {id: cocok ? cocok.id : uid(), nama};
        if(cocok && cocok.jk) baru.jk = cocok.jk; // pertahankan jenis kelamin (L/P)
        return baru;
      });
      { const idBaru_ = new Set(list.map(x=>x.id)); siswaLama.forEach(x=>{ if(x && x.id && !idBaru_.has(x.id)) tandaiHapus_(DB,'siswa',x.id); }); }
      DB.kelasList[idx].siswa = list;
      ta.value = list.map(s=>s.nama).join('\n');
      saveDB();
      showToast(jumlahBuang ? ('Daftar siswa diperbarui ('+jumlahBuang+' nama kembar/ganda dihapus otomatis).') : 'Daftar siswa diperbarui.');
    });
  });
  kBox.querySelectorAll('[data-del-kelas]').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const idx = +btn.dataset.delKelas;
      if(!(await confirmDialog('Hapus kelas "'+DB.kelasList[idx].nama+'"? Data nilai terkait tidak dihapus otomatis.', {confirmLabel:'Hapus', danger:true}))) return;
      const kelasObj = DB.kelasList[idx];
      const delId = kelasObj.id;
      tandaiHapus_(DB,'kelas',delId);
      DB.kelasList.splice(idx,1);
      saveDB(); refreshAllDropdowns(); renderPengaturan();
      tawarkanUndo_('Kelas "'+kelasObj.nama+'" dihapus.', ()=>{
        if(!DB.kelasList.some(k=> k && k.id === delId)) DB.kelasList.splice(Math.min(idx, DB.kelasList.length), 0, kelasObj);
        tandaiHidup_(DB,'kelas',delId);
        saveDB(); refreshAllDropdowns(); renderPengaturan(); showToast('Kelas dipulihkan.');
      });
    });
  });

}
function renameMapelReferences(oldName, newName){
  if(oldName===newName) return;
  try{
    const rc = raporKonfig_();
    if(rc.perMapel && rc.perMapel[oldName]){ rc.perMapel[newName] = rc.perMapel[oldName]; delete rc.perMapel[oldName]; DB.raporKonfigJson = JSON.stringify(normalisasiRaporKonfig_(rc)); }
  }catch(e){}
  try{   // daftar materi per TP ikut berganti nama mapel
    const mo = materiTPAll_(); let adaUbah = false;
    Object.keys(mo).forEach(k=>{ if(k.startsWith(oldName+'||')){ mo[newName+'||'+k.slice(oldName.length+2)] = mo[k]; delete mo[k]; adaUbah = true; } });
    if(adaUbah) DB.materiTPJson = JSON.stringify(mo);
  }catch(e){}
  semuaEntriUts_(DB).forEach(({key:k, store, ujianId})=>{
    if(k.startsWith(oldName+'||')){
      const kBaru = k.replace(oldName+'||', newName+'||');
      const pre = ujianId===UJIAN_DEFAULT_ID ? '' : ujianId+'@@';
      const jenis = ujianId===UJIAN_DEFAULT_ID ? 'uts' : 'utsl';
      store[kBaru] = store[k];
      tandaiHapus_(DB,jenis,pre+k); tandaiHidup_(DB,jenis,pre+kBaru);
      delete store[k];
    }
  });
  DB.tugas.forEach(t=>{ if(t.mapel===oldName) t.mapel=newName; });
  Object.keys(DB.hnKolomConfig).forEach(k=>{
    if(k.startsWith(oldName+'||')){
      DB.hnKolomConfig[k.replace(oldName+'||', newName+'||')] = DB.hnKolomConfig[k];
      tandaiHapus_(DB,'hnkol',k); tandaiHidup_(DB,'hnkol',k.replace(oldName+'||', newName+'||'));
      delete DB.hnKolomConfig[k];
    }
  });
}

document.getElementById('btnTambahMapel').addEventListener('click', ()=>{
  const inp = document.getElementById('inputMapelBaru');
  const val = inp.value.trim();
  if(!val) return;
  if(DB.mapelList.includes(val)){ showToast('Mapel sudah ada.'); return; }
  tandaiHidup_(DB,'mapel',val);
  DB.mapelList.push(val);
  inp.value='';
  saveDB(); refreshAllDropdowns(); renderPengaturan(); showToast('Mapel ditambahkan.');
});
document.getElementById('btnTambahKelas').addEventListener('click', ()=>{
  const inp = document.getElementById('inputKelasBaru');
  const val = inp.value.trim();
  if(!val) return;
  let id = val.replace(/\s+/g,'_');
  let base = id, n=1;
  while(DB.kelasList.some(k=>k.id===id)){ id = base+'_'+(++n); }
  tandaiHidup_(DB,'kelas',id);
  DB.kelasList.push({id, nama:val, kelompok:val, siswa:[]});
  inp.value='';
  saveDB(); refreshAllDropdowns(); renderPengaturan(); showToast('Kelas ditambahkan.');
});

document.getElementById('btnBersihkanDuplikat').addEventListener('click', ()=>{
  const hasilBox = document.getElementById('bersihkanDuplikatHasil');
  window._duplikatSiswaDigabungLog = null;
  window._namaSiswaDibersihkanLog = null;
  window._duplikatUtsDigabungLog = null;
  migrasiNamaSiswaTidakValid(DB);
  perbaikiDuplikatSiswaAkibatMerge(DB);
  bersihkanDuplikatDiDataUts_(DB);
  const logDup = window._duplikatSiswaDigabungLog;
  const logNama = window._namaSiswaDibersihkanLog;
  const logUts = window._duplikatUtsDigabungLog;
  window._duplikatSiswaDigabungLog = null;
  window._namaSiswaDibersihkanLog = null;
  window._duplikatUtsDigabungLog = null;
  if((!logDup || !logDup.length) && (!logNama || !logNama.length) && (!logUts || !logUts.length)){
    hasilBox.innerHTML = '✅ Tidak ada nama siswa duplikat yang ditemukan. Daftar siswa sudah bersih.';
    showToast('Tidak ada duplikat ditemukan — daftar sudah bersih.');
    return;
  }
  saveDB(); refreshAllDropdowns(); renderPengaturan();
  // Kalau sedang membuka tab Nilai UTS/STS, gambar ulang tabelnya juga
  // supaya baris hantu yang baru dihapus langsung hilang dari layar tanpa
  // perlu pindah tab dulu.
  if(typeof drawUtsTable === 'function' && document.getElementById('page-uts') && document.getElementById('page-uts').classList.contains('active')) drawUtsTable();
  const baris = [];
  if(logDup && logDup.length){
    const jumlahSiswaBeda = new Set(logDup.map(x=>x.ke)).size;
    baris.push('⚠️ '+logDup.length+' entri duplikat di roster kelas ('+jumlahSiswaBeda+' nama siswa) digabungkan kembali:');
    baris.push('<ul style="margin:6px 0 0 18px;padding:0;">' + logDup.map(x=>'<li>"'+x.gabung+'" → digabung ke "'+x.ke+'" (kelas '+x.kelas+')</li>').join('') + '</ul>');
  }
  if(logUts && logUts.length){
    const jumlahSiswaBedaUts = new Set(logUts.map(x=>x.ke)).size;
    baris.push('⚠️ '+logUts.length+' baris hantu di data Nilai UTS/STS ('+jumlahSiswaBedaUts+' nama siswa) digabungkan kembali:');
    baris.push('<ul style="margin:6px 0 0 18px;padding:0;">' + logUts.map(x=>'<li>"'+x.gabung+'" → digabung ke "'+x.ke+'" (data '+x.data+')</li>').join('') + '</ul>');
  }
  if(logNama && logNama.length){
    baris.push('ℹ️ '+logNama.length+' nama dengan karakter tidak valid dirapikan.');
  }
  hasilBox.innerHTML = baris.join('');
  showToast('Pembersihan selesai — cek hasilnya di bawah tombol.');
});

// Diekstrak jadi fungsi dipakai ulang oleh tombol manual & oleh cadangan
// otomatis sebelum aksi berisiko (impor / tarik dari Firebase / reset).
function unduhCadanganFile(sourceData, labelFile){
  const blob = new Blob([JSON.stringify(sourceData,null,2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (labelFile||'cadangan-rekap-nilai')+'-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.json';
  a.click();
  lsSet_(LAST_BACKUP_KEY, String(Date.now()));
  renderStorageInfo();
}
document.getElementById('btnExportBackup').addEventListener('click', ()=>{
  unduhCadanganFile(DB, 'cadangan-rekap-nilai');
});

