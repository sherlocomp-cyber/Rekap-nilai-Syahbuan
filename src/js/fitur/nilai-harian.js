/* =========================================================================
   NILAI HARIAN
   ========================================================================= */
function renderHarian(){
  fillMapelSelect(document.getElementById('hnMapel'));
  fillKelasSelect(document.getElementById('hnKelas'));
  loadHnConfigIntoUI();
  hnqApplyMode_();
}
function currentHnSel(){ return {mapel: document.getElementById('hnMapel').value, kelas: document.getElementById('hnKelas').value}; }
function loadHnConfigIntoUI(){
  const {mapel, kelas} = currentHnSel();
  if(!mapel||!kelas) return;
  const key = keyOf(mapel,kelas);
  const cfg = DB.hnKolomConfig[key] || [];
  document.getElementById('hnJumlahKolom').value = cfg.length || 3;
}
function drawHnKolomConfig(){
  const {mapel, kelas} = currentHnSel();
  const box = document.getElementById('hnKolomConfigBox');
  if(!mapel || !kelas){ box.innerHTML=''; return; }
  const key = keyOf(mapel,kelas);
  const jumlah = Math.max(1, +document.getElementById('hnJumlahKolom').value || 1);
  let cfg = DB.hnKolomConfig[key] || [];
  while(cfg.length < jumlah) cfg.push('');
  cfg = cfg.slice(0, jumlah);
  DB.hnKolomConfig[key] = cfg;

  const kelasObjHn = getKelasObj(kelas);
  const tugasMapelKelas = DB.tugas.filter(t=>t.mapel===mapel && kelasObjHn && t.kelompok===kelasObjHn.kelompok);
  box.innerHTML = cfg.map((tid, i)=>{
    const t = tugasMapelKelas.find(x=>x.id===tid);
    let bulkHtml = '';
    if(t){
      if(t.jenis==='checklist'){
        bulkHtml = `<div class="btn-row" style="margin-top:6px;">
          <button type="button" class="btn secondary" data-bulk-check="${tid}" data-bulk-val="ya" style="font-size:11px;padding:5px 9px;">✓ Centang Semua</button>
          <button type="button" class="btn secondary" data-bulk-check="${tid}" data-bulk-val="tidak" style="font-size:11px;padding:5px 9px;">✗ Kosongkan Semua</button>
        </div>`;
      } else if(t.jenis==='skala'){
        let opts = ''; for(let n=1;n<=t.skalaMax;n++) opts += `<option value="${n}">${n}</option>`;
        bulkHtml = `<div class="row" style="margin-top:6px;gap:6px;align-items:center;">
          <select class="bulkFillVal" data-bulk-fill="${tid}" style="max-width:90px;">${opts}</select>
          <button type="button" class="btn secondary" data-bulk-apply="${tid}" style="font-size:11px;padding:5px 9px;">Isi Semua Siswa</button>
        </div>`;
      } else if(t.jenis==='angka' || t.jenis==='skorsoal'){
        const mx = t.jenis==='angka' ? t.nilaiMaks : t.jumlahSoal;
        bulkHtml = `<div class="row" style="margin-top:6px;gap:6px;align-items:center;">
          <input type="number" step="any" min="0" max="${mx}" class="bulkFillVal" data-bulk-fill="${tid}" placeholder="0-${mx}" style="max-width:90px;">
          <button type="button" class="btn secondary" data-bulk-apply="${tid}" style="font-size:11px;padding:5px 9px;">Isi Semua Siswa</button>
        </div>`;
      } else if(isPilihan_(t.jenis)){
        const opts = pilihanOpts_(t).map(o=>`<option value="${escapeHtml(o.l)}">${escapeHtml(o.l)}</option>`).join('');
        bulkHtml = `<div class="row" style="margin-top:6px;gap:6px;align-items:center;">
          <select class="bulkFillVal" data-bulk-fill="${tid}" style="max-width:150px;">${opts}</select>
          <button type="button" class="btn secondary" data-bulk-apply="${tid}" style="font-size:11px;padding:5px 9px;">Isi Semua Siswa</button>
        </div>`;
      } else if(t.jenis==='predikat'){
        let opts = PREDIKAT_LEVELS.map(p=>`<option value="${p}">${p}</option>`).join('');
        bulkHtml = `<div class="row" style="margin-top:6px;gap:6px;align-items:center;">
          <select class="bulkFillVal" data-bulk-fill="${tid}" style="max-width:90px;">${opts}</select>
          <button type="button" class="btn secondary" data-bulk-apply="${tid}" style="font-size:11px;padding:5px 9px;">Isi Semua Siswa</button>
        </div>`;
      }
    }
    return `<div class="col-config">
      <label style="font-size:12px;font-weight:600;color:var(--abu);">Kolom ${i+1}</label>
      <select data-col="${i}" class="hnColSelect">
        <option value="">- pilih tugas -</option>
        ${tugasMapelKelas.map(x=>`<option value="${x.id}" ${x.id===tid?'selected':''}>${escapeHtml(x.nama)} (TP${x.tp}, ${jenisLabel(x)})</option>`).join('')}
      </select>
      ${bulkHtml}
    </div>`;
  }).join('');
  box.querySelectorAll('.hnColSelect').forEach(sel=>{
    sel.addEventListener('change', ()=>{
      const i = +sel.dataset.col;
      DB.hnKolomConfig[key][i] = sel.value;
      saveDB();
      drawHnKolomConfig();
      drawHnTable();
    });
  });
  box.querySelectorAll('[data-bulk-check]').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const tid = btn.dataset.bulkCheck;
      const v = btn.dataset.bulkVal;
      const label = v==='ya' ? 'Centang Semua (Ya)' : 'Kosongkan Semua (Tidak)';
      if(!(await confirmDialog(`Terapkan "${label}" untuk seluruh siswa di kolom ini?\n\n⚠️ Nilai yang sudah pernah diisi akan DITIMPA.`))) return;
      const siswaList = getSiswaList(kelas).map(s=>s.nama);
      if(!DB.nilaiHarian[tid]) DB.nilaiHarian[tid] = {};
      siswaList.forEach(nama=>{ if(!hnIsStatus_(DB.nilaiHarian[tid][nama])) DB.nilaiHarian[tid][nama] = v; });
      saveDB(); drawHnTable(); showToast('Nilai massal diterapkan ke semua siswa.');
    });
  });
  box.querySelectorAll('[data-bulk-apply]').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const tid = btn.dataset.bulkApply;
      const sel = box.querySelector(`.bulkFillVal[data-bulk-fill="${tid}"]`);
      const v = sel ? sel.value : '';
      if(!v) return;
      if(!(await confirmDialog(`Terapkan nilai "${v}" untuk seluruh siswa di kolom ini?\n\n⚠️ Nilai yang sudah pernah diisi akan DITIMPA.`))) return;
      const siswaList = getSiswaList(kelas).map(s=>s.nama);
      if(!DB.nilaiHarian[tid]) DB.nilaiHarian[tid] = {};
      siswaList.forEach(nama=>{ if(!hnIsStatus_(DB.nilaiHarian[tid][nama])) DB.nilaiHarian[tid][nama] = v; });
      saveDB(); drawHnTable(); showToast('Nilai massal diterapkan ke semua siswa.');
    });
  });
  saveDB();
}
function drawHnTable(){
  const {mapel, kelas} = currentHnSel();
  const table = document.getElementById('hnTable');
  const ringkasanBox = document.getElementById('hnRingkasanBox');
  if(!mapel || !kelas){ table.innerHTML=''; if(ringkasanBox) ringkasanBox.innerHTML=''; return; }
  const key = keyOf(mapel,kelas);
  const cfg = (DB.hnKolomConfig[key]||[]).filter(Boolean);
  const siswaAll = getSiswaList(kelas).map(s=>s.nama);
  const cari = (document.getElementById('hnCariSiswa').value||'').trim().toLowerCase();
  const siswa = cari ? siswaAll.filter(n=> n.toLowerCase().includes(cari)) : siswaAll;
  const tugasById = {}; DB.tugas.forEach(t=> tugasById[t.id]=t);

  if(cfg.length===0){
    table.innerHTML = '';
    if(ringkasanBox) ringkasanBox.innerHTML = '';
    document.querySelector('#page-harian .table-wrap').innerHTML = '<div class="empty-note">Pilih tugas pada kolom di atas untuk mulai menginput nilai. Jika belum ada tugas, buat dulu di menu "Setup Tugas".</div>';
    return;
  }
  if(!document.getElementById('hnTable')){
    document.querySelector('#page-harian .table-wrap').innerHTML = '<table id="hnTable"><thead></thead><tbody></tbody></table>';
  }

  // Ringkasan sel yang belum diisi (dihitung dari SEMUA siswa kelas, bukan hasil pencarian)
  if(ringkasanBox){
    const belumPerKolom = cfg.map(tid=>{
      const t = tugasById[tid];
      const rec = DB.nilaiHarian[tid] || {};
      const belum = siswaAll.filter(nm => { const v = rec[nm]; return v===undefined||v===null||v===''; }).length;
      return {nama: t? t.nama : '-', belum};
    });
    const totalBelum = belumPerKolom.reduce((a,b)=>a+b.belum,0);
    const totalSel = siswaAll.length * cfg.length;
    if(totalSel===0){
      ringkasanBox.innerHTML = '';
    } else if(totalBelum===0){
      ringkasanBox.innerHTML = `<span class="ok">✓ Semua sel (${totalSel}) sudah terisi.</span>`;
    } else {
      const rincian = belumPerKolom.filter(b=>b.belum>0).map(b=>`${escapeHtml(b.nama)} (${b.belum})`).join(', ');
      ringkasanBox.innerHTML = `<span class="bad">⚠️ ${totalBelum} dari ${totalSel} sel belum diisi</span> — ${rincian}`;
    }
  }

  let thead = '<tr><th>No</th><th>Nama Siswa</th>' + cfg.map(tid=>{
    const t = tugasById[tid];
    return `<th>${t?escapeHtml(t.nama):'-'}<br><small>${t?jenisLabel(t):''}</small></th>`;
  }).join('') + '<th>Rata-rata (100)</th></tr>';

  let tbody = '';
  if(siswa.length===0){
    tbody = `<tr><td colspan="${cfg.length+3}" class="empty-note">Tidak ada siswa yang cocok dengan pencarian "${escapeHtml(cari)}".</td></tr>`;
  }
  siswa.forEach((nama, idx)=>{
    let cells = '';
    let scores = [];
    cfg.forEach(tid=>{
      const t = tugasById[tid];
      if(!t){ cells += '<td>-</td>'; return; }
      const raw = (DB.nilaiHarian[tid]||{})[nama];
      const converted = nilaiAkhir_(t, nama);
      if(converted!==null) scores.push(converted);
      const noKel = noKelompokSiswa_(t, kelas, nama);
      cells += `<td>${hnIsStatus_(raw) ? `<span class="hnq-badge" title="Ubah di Mode Cepat">${HN_STATUS[raw]}</span>` : inputControlForTugas(t, nama, raw)}${noKel? `<span class="kj-tag" title="Nilai sama untuk seluruh anggota kelompok ini">K${noKel}</span>` : ''}</td>`;
    });
    const rata = scores.length ? Math.round((scores.reduce((a,b)=>a+b,0)/scores.length)*100)/100 : null;
    tbody += `<tr><td>${idx+1}</td><td class="nama">${escapeHtml(nama)}</td>${cells}<td class="${rata!==null?(rata>=70?'ok':'bad'):''}">${rata===null?'-':rata}</td></tr>`;
  });
  document.getElementById('hnTable').innerHTML = `<thead>${thead}</thead><tbody>${tbody}</tbody>`;

  // Status "belum diisi" pada checkbox ditandai per render; listener perubahan memakai delegasi (lihat bawah fungsi)
  document.querySelectorAll('#hnTable input[type=checkbox][data-tugas-input]').forEach(el=>{
    if(el.dataset.kosong==='1'){ el.indeterminate = true; }
  });
}
// Delegasi: satu listener di pembungkus tabel (bertahan walau isi tabel digambar ulang),
// menggantikan ratusan listener per-sel yang dibuat ulang setiap render.
(function(){
  const wrap = document.querySelector('#page-harian .table-wrap');
  if(!wrap) return;
  wrap.addEventListener('change', e=>{
    const el = e.target.closest ? e.target.closest('[data-tugas-input]') : null;
    if(!el) return;
    const tid = el.dataset.tugasInput;
    const nama = el.dataset.siswa;
    if(!DB.nilaiHarian[tid]) DB.nilaiHarian[tid] = {};
    let v;
    if(el.type==='checkbox'){
      el.indeterminate = false;
      v = el.checked ? 'ya' : 'tidak';
    } else {
      v = el.value;
    }
    const tKel = DB.tugas.find(x=>x.id===tid);
    // Penilaian kelompok: nilai yang sama otomatis berlaku untuk semua anggota kelompok
    namaSekelompok_(tKel, currentHnSel().kelas, nama).forEach(n=>{ if(n!==nama && tKel.ind && tKel.ind[n]){ (tKel.indG = tKel.indG || {})[n] = v===''? null : v; return; } if(n!==nama && hnLindung_(tKel, n)) return; DB.nilaiHarian[tid][n] = v===''? null : v; });
    saveDB();
    redrawHnJagaPosisi_(wrap, tid, nama);
  });
  wrap.addEventListener('click', e=>{
    const btn = e.target.closest ? e.target.closest('[data-clear-tugas]') : null;
    if(!btn) return;
    const tid = btn.dataset.clearTugas;
    const nama = btn.dataset.clearSiswa;
    if(DB.nilaiHarian[tid]){
      const tKel = DB.tugas.find(x=>x.id===tid);
      namaSekelompok_(tKel, currentHnSel().kelas, nama).forEach(n=>{ DB.nilaiHarian[tid][n] = null; });
    }
    saveDB();
    redrawHnJagaPosisi_(wrap, tid, nama);
  });
})();
// Gambar ulang tabel tanpa kehilangan posisi scroll (tabel & halaman) dan fokus sel yang sedang diedit.
function redrawHnJagaPosisi_(wrap, tid, nama){
  const sx = wrap.scrollLeft, sy = wrap.scrollTop, wy = window.scrollY;
  drawHnTable();
  wrap.scrollLeft = sx; wrap.scrollTop = sy;
  if(window.scrollY !== wy) window.scrollTo(window.scrollX, wy);
  const el = Array.prototype.find.call(wrap.querySelectorAll('[data-tugas-input]'), x=> x.dataset.tugasInput===tid && x.dataset.siswa===nama);
  if(el){ try{ el.focus({preventScroll:true}); }catch(e){} }
}
function inputControlForTugas(t, nama, raw){
  const val = raw===undefined? null : raw;
  if(t.jenis==='skala'){
    let opts = `<option value="" ${val===null?'selected':''}>-</option>`;
    for(let i=1;i<=t.skalaMax;i++) opts += `<option value="${i}" ${String(i)===String(val)?'selected':''}>${i}</option>`;
    return `<select data-tugas-input="${t.id}" data-siswa="${escapeHtml(nama)}">${opts}</select>`;
  }
  if(t.jenis==='checklist'){
    const checked = val==='ya';
    return `<span class="chk-cell">
      <input type="checkbox" class="chk-tugas" data-tugas-input="${t.id}" data-siswa="${escapeHtml(nama)}" data-kosong="${val===null?'1':'0'}" ${checked?'checked':''}>
      ${val!==null? `<button type="button" class="chk-clear" data-clear-tugas="${t.id}" data-clear-siswa="${escapeHtml(nama)}" title="Kosongkan">✕</button>` : ''}
    </span>`;
  }
  if(t.jenis==='predikat'){
    let opts = `<option value="" ${val===null?'selected':''}>-</option>`;
    PREDIKAT_LEVELS.forEach(p=>{ opts += `<option value="${p}" ${p===val?'selected':''}>${p}</option>`; });
    return `<select data-tugas-input="${t.id}" data-siswa="${escapeHtml(nama)}">${opts}</select>`;
  }
  if(t.jenis==='angka' || t.jenis==='skorsoal'){
    const mx = t.jenis==='angka' ? t.nilaiMaks : t.jumlahSoal;
    return `<input type="number" inputmode="decimal" step="any" min="0" max="${mx}" data-tugas-input="${t.id}" data-siswa="${escapeHtml(nama)}" value="${val===null?'':escapeHtml(String(val))}" placeholder="0-${mx}" style="width:72px;min-width:60px;text-align:center;">`;
  }
  if(isPilihan_(t.jenis)){
    let opts = `<option value="" ${val===null?'selected':''}>-</option>`;
    pilihanOpts_(t).forEach(o=>{ opts += `<option value="${escapeHtml(o.l)}" ${o.l===val?'selected':''}>${escapeHtml(o.l)}</option>`; });
    return `<select data-tugas-input="${t.id}" data-siswa="${escapeHtml(nama)}">${opts}</select>`;
  }
  return '-';
}
document.getElementById('hnMapel').addEventListener('change', ()=>{ loadHnConfigIntoUI(); drawHnKolomConfig(); drawHnTable(); });
document.getElementById('hnKelas').addEventListener('change', ()=>{ loadHnConfigIntoUI(); drawHnKolomConfig(); drawHnTable(); });
document.getElementById('hnCariSiswa').addEventListener('input', debounce_(drawHnTable, CARI_DEBOUNCE_MS));
document.getElementById('btnHnTerapkan').addEventListener('click', ()=>{ drawHnKolomConfig(); drawHnTable(); });
document.getElementById('btnHnExportExcel').addEventListener('click', ()=> exportTableToExcel('hnTable', 'Nilai_Harian'));
document.getElementById('btnHnExportPDF').addEventListener('click', ()=>{
  const {mapel,kelas} = currentHnSel();
  exportTableToPDF('hnTable', 'Nilai_Harian', `Nilai Harian - ${mapel||''} - Kelas ${kelas||''}`);
});

