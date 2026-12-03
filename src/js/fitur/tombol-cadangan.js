/* =========================================================================
   TOMBOL CADANGAN MENGAMBANG (muncul di semua tab)
   Supaya unduh/impor cadangan bisa dilakukan dari halaman mana pun,
   tanpa harus pindah ke tab Pengaturan dulu.
   ========================================================================= */
document.getElementById('fabToggle').addEventListener('click', ()=>{
  document.getElementById('fabMenu').classList.toggle('show');
});
document.getElementById('fabExport').addEventListener('click', ()=>{
  unduhCadanganFile(DB, 'cadangan-rekap-nilai');
  document.getElementById('fabMenu').classList.remove('show');
  showToast('Cadangan (.json) sudah diunduh.');
});
document.getElementById('fabImport').addEventListener('click', ()=>{
  document.getElementById('fabMenu').classList.remove('show');
  // Pakai kembali input file & validasi yang sama seperti di tab Pengaturan.
  document.getElementById('inputImportBackup').click();
});
// Tutup menu FAB kalau pengguna tap di luar area tombol.
document.addEventListener('click', (e)=>{
  const fab = document.getElementById('fabBackup');
  if(fab && !fab.contains(e.target)) document.getElementById('fabMenu').classList.remove('show');
});

