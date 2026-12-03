/* =========================================================================
   REKAP NILAI PER MAPEL (per TP)
   ========================================================================= */
function renderRekapMapel(){
  isiSelectUjian_();
  fillMapelSelect(document.getElementById('rmMapel'));
  fillKelasSelect(document.getElementById('rmKelas'));
  drawRekapMapel();
}
function currentRmSel(){ return {mapel: document.getElementById('rmMapel').value, kelas: document.getElementById('rmKelas').value}; }
function drawRekapMapel(){
  const {mapel, kelas} = currentRmSel();
  const table = document.getElementById('rmTable');
  const chartCard = document.getElementById('rmChartCard');
  if(!mapel || !kelas){ table.innerHTML=''; if(chartCard) chartCard.style.display='none'; return; }
  const siswaAll = getSiswaList(kelas).map(s=>s.nama);
  const cari = (document.getElementById('rmCariSiswa').value||'').trim().toLowerCase();
  const siswa = cari ? siswaAll.filter(n=> n.toLowerCase().includes(cari)) : siswaAll;
  const kelasObjRm = getKelasObj(kelas);
  const tugasRelevan = DB.tugas.filter(t=>t.mapel===mapel && kelasObjRm && t.kelompok===kelasObjRm.kelompok);
  const tpSet = [...new Set(tugasRelevan.map(t=>t.tp))].sort((a,b)=>a-b);

  if(tpSet.length===0){
    table.innerHTML = '';
    if(chartCard) chartCard.style.display='none';
    document.querySelector('#page-rekapmapel .table-wrap').innerHTML = '<div class="empty-note">Belum ada tugas untuk mapel & kelas ini. Tambahkan tugas di menu "Setup Tugas" lalu isi nilainya di "Nilai Harian".</div>';
    return;
  }
  if(!document.getElementById('rmTable')){
    document.querySelector('#page-rekapmapel .table-wrap').innerHTML = '<table id="rmTable"><thead></thead><tbody></tbody></table>';
  }

  // Kolom Nilai UTS/STS bersifat opsional: "tidak" (tidak ditampilkan),
  // "akhir" (Nilai Akhir saja), "katrol" (Nilai Katrol saja), atau
  // "keduanya". Nilainya diambil LANGSUNG dari bagian A/B/C UTS/STS, BUKAN
  // dari larik TP acak (lihat hitungNilaiStsSiswa).
  const stsMode = (document.getElementById('rmStsMode')||{}).value || 'tidak';
  const tampilAkhir = stsMode==='akhir' || stsMode==='keduanya';
  const tampilKatrol = stsMode==='katrol' || stsMode==='keduanya';
  const stsColCount = (tampilAkhir?1:0) + (tampilKatrol?1:0);
  const utsDataRm = peekUtsData(mapel, kelas);

  let thead = '<tr><th>No</th><th>Nama Siswa</th>' + tpSet.map(tp=>`<th>TP${tp}</th>`).join('') + '<th>Rata-rata Mapel</th>'
    + (tampilAkhir? '<th>Nilai Akhir STS</th>':'') + (tampilKatrol? '<th>Nilai Katrol STS</th>':'') + '</tr>';
  let tbody = '';
  const chartData = []; // {nama, rata} dihitung dari SEMUA siswa (bukan hasil pencarian), supaya grafik tetap utuh
  siswaAll.forEach(nama=>{
    let tpAverages = [];
    tpSet.forEach(tp=>{
      const tugasTP = tugasRelevan.filter(t=>t.tp===tp);
      const nilaiList = tugasTP.map(t=> nilaiAkhir_(t, nama)).filter(v=>v!==null);
      if(nilaiList.length>0){
        tpAverages.push(Math.round((nilaiList.reduce((a,b)=>a+b,0)/nilaiList.length)*100)/100);
      }
    });
    const rataMapel = tpAverages.length? Math.round((tpAverages.reduce((a,b)=>a+b,0)/tpAverages.length)*100)/100 : null;
    chartData.push({nama, rata: rataMapel});
  });
  if(siswa.length===0){
    tbody = `<tr><td colspan="${tpSet.length+3+stsColCount}" class="empty-note">Tidak ada siswa yang cocok dengan pencarian "${escapeHtml(cari)}".</td></tr>`;
  }
  siswa.forEach((nama, idx)=>{
    let tpAverages = [];
    let cells = tpSet.map(tp=>{
      const tugasTP = tugasRelevan.filter(t=>t.tp===tp);
      const nilaiList = tugasTP.map(t=> nilaiAkhir_(t, nama)).filter(v=>v!==null);
      if(nilaiList.length===0) return '<td>-</td>';
      const avg = Math.round((nilaiList.reduce((a,b)=>a+b,0)/nilaiList.length)*100)/100;
      tpAverages.push(avg);
      return `<td class="${avg>=70?'ok':'bad'}">${avg}</td>`;
    }).join('');
    const rataMapel = tpAverages.length? Math.round((tpAverages.reduce((a,b)=>a+b,0)/tpAverages.length)*100)/100 : null;
    let stsCells = '';
    if(tampilAkhir || tampilKatrol){
      const {akhir, katrol} = hitungNilaiStsSiswa(utsDataRm, nama, mapel, kelas);
      if(tampilAkhir) stsCells += `<td class="${akhir!==null?(akhir>=70?'ok':'bad'):''}">${akhir===null?'-':akhir}</td>`;
      if(tampilKatrol) stsCells += `<td class="${katrol!==null?(katrol>=70?'ok':'bad'):''}">${katrol===null?'-':katrol}</td>`;
    }
    tbody += `<tr><td>${idx+1}</td><td class="nama">${escapeHtml(nama)}</td>${cells}<td class="${rataMapel!==null?(rataMapel>=70?'ok':'bad'):''}"><strong>${rataMapel===null?'-':rataMapel}</strong></td>${stsCells}</tr>`;
  });
  document.getElementById('rmTable').innerHTML = `<thead>${thead}</thead><tbody>${tbody}</tbody>`;

  if(chartCard){
    chartCard.style.display = '';
    document.getElementById('rmChartBox').innerHTML = buildBarChartSVG(chartData, `${mapel} - Kelas ${kelas}`);
  }
}
function buildBarChartSVG(data, judul){
  const valid = data.filter(d=> d.rata!==null);
  if(valid.length===0) return '<div class="empty-note">Belum ada nilai untuk ditampilkan di grafik.</div>';
  const barH = 24, gap = 10, leftW = 130, chartW = 420, topPad = 6;
  const svgH = topPad*2 + valid.length*(barH+gap);
  const rows = valid.map((d,i)=>{
    const y = topPad + i*(barH+gap);
    const w = Math.max(2, (d.rata/100)*chartW);
    const warna = d.rata>=70 ? '#3f6b52' : '#c0392b';
    return `
      <text x="0" y="${y+barH*0.68}" font-size="11.5" fill="#1f2a24">${escapeHtml(d.nama)}</text>
      <rect x="${leftW}" y="${y}" width="${chartW}" height="${barH}" rx="4" fill="#eef0f1"></rect>
      <rect x="${leftW}" y="${y}" width="${w}" height="${barH}" rx="4" fill="${warna}"></rect>
      <text x="${leftW+chartW+8}" y="${y+barH*0.68}" font-size="11.5" font-weight="700" fill="${warna}">${d.rata}</text>`;
  }).join('');
  return `<div style="overflow-x:auto;">
    <svg viewBox="0 0 ${leftW+chartW+50} ${svgH}" width="100%" style="min-width:420px;max-width:640px;font-family:inherit;">
      ${rows}
    </svg>
  </div>
  <small class="hint">Garis hijau = rata-rata ≥ 70, merah = di bawah 70. Grafik menampilkan seluruh siswa kelas (${judul}).</small>`;
}
document.getElementById('rmMapel').addEventListener('change', drawRekapMapel);
document.getElementById('rmKelas').addEventListener('change', drawRekapMapel);
document.getElementById('rmStsMode').addEventListener('change', drawRekapMapel);
document.getElementById('rmCariSiswa').addEventListener('input', debounce_(drawRekapMapel, CARI_DEBOUNCE_MS));
document.getElementById('btnRmExportExcel').addEventListener('click', ()=> exportTableToExcel('rmTable', 'Rekap_Nilai_Mapel'));
document.getElementById('btnRmExportPDF').addEventListener('click', ()=>{
  const {mapel,kelas} = currentRmSel();
  exportTableToPDF('rmTable', 'Rekap_Nilai_Mapel', `Rekap Nilai per TP (${namaUjianAktif_()}) - ${mapel||''} - Kelas ${kelas||''}`);
});

