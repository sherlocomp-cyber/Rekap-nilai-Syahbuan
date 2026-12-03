/* =========================================================================
   REKAP PENGERJAAN TUGAS
   ========================================================================= */
function renderRekapTugas(){
  fillMapelSelect(document.getElementById('rtMapel'));
  fillKelasSelect(document.getElementById('rtKelas'));
  drawRekapTugas();
}
function currentRtSel(){ return {mapel: document.getElementById('rtMapel').value, kelas: document.getElementById('rtKelas').value}; }
function drawRekapTugas(){
  const {mapel, kelas} = currentRtSel();
  const table = document.getElementById('rtTable');
  if(!mapel || !kelas){ table.innerHTML=''; return; }
  const siswaAll = getSiswaList(kelas).map(s=>s.nama);
  const cari = (document.getElementById('rtCariSiswa').value||'').trim().toLowerCase();
  const siswa = cari ? siswaAll.filter(n=> n.toLowerCase().includes(cari)) : siswaAll;
  const kelasObjRt = getKelasObj(kelas);
  const tugasRelevan = DB.tugas.filter(t=>t.mapel===mapel && kelasObjRt && t.kelompok===kelasObjRt.kelompok)
    .slice().sort((a,b)=>(a.tanggal||'').localeCompare(b.tanggal||''));

  if(tugasRelevan.length===0){
    table.innerHTML='';
    document.querySelector('#page-rekaptugas .table-wrap').innerHTML = '<div class="empty-note">Belum ada tugas untuk mapel & kelas ini.</div>';
    return;
  }
  if(!document.getElementById('rtTable')){
    document.querySelector('#page-rekaptugas .table-wrap').innerHTML = '<table id="rtTable"><thead></thead><tbody></tbody></table>';
  }

  let thead = '<tr><th>No</th><th>Nama Siswa</th>' + tugasRelevan.map(t=>`<th>${escapeHtml(t.nama)}<br><small>TP${t.tp}</small></th>`).join('') + '<th>Selesai</th></tr>';
  let tbody = '';
  if(siswa.length===0){
    tbody = `<tr><td colspan="${tugasRelevan.length+3}" class="empty-note">Tidak ada siswa yang cocok dengan pencarian "${escapeHtml(cari)}".</td></tr>`;
  }
  siswa.forEach((nama, idx)=>{
    let done = 0;
    let cells = tugasRelevan.map(t=>{
      const raw = (DB.nilaiHarian[t.id]||{})[nama];
      const stt = hnIsStatus_(raw);
      const filled = raw!==undefined && raw!==null && raw!=='' && !stt;
      if(filled) done++;
      return `<td class="${filled?'ok':'bad'}" ${stt?`title="${HN_STATUS[raw]}"`:''}>${stt ? raw : (filled? '✓' : '✗')}</td>`;
    }).join('');
    tbody += `<tr><td>${idx+1}</td><td class="nama">${escapeHtml(nama)}</td>${cells}<td><span class="pill ${done===tugasRelevan.length?'hijau':(done===0?'merah':'abu')}">${done}/${tugasRelevan.length}</span></td></tr>`;
  });
  document.getElementById('rtTable').innerHTML = `<thead>${thead}</thead><tbody>${tbody}</tbody>`;
}
document.getElementById('rtMapel').addEventListener('change', drawRekapTugas);
document.getElementById('rtKelas').addEventListener('change', drawRekapTugas);
document.getElementById('rtCariSiswa').addEventListener('input', debounce_(drawRekapTugas, CARI_DEBOUNCE_MS));
document.getElementById('btnRtExportExcel').addEventListener('click', ()=> exportTableToExcel('rtTable', 'Rekap_Pengerjaan_Tugas'));
document.getElementById('btnRtExportPDF').addEventListener('click', ()=>{
  const {mapel,kelas} = currentRtSel();
  exportTableToPDF('rtTable', 'Rekap_Pengerjaan_Tugas', `Rekap Pengerjaan Tugas - ${mapel||''} - Kelas ${kelas||''}`);
});

