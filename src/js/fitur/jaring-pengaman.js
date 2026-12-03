/* =========================================================================
   JARING PENGAMAN DATA (diperbaiki)
   1) Snapshot darurat 1-slot di localStorage sebelum DB ditimpa (pull/impor/reset),
      supaya ada tombol "Pulihkan" instan tanpa perlu file backup.
   2) Untuk aksi yang dipicu manual oleh pengguna (bukan auto-poll diam-diam),
      juga otomatis unduh file cadangan .json sebagai jaring pengaman kedua.
   ========================================================================= */
const SAFETY_SNAPSHOT_KEY = 'appRekapNilaiSekolah_v2_safetySnapshots'; // sekarang berisi ARRAY (bukan 1 objek)
const MAX_SAFETY_SNAPSHOTS = 3; // simpan 3 kondisi terakhir sebelum aksi berisiko, bukan cuma 1
function ambilSemuaSnapshotDarurat(){
  try{
    const raw = bacaDariLocalStorage_(SAFETY_SNAPSHOT_KEY);
    if(!raw) return [];
    const parsed = JSON.parse(raw);
    if(Array.isArray(parsed)) return parsed;
    if(parsed && parsed.data) return [parsed]; // format lama (1 objek) sebelum jadi multi-slot
    return [];
  }catch(e){ return []; }
}
function simpanSnapshotDarurat(label){
  try{
    const daftar = ambilSemuaSnapshotDarurat();
    daftar.unshift({ts: Date.now(), label, data: DB});
    while(daftar.length > MAX_SAFETY_SNAPSHOTS) daftar.pop();
    tulisKeLocalStorage_(SAFETY_SNAPSHOT_KEY, JSON.stringify(daftar));
  }catch(e){
    logWarn_('Gagal membuat snapshot darurat (localStorage penuh):', e);
  }
}
function ambilSnapshotDarurat(){
  // Dipakai kode lain yang cuma butuh snapshot TERBARU (paling atas).
  const daftar = ambilSemuaSnapshotDarurat();
  return daftar.length ? daftar[0] : null;
}
async function pulihkanSnapshotDarurat(idx){
  const daftar = ambilSemuaSnapshotDarurat();
  const snap = daftar[idx||0];
  if(!snap){ showToast('Tidak ada snapshot darurat tersimpan.'); return; }
  const waktu = new Date(snap.ts).toLocaleString('id-ID');
  if(!(await confirmDialog('Pulihkan data ke kondisi sebelum aksi "'+snap.label+'" ('+waktu+')? Data saat ini akan tertimpa.', {confirmLabel:'Pulihkan', danger:true}))) return;
  DB = Object.assign(defaultDB(), snap.data);
  migrateKelasKelompok(DB);
  migrateKunciJawabanKelompok(DB);
  migrasiNamaSiswaTidakValid(DB);
  perbaikiDuplikatSiswaAkibatMerge(DB);
  bersihkanDuplikatDiDataUts_(DB);
  migrasiSiswaKeId_(DB); migrasiDaftarNamaV2_(DB);
  saveDB(); refreshAllDropdowns(); gotoPage('pengaturan');
  showToast('Data dipulihkan dari snapshot darurat.');
}
document.getElementById('inputImportBackup').addEventListener('change', (e)=>{
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = async ()=>{
    try{
      const parsed = JSON.parse(reader.result);
      // Validasi struktur minimal supaya file yang bukan cadangan aplikasi ini
      // (JSON valid tapi bentuknya salah) tidak diam-diam merusak data.
      const bentukValid = parsed && typeof parsed==='object' &&
        Array.isArray(parsed.mapelList) && Array.isArray(parsed.kelasList) && Array.isArray(parsed.tugas);
      if(!bentukValid){ alertDialog('File cadangan tidak dikenali (struktur tidak sesuai aplikasi ini).'); return; }
      if(!(await confirmDialog('Impor data ini akan menimpa data yang ada saat ini. Lanjutkan?', {confirmLabel:'Impor', danger:true}))) return;
      simpanSnapshotDarurat('impor cadangan');
      unduhCadanganFile(DB, 'sebelum-impor');
      DB = Object.assign(defaultDB(), parsed);
      migrateKelasKelompok(DB);
      migrateKunciJawabanKelompok(DB);
      migrasiNamaSiswaTidakValid(DB);
      perbaikiDuplikatSiswaAkibatMerge(DB);
      bersihkanDuplikatDiDataUts_(DB);
      migrasiSiswaKeId_(DB); migrasiDaftarNamaV2_(DB);
      saveDB(); refreshAllDropdowns(); gotoPage('pengaturan');
      showToast('Data berhasil diimpor.');
    }catch(err){ alertDialog('File cadangan tidak valid.'); }
  };
  reader.readAsText(file);
});
document.getElementById('namaSekolah').addEventListener('change', ()=>{
  DB.namaSekolah = document.getElementById('namaSekolah').value.trim();
  saveDB();
  showToast('Identitas sekolah disimpan.');
});
document.getElementById('namaGuru').addEventListener('change', ()=>{
  DB.namaGuru = document.getElementById('namaGuru').value.trim();
  saveDB();
  showToast('Nama guru disimpan.');
});
document.getElementById('headerCatatanPdf').addEventListener('change', ()=>{
  DB.headerCatatanPdf = document.getElementById('headerCatatanPdf').value.replace(/\r\n/g, '\n').trim();
  saveDB();
  showToast('Teks header PDF disimpan.');
});
document.getElementById('footerCatatanPdf').addEventListener('change', ()=>{
  DB.footerCatatanPdf = document.getElementById('footerCatatanPdf').value.replace(/\r\n/g, '\n').trim();
  saveDB();
  showToast('Catatan kaki PDF disimpan.');
});
document.getElementById('syncUrl').addEventListener('change', ()=>{
  SYNC.url = document.getElementById('syncUrl').value.trim();
  saveSyncConfig();
  showToast('URL Firebase disimpan.');
});
document.getElementById('btnSyncUseDefault').addEventListener('click', ()=>{
  document.getElementById('syncUrl').value = DEFAULT_SYNC_URL;
  SYNC.url = DEFAULT_SYNC_URL;
  saveSyncConfig();
  showToast('URL Firebase bawaan sudah dipasang.');
});
document.getElementById('syncSecret').addEventListener('change', ()=>{
  SYNC.secret = document.getElementById('syncSecret').value.trim();
  saveSyncConfig();
  showToast('Secret Firebase disimpan.');
});
document.getElementById('syncAuto').addEventListener('change', ()=>{
  SYNC.auto = document.getElementById('syncAuto').checked;
  saveSyncConfig();
});
document.getElementById('btnSyncPush').addEventListener('click', ()=> pushToFirebase(false));
document.getElementById('btnSyncPull').addEventListener('click', async ()=>{
  if(!(await confirmDialog('Menarik data dari Firebase akan MENIMPA data di perangkat ini dengan data dari Firebase. Lanjutkan?', {confirmLabel:'Tarik', danger:true}))) return;
  pullFromFirebase(true);
});
document.getElementById('btnResetSemua').addEventListener('click', async ()=>{
  if(!(await confirmDialog('Yakin ingin menghapus SEMUA data dan mengembalikan ke data awal? Tindakan ini tidak bisa dibatalkan.', {confirmLabel:'Hapus Semua', danger:true}))) return;
  if(!(await confirmDialog('Konfirmasi sekali lagi: cadangan otomatis akan diunduh sebelum reset. Lanjutkan menghapus semua data?', {confirmLabel:'Ya, Reset', danger:true}))) return;
  simpanSnapshotDarurat('reset semua data');
  unduhCadanganFile(DB, 'sebelum-reset');
  DB = defaultDB();
  saveDB(); refreshAllDropdowns(); gotoPage('pengaturan');
  showToast('Semua data direset. Cadangan sebelum reset sudah diunduh & snapshot darurat tersimpan.');
});

