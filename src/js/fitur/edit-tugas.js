/* =========================================================================
   EDIT TUGAS
   ========================================================================= */
let editingTugasId = null;
function mulaiEditTugas(t){
  editingTugasId = t.id;
  document.getElementById('tgMapel').value = t.mapel;
  document.getElementById('tgKelompok').value = t.kelompok;
  if(tgIkuti_()) drawTugasList();
  document.getElementById('tgTP').value = t.tp;
  document.getElementById('tgNama').value = t.nama;
  document.getElementById('tgNilaiMaks').value = t.nilaiMaks;
  document.getElementById('tgTanggal').value = t.tanggal || '';
  document.getElementById('tgKeterangan').value = t.keterangan || '';
  document.getElementById('tgJenis').value = t.jenis;
  toggleJenisBoxes();
  if(t.jenis==='skala'){ document.getElementById('tgSkalaMax').value = t.skalaMax; }
  if(t.jenis==='checklist'){
    document.getElementById('tgChecklistNilai').value = t.checklistNilai;
    document.getElementById('tgChecklistNilaiTidak').value = (t.checklistNilaiTidak!==undefined && t.checklistNilaiTidak!==null) ? t.checklistNilaiTidak : 0;
  }
  if(t.jenis==='predikat'){
    document.getElementById('tgPredikatBawah').value = t.predikatBawah;
    document.getElementById('tgPredikatAtas').value = t.predikatAtas;
  }
  if(t.jenis==='skorsoal'){ document.getElementById('tgJumlahSoal').value = t.jumlahSoal || 10; }
  if(isPilihan_(t.jenis)){ renderPilihanInputs_(t.jenis, t.pilihanNilai); }
  setModeNilaiDariTugas_(t);
  document.getElementById('tgFormTitle').textContent = 'Edit Tugas: ' + t.nama;
  document.getElementById('btnSimpanTugas').textContent = '💾 Update Tugas';
  document.getElementById('btnBatalEditTugas').style.display = '';
  document.querySelector('#page-setuptugas .card').scrollIntoView({behavior:'smooth', block:'start'});
}
function batalEditTugas(){
  editingTugasId = null;
  document.getElementById('tgFormTitle').textContent = 'Tambah Tugas Baru';
  document.getElementById('btnSimpanTugas').textContent = '+ Simpan Tugas';
  document.getElementById('btnBatalEditTugas').style.display = 'none';
  setModeNilaiDariTugas_(null);
  document.getElementById('tgNama').value = '';
  document.getElementById('tgKeterangan').value = '';
}
document.getElementById('btnBatalEditTugas').addEventListener('click', batalEditTugas);
function duplikatTugas(t){
  editingTugasId = null; // duplikat selalu jadi tugas BARU, bukan edit tugas asal
  document.getElementById('tgMapel').value = t.mapel;
  document.getElementById('tgKelompok').value = t.kelompok;
  if(tgIkuti_()) drawTugasList();
  document.getElementById('tgTP').value = t.tp;
  document.getElementById('tgNama').value = t.nama;
  document.getElementById('tgNilaiMaks').value = t.nilaiMaks;
  document.getElementById('tgTanggal').value = new Date().toISOString().slice(0,10);
  document.getElementById('tgKeterangan').value = t.keterangan || '';
  document.getElementById('tgJenis').value = t.jenis;
  toggleJenisBoxes();
  if(t.jenis==='skala'){ document.getElementById('tgSkalaMax').value = t.skalaMax; }
  if(t.jenis==='checklist'){
    document.getElementById('tgChecklistNilai').value = t.checklistNilai;
    document.getElementById('tgChecklistNilaiTidak').value = (t.checklistNilaiTidak!==undefined && t.checklistNilaiTidak!==null) ? t.checklistNilaiTidak : 0;
  }
  if(t.jenis==='predikat'){
    document.getElementById('tgPredikatBawah').value = t.predikatBawah;
    document.getElementById('tgPredikatAtas').value = t.predikatAtas;
  }
  if(t.jenis==='skorsoal'){ document.getElementById('tgJumlahSoal').value = t.jumlahSoal || 10; }
  if(isPilihan_(t.jenis)){ renderPilihanInputs_(t.jenis, t.pilihanNilai); }
  setModeNilaiDariTugas_(t);
  document.getElementById('tgFormTitle').textContent = 'Tambah Tugas Baru (Duplikat dari "' + t.nama + '")';
  document.getElementById('btnSimpanTugas').textContent = '+ Simpan Tugas';
  document.getElementById('btnBatalEditTugas').style.display = 'none';
  document.querySelector('#page-setuptugas .card').scrollIntoView({behavior:'smooth', block:'start'});
  showToast('Data tugas disalin. Ubah seperlunya (mis. tanggal) lalu simpan.');
}

