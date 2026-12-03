/* =========================================================================
   REKAP REMEDIAL (BERDASARKAN NILAI AKHIR UJIAN / UTS-STS, SEMUA MAPEL)
   ========================================================================= */
// Sama seperti Rapor Ringkas (per kelas, semua mapel dalam satu tabel), tapi
// sumber nilainya adalah Nilai Akhir Ujian (UTS/STS) — bukan rata-rata tugas
// harian — supaya jelas mapel mana yang perlu diremedial berdasarkan hasil
// ujian siswa. KKM bisa diatur (disimpan per-aplikasi, dipakai lagi lain kali).
function renderRemedial(){
  isiSelectUjian_();
  fillKelasSelect(document.getElementById('remKelas'));
  if(DB.remedialKKM===undefined || DB.remedialKKM===null) DB.remedialKKM = 70;
  document.getElementById('remKKM').value = DB.remedialKKM;
  drawRemedial();
}
function currentRemSel(){
  return {
    kelas: document.getElementById('remKelas').value,
    kkm: Math.max(0, Math.min(100, +document.getElementById('remKKM').value || 70))
  };
}
function drawRemedial(){
  const {kelas, kkm} = currentRemSel();
  const wrap = document.querySelector('#page-remedial .table-wrap');
  const ringkasBox = document.getElementById('remRingkasanBox');
  if(!kelas){
    document.getElementById('remTable').innerHTML = '';
    wrap.innerHTML = '<div class="empty-note">Pilih kelas terlebih dahulu.</div>';
    if(ringkasBox) ringkasBox.textContent = '';
    return;
  }
  const siswaAll = getSiswaList(kelas).map(s=>s.nama);
  const cari = (document.getElementById('remCariSiswa').value||'').trim().toLowerCase();
  const hanyaRemedial = document.getElementById('remHanyaRemedial').checked;
  // Hanya mapel yang sudah punya data Ujian (UTS/STS) untuk kelas ini yang
  // ditampilkan sebagai kolom, supaya tabel tidak penuh kolom kosong.
  const mapelRelevan = DB.mapelList.filter(m => !!peekUtsData(m, kelas));

  if(mapelRelevan.length===0){
    document.getElementById('remTable').innerHTML = '';
    wrap.innerHTML = '<div class="empty-note">Belum ada nilai Ujian (UTS/STS) yang diisi untuk kelas ini di mapel manapun. Isi dulu di menu "Nilai UTS/STS".</div>';
    if(ringkasBox) ringkasBox.textContent = '';
    return;
  }
  if(!document.getElementById('remTable')){
    wrap.innerHTML = '<table id="remTable"><thead></thead><tbody></tbody></table>';
  }

  // Hitung dulu untuk SEMUA siswa kelas (bukan hasil filter), supaya ringkasan
  // jumlah siswa remedial tetap akurat walau lagi mencari nama / mengaktifkan
  // filter "hanya remedial".
  const rowsData = siswaAll.map(nama=>{
    const remedialMapel = [];
    const cells = mapelRelevan.map(m=>{
      const utsData = peekUtsData(m, kelas);
      const {akhir} = hitungNilaiStsSiswa(utsData, nama);
      if(akhir===null) return {html:'<td>-</td>'};
      const lulus = akhir >= kkm;
      if(!lulus) remedialMapel.push(m);
      return {html:`<td class="${lulus?'ok':'bad'}">${akhir}</td>`};
    });
    return {nama, cells, remedialMapel};
  });
  const totalRemedialSiswa = rowsData.filter(r=>r.remedialMapel.length>0).length;

  let filtered = rowsData.filter(r=>
    (!cari || r.nama.toLowerCase().includes(cari)) &&
    (!hanyaRemedial || r.remedialMapel.length>0)
  );

  let thead = '<tr><th>No</th><th>Nama Siswa</th>' + mapelRelevan.map(m=>`<th>${escapeHtml(m)}</th>`).join('')
    + '<th>Jumlah Remedial</th><th>Mapel yang Perlu Remedial</th></tr>';
  let tbody = '';
  if(filtered.length===0){
    tbody = `<tr><td colspan="${mapelRelevan.length+4}" class="empty-note">Tidak ada siswa yang cocok dengan pencarian/filter saat ini.</td></tr>`;
  }
  filtered.forEach((r, idx)=>{
    const cellsHtml = r.cells.map(c=>c.html).join('');
    const jumlah = r.remedialMapel.length;
    const daftarHtml = jumlah>0
      ? `<span class="pill merah">${r.remedialMapel.map(escapeHtml).join(', ')}</span>`
      : `<span class="pill hijau">Tuntas semua</span>`;
    tbody += `<tr><td>${idx+1}</td><td class="nama">${escapeHtml(r.nama)}</td>${cellsHtml}`
      + `<td class="${jumlah>0?'bad':'ok'}"><strong>${jumlah}</strong></td>`
      + `<td style="text-align:left;white-space:normal;min-width:220px;">${daftarHtml}</td></tr>`;
  });
  document.getElementById('remTable').innerHTML = `<thead>${thead}</thead><tbody>${tbody}</tbody>`;
  if(ringkasBox){
    ringkasBox.textContent = `${totalRemedialSiswa} dari ${rowsData.length} siswa perlu remedial (KKM ${kkm}). Mapel yang dicek: ${mapelRelevan.join(', ')}.`;
  }
}
document.getElementById('remKelas').addEventListener('change', drawRemedial);
document.getElementById('remKKM').addEventListener('change', ()=>{
  DB.remedialKKM = Math.max(0, Math.min(100, +document.getElementById('remKKM').value || 70));
  saveDB();
  drawRemedial();
});
document.getElementById('remCariSiswa').addEventListener('input', debounce_(drawRemedial, CARI_DEBOUNCE_MS));
document.getElementById('remHanyaRemedial').addEventListener('change', drawRemedial);
document.getElementById('btnRemExportExcel').addEventListener('click', ()=> exportTableToExcel('remTable', 'Rekap_Remedial'));
document.getElementById('btnRemExportPDF').addEventListener('click', ()=>{
  const {kelas, kkm} = currentRemSel();
  exportTableToPDF('remTable', 'Rekap_Remedial', `Rekap Remedial (${namaUjianAktif_()}) - Kelas ${kelas||''} - KKM ${kkm}`);
});

