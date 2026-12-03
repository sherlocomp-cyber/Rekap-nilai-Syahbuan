function renderDashboard(){
  const elTgl = document.getElementById('dashTanggal');
  const elSapaan = document.getElementById('dashSapaan');
  const elSekolah = document.getElementById('dashSekolah');
  const elSemester = document.getElementById('dashSemester');
  const elSync = document.getElementById('dashSyncPill');
  if(!elTgl) return;
  try{ dashLanjutRender_(); }catch(e){}

  const now = new Date();
  elTgl.textContent = now.toLocaleDateString('id-ID', {weekday:'long', day:'2-digit', month:'long', year:'numeric'});
  const jam = now.getHours();
  const sapaanWaktu = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
  elSapaan.textContent = sapaanWaktu + (DB.namaGuru ? ', ' + DB.namaGuru : '') + '!';
  elSekolah.textContent = DB.namaSekolah ? DB.namaSekolah : 'Aplikasi Rekap Nilai Sekolah';

  // Semester & tahun ajaran berjalan (kalender sekolah Indonesia:
  // Juli-Desember = semester 1, Januari-Juni = semester 2).
  if(elSemester){
    const bln = now.getMonth()+1, thn = now.getFullYear();
    const semesterSkrg = (bln>=7 && bln<=12) ? 1 : 2;
    const taSkrg = semesterSkrg===1 ? `${thn}/${thn+1}` : `${thn-1}/${thn}`;
    elSemester.textContent = `Semester ${semesterSkrg} • Tahun Ajaran ${taSkrg}`;
  }

  if(SYNC && SYNC.url){
    elSync.innerHTML = (SYNC.auto ? 'Sinkron otomatis aktif' : 'Firebase tersambung');
  } else {
    elSync.innerHTML = '💾 Data tersimpan di perangkat ini';
  }

  // ---- Tombol "Lanjutkan terakhir dibuka" ----
  const contBtn = document.getElementById('dashContinue');
  const contLbl = document.getElementById('dashContinueLabel');
  const lastPage = lsGet_(LAST_PAGE_KEY);
  const lastInfo = lastPage ? DASH_TILE_INFO[lastPage] : null;
  if(contBtn && contLbl){
    if(lastInfo){
      contLbl.textContent = lastInfo.ic + ' ' + lastInfo.label;
      contBtn.style.display = '';
      contBtn.onclick = ()=> gotoPage(lastPage);
    } else {
      contBtn.style.display = 'none';
    }
  }

  // ---- Filter periode: sorot tombol aktif ----
  document.querySelectorAll('#dashPeriod button').forEach(b=>{
    b.classList.toggle('active', b.dataset.period===DASH_PERIOD);
  });
  const periodStart = dashPeriodStart_();
  const tugasDalamPeriode = periodStart ? DB.tugas.filter(t=> (t.tanggal||'') >= periodStart) : DB.tugas;

  const jumlahKelas = DB.kelasList.length;
  const jumlahSiswa = DB.kelasList.reduce((a,k)=>a+k.siswa.length, 0);
  const jumlahMapel = DB.mapelList.length;
  const jumlahTugas = tugasDalamPeriode.length;

  // ---- Isian nilai harian (mengikuti periode) + daftar tugas belum lengkap,
  // + deteksi anomali nilai skala (di luar rentang / semua nilai sama) ----
  let jumlahIsianHarian = 0, jumlahSlotHarian = 0;
  const tugasBelumLengkap = [];
  const anomaliNilai = [];
  const kelasPerKelompok = {}; // cache: kelompok -> [kelas,...]
  DB.kelasList.forEach(k=>{ (kelasPerKelompok[k.kelompok] = kelasPerKelompok[k.kelompok]||[]).push(k); });

  tugasDalamPeriode.forEach(t=>{
    const namaSet = new Set();
    (kelasPerKelompok[t.kelompok]||[]).forEach(k=> k.siswa.forEach(s=> namaSet.add(s.nama)));
    const total = namaSet.size;
    const rec = DB.nilaiHarian[t.id] || {};
    let terisi = 0;
    const rawValues = [];
    namaSet.forEach(nama=>{
      const v = rec[nama];
      if(v!==null && v!==undefined && v!==''){ terisi++; rawValues.push(v); }
    });
    jumlahIsianHarian += terisi;
    jumlahSlotHarian += total;
    if(total>0 && terisi<total) tugasBelumLengkap.push({tugas:t, terisi, total});

    if(t.jenis==='skala' && rawValues.length>0){
      const diLuarRentang = rawValues.some(v=> Number(v)<1 || Number(v)>t.skalaMax || isNaN(Number(v)));
      if(diLuarRentang){
        anomaliNilai.push({
          judul: `Nilai di luar rentang: ${t.nama} (${t.mapel})`,
          ket: `Skala seharusnya 1-${t.skalaMax}, tapi ada isian di luar itu`,
          pill: 'Cek', page: 'harian'
        });
      } else if(rawValues.length>=4 && rawValues.every(v=>String(v)===String(rawValues[0]))){
        anomaliNilai.push({
          judul: `Semua nilai sama: ${t.nama} (${t.mapel})`,
          ket: `${rawValues.length} siswa punya nilai identik (${rawValues[0]}) — cek lagi siapa tahu salah input`,
          pill: 'Cek', page: 'harian'
        });
      }
    }
  });
  const persenIsian = jumlahSlotHarian>0 ? Math.round((jumlahIsianHarian/jumlahSlotHarian)*100) : null;

  // ---- Rata-rata Nilai Akhir Ujian per mapel + jumlah siswa perlu remedial
  // (satu siswa dihitung sekali walau remedial di >1 mapel; tidak dipengaruhi
  // filter periode karena ini snapshot nilai akhir, bukan aktivitas harian) ----
  const kkmDash = (DB.remedialKKM===undefined||DB.remedialKKM===null) ? 70 : DB.remedialKKM;
  const rataMapel = {};
  let jumlahSiswaRemedial = 0;
  DB.kelasList.forEach(k=>{
    k.siswa.forEach(s=>{
      let perluRemedial = false;
      DB.mapelList.forEach(m=>{
        const utsData = peekUtsData(m, k.id);
        if(!utsData) return;
        const {akhir} = hitungNilaiStsSiswa(utsData, s.nama);
        if(akhir===null) return;
        if(!rataMapel[m]) rataMapel[m] = {total:0, n:0};
        rataMapel[m].total += akhir;
        rataMapel[m].n++;
        if(akhir < kkmDash) perluRemedial = true;
      });
      if(perluRemedial) jumlahSiswaRemedial++;
    });
  });

  document.getElementById('dashStats').innerHTML = `
    <div class="dash-stat"><div class="num">${jumlahKelas}</div><div class="lbl">Kelas</div></div>
    <div class="dash-stat"><div class="num">${jumlahSiswa}</div><div class="lbl">Siswa</div></div>
    <div class="dash-stat"><div class="num">${jumlahMapel}</div><div class="lbl">Mata Pelajaran</div></div>
    <div class="dash-stat"><div class="num">${jumlahTugas}</div><div class="lbl">Tugas Tercatat</div></div>
    <div class="dash-stat"><div class="num">${jumlahIsianHarian}</div><div class="lbl">Nilai Harian Terisi</div>${persenIsian!==null?`<div class="sub-lbl">${persenIsian}% dari seharusnya terisi</div>`:''}</div>
    <div class="dash-stat ${jumlahSiswaRemedial>0?'warn':''}"><div class="num">${jumlahSiswaRemedial}</div><div class="lbl">Siswa Perlu Remedial</div><div class="sub-lbl">KKM ${kkmDash}</div></div>
  `;

  // ---- Kartu pengingat backup ----
  const backupCard = document.getElementById('dashBackupCard');
  const backupTitle = document.getElementById('dashBackupTitle');
  const backupRow = document.getElementById('dashBackupRow');
  const backupSub = document.getElementById('dashBackupSub');
  const last = Number(lsGet_(LAST_BACKUP_KEY) || 0);
  if(backupCard && backupTitle){
    backupCard.style.display = '';
    const sizeKB = Math.round((JSON.stringify(DB).length / 1024) * 10) / 10;
    let danger = false;
    if(!last){
      backupTitle.textContent = 'Belum pernah unduh cadangan manual';
      danger = true;
    } else {
      const hari = Math.floor((Date.now()-last) / 86400000);
      if(hari >= 14){
        backupTitle.textContent = `Terakhir backup ${hari} hari lalu`;
        danger = true;
      } else if(hari >= 7){
        backupTitle.textContent = `Terakhir backup ${hari} hari lalu`;
      } else {
        backupTitle.textContent = `Terakhir backup ${hari===0?'hari ini':hari+' hari lalu'}`;
      }
    }
    if(backupRow) backupRow.classList.toggle('danger', danger);
    if(backupSub) backupSub.textContent = `Ukuran data saat ini: ${sizeKB} KB. Cadangan data amanmu terhadap kehilangan/kerusakan perangkat.`;
  }

  // ---- Widget "Perlu Ditindaklanjuti" ----
  const todoCard = document.getElementById('dashTodoCard');
  const todoList = document.getElementById('dashTodoList');
  if(todoCard && todoList){
    const items = [];
    tugasBelumLengkap
      .sort((a,b)=> (b.tugas.tanggal||'').localeCompare(a.tugas.tanggal||''))
      .slice(0,5)
      .forEach(x=>{
        items.push({
          judul: `${x.tugas.nama} (${x.tugas.mapel})`,
          ket: `Kelas ${x.tugas.kelompok} • ${x.terisi} dari ${x.total} siswa sudah dinilai`,
          pill: `${x.total-x.terisi} belum`,
          page: 'harian'
        });
      });
    anomaliNilai.slice(0,4).forEach(a=> items.push(a));
    if(jumlahSiswaRemedial>0){
      items.push({
        judul: `${jumlahSiswaRemedial} siswa perlu remedial`,
        ket: `Nilai Akhir Ujian di bawah KKM ${kkmDash} pada satu mapel atau lebih`,
        pill: 'Lihat',
        page: 'remedial'
      });
    }
    if(!last){
      items.push({
        judul: 'Belum pernah unduh cadangan data',
        ket: 'Sebaiknya diunduh sekali supaya data tidak hilang',
        pill: 'Cadangkan',
        onExport: true
      });
    }
    if(items.length===0){
      todoCard.style.display = 'none';
    } else {
      todoCard.style.display = '';
      todoList.innerHTML = items.map((it,i)=>`
        <button type="button" class="dash-todo-item" data-todo="${i}">
          <span><span class="ttl">${escapeHtml(it.judul)}</span><span class="ket">${escapeHtml(it.ket)}</span></span>
          <span class="pill abu">${escapeHtml(it.pill)}</span>
        </button>`).join('');
      todoList.querySelectorAll('[data-todo]').forEach(btn=>{
        btn.addEventListener('click', ()=>{
          const it = items[+btn.dataset.todo];
          if(it.onExport){ document.getElementById('fabExport').click(); return; }
          if(it.page) gotoPage(it.page);
        });
      });
    }
  }

  // ---- Mini grafik rata-rata Nilai Akhir Ujian per mapel ----
  const chartCard = document.getElementById('dashChartCard');
  const chartBox = document.getElementById('dashChart');
  if(chartCard && chartBox){
    const mapelData = DB.mapelList
      .map(m=> rataMapel[m] ? {mapel:m, rata: Math.round((rataMapel[m].total/rataMapel[m].n)*10)/10} : null)
      .filter(Boolean);
    if(mapelData.length===0){
      chartCard.style.display = 'none';
    } else {
      chartCard.style.display = '';
      chartBox.innerHTML = drawBarChartMapel_(mapelData, kkmDash);
    }
  }

  // ---- Perbandingan isian nilai harian antar kelas ----
  const kelasCard = document.getElementById('dashKelasCard');
  const kelasListEl = document.getElementById('dashKelasList');
  if(kelasCard && kelasListEl){
    const perKelas = DB.kelasList.map(k=>{
      const tugasKelas = tugasDalamPeriode.filter(t=> t.kelompok===k.kelompok);
      let terisi = 0, total = 0;
      tugasKelas.forEach(t=>{
        const rec = DB.nilaiHarian[t.id] || {};
        k.siswa.forEach(s=>{
          total++;
          const v = rec[s.nama];
          if(v!==null && v!==undefined && v!=='') terisi++;
        });
      });
      const pct = total>0 ? Math.round((terisi/total)*100) : null;
      return {kelas:k, terisi, total, pct};
    }).filter(x=> x.total>0);
    if(perKelas.length<2){
      kelasCard.style.display = 'none';
    } else {
      kelasCard.style.display = '';
      perKelas.sort((a,b)=> a.pct-b.pct);
      kelasListEl.innerHTML = perKelas.map(x=>`
        <div class="dash-kelas-row">
          <span class="nm">${escapeHtml(x.kelas.nama)}</span>
          <div class="dash-progress-wrap"><div class="dash-progress-bar"><div style="width:${x.pct}%;background:${x.pct<50?'var(--merah)':'var(--hijau)'};"></div></div></div>
          <span class="pct">${x.pct}% (${x.terisi}/${x.total})</span>
        </div>`).join('');
    }
  }

  // ---- Kelas dengan Nilai UTS/STS belum lengkap (dihitung dari mapel mana
  // pun yang sudah mulai diisi untuk kelas tsb; siswa dihitung sekali walau
  // belum lengkap di >1 mapel) ----
  const utsKelasCard = document.getElementById('dashUtsKelasCard');
  const utsKelasListEl = document.getElementById('dashUtsKelasList');
  if(utsKelasCard && utsKelasListEl){
    const perKelasUts = DB.kelasList.map(k=>{
      const belumSet = new Set();
      let adaData = false;
      DB.mapelList.forEach(m=>{
        const d = peekUtsData(m, k.id);
        if(!d) return;
        adaData = true;
        d.siswa.forEach(s=>{
          const lengkap = s.a!=null && s.b!=null && s.c!=null;
          if(!lengkap) belumSet.add(s.nama);
        });
      });
      const total = k.siswa.length;
      const pct = total>0 ? Math.round(((total-belumSet.size)/total)*100) : 0;
      return {kelas:k, belum:belumSet.size, total, pct, adaData};
    }).filter(x=> x.adaData);
    if(perKelasUts.length===0){
      utsKelasCard.style.display = 'none';
    } else {
      utsKelasCard.style.display = '';
      perKelasUts.sort((a,b)=> b.belum-a.belum);
      utsKelasListEl.innerHTML = perKelasUts.map(x=>`
        <div class="dash-kelas-row">
          <span class="nm">${escapeHtml(x.kelas.nama)}</span>
          <div class="dash-progress-wrap"><div class="dash-progress-bar"><div style="width:${x.pct}%;background:${x.belum>0?'var(--merah)':'var(--hijau)'};"></div></div></div>
          <span class="pct">${x.belum>0 ? x.belum+' dari '+x.total+' belum' : 'Lengkap semua'}</span>
        </div>`).join('');
    }
  }

  // ---- Badge jumlah pada tile menu cepat ----
  setTileBadge_('harian', tugasBelumLengkap.length + anomaliNilai.length);
  setTileBadge_('remedial', jumlahSiswaRemedial);
}

// ---- Pencarian cepat siswa ----
function dashAllSiswaIndex_(){
  const arr = [];
  DB.kelasList.forEach(k=> k.siswa.forEach(s=> arr.push({nama:s.nama, kelasId:k.id, kelasNama:k.nama})));
  return arr;
}
(function setupDashSearchSiswa(){
  const input = document.getElementById('dashSearchSiswa');
  const results = document.getElementById('dashSearchResults');
  const profile = document.getElementById('dashSearchProfile');
  if(!input) return;
  input.addEventListener('input', ()=>{
    const q = input.value.trim().toLowerCase();
    profile.innerHTML = '';
    if(q.length<2){ results.classList.remove('show'); results.innerHTML=''; return; }
    const matches = dashAllSiswaIndex_().filter(s=> s.nama.toLowerCase().includes(q)).slice(0,8);
    if(matches.length===0){
      results.innerHTML = '<button type="button" disabled style="color:var(--abu);cursor:default;">Tidak ditemukan</button>';
      results.classList.add('show');
      return;
    }
    results.innerHTML = matches.map((m,i)=>`<button type="button" data-idx="${i}">${escapeHtml(m.nama)} <span style="color:var(--abu);font-weight:400;">• ${escapeHtml(m.kelasNama)}</span></button>`).join('');
    results.classList.add('show');
    results.querySelectorAll('button[data-idx]').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const m = matches[+btn.dataset.idx];
        input.value = m.nama;
        results.classList.remove('show');
        renderDashSearchProfile_(m);
      });
    });
  });
  document.addEventListener('click', e=>{
    if(!results.contains(e.target) && e.target!==input) results.classList.remove('show');
  });
})();

function renderDashSearchProfile_(m){
  const profile = document.getElementById('dashSearchProfile');
  const kkmDash = (DB.remedialKKM===undefined||DB.remedialKKM===null) ? 70 : DB.remedialKKM;
  let rows = '';
  DB.mapelList.forEach(mapel=>{
    const utsData = peekUtsData(mapel, m.kelasId);
    if(!utsData) return;
    const {akhir} = hitungNilaiStsSiswa(utsData, m.nama);
    if(akhir===null) return;
    const cls = akhir < kkmDash ? 'bad' : 'ok';
    rows += `<div class="dash-sp-row"><span>${escapeHtml(mapel)}</span><span class="v ${cls}">${akhir}${akhir<kkmDash?' ⚠️':''}</span></div>`;
  });
  profile.innerHTML = `<div class="dash-search-profile">
    <div class="nm">${escapeHtml(m.nama)}</div>
    <div class="kl">${escapeHtml(m.kelasNama)}</div>
    ${rows || '<div class="dash-sp-row"><span style="color:var(--abu);">Belum ada Nilai Akhir Ujian tercatat</span></div>'}
  </div>`;
}

function setTileBadge_(pageId, jumlah){
  const el = document.getElementById('tileBadge-'+pageId);
  if(!el) return;
  if(jumlah>0){
    el.textContent = jumlah>99 ? '99+' : String(jumlah);
    el.classList.add('show');
  } else {
    el.textContent = '';
    el.classList.remove('show');
  }
}

// Grafik batang sederhana (SVG inline, tanpa library eksternal) untuk
// rata-rata Nilai Akhir Ujian per mapel, dengan garis putus-putus KKM.
function drawBarChartMapel_(data, kkm){
  const W = Math.max(320, data.length*70), H = 160, padL = 6, padR = 46, padB = 26, padT = 22;
  const chartW = W - padL - padR, chartH = H - padT - padB;
  const barW = Math.min(46, chartW/data.length - 14);
  const maxVal = 100;
  const yFor = v => padT + chartH - (v/maxVal)*chartH;
  const kkmY = yFor(kkm);
  let bars = '';
  data.forEach((d,i)=>{
    const x = padL + (chartW/data.length)*i + ((chartW/data.length)-barW)/2;
    const barH = (d.rata/maxVal)*chartH;
    const y = padT + chartH - barH;
    const warna = d.rata < kkm ? 'var(--merah)' : 'var(--hijau)';
    bars += `<rect x="${x}" y="${y}" width="${barW}" height="${Math.max(barH,1)}" rx="4" fill="${warna}"></rect>`;
    bars += `<text x="${x+barW/2}" y="${y-5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--teks)">${d.rata}</text>`;
    bars += `<text x="${x+barW/2}" y="${H-8}" text-anchor="middle" font-size="10" fill="var(--abu)">${escapeHtml(d.mapel.length>10?d.mapel.slice(0,9)+'…':d.mapel)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="max-width:100%;" role="img" aria-label="Grafik rata-rata nilai ujian per mata pelajaran">
    <line x1="${padL}" y1="${kkmY}" x2="${W-padR+8}" y2="${kkmY}" stroke="var(--kuning)" stroke-width="1.5" stroke-dasharray="4,3"></line>
    <text x="${W-padR+12}" y="${kkmY+3.5}" font-size="9.5" fill="var(--kuning)" font-weight="700">KKM ${kkm}</text>
    ${bars}
  </svg>`;
}


function fillMapelSelect(sel, withEmpty){
  const cur = sel.value;
  sel.innerHTML = (withEmpty? '<option value="">- pilih -</option>':'') +
    DB.mapelList.map(m=>`<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
  if(cur && [...sel.options].some(o=>o.value===cur)) sel.value = cur;
}
function fillKelasSelect(sel, withEmpty){
  const cur = sel.value;
  sel.innerHTML = (withEmpty? '<option value="">- pilih -</option>':'') +
    DB.kelasList.map(k=>`<option value="${escapeHtml(k.id)}">${escapeHtml(k.nama)}</option>`).join('');
  if(cur && [...sel.options].some(o=>o.value===cur)) sel.value = cur;
}
function escapeHtml(s){
  return (s===null||s===undefined?'':String(s)).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function refreshAllDropdowns(){
  fillMapelSelect(document.getElementById('utsMapel'));
  fillKelasSelect(document.getElementById('utsKelas'));
  if(document.getElementById('kjMapel')) fillMapelSelect(document.getElementById('kjMapel'));
  if(document.getElementById('kjKelompok')) fillKelompokSelect(document.getElementById('kjKelompok'));
  fillMapelSelect(document.getElementById('tgMapel'));
  fillKelompokSelect(document.getElementById('tgKelompok'));
  fillMapelSelect(document.getElementById('filterTgMapel'), true);
  fillKelompokSelect(document.getElementById('filterTgKelompok'), 'Semua');
  fillMapelSelect(document.getElementById('hnMapel'));
  fillKelasSelect(document.getElementById('hnKelas'));
  fillMapelSelect(document.getElementById('rmMapel'));
  fillKelasSelect(document.getElementById('rmKelas'));
  fillKelasSelect(document.getElementById('raporKelas'));
  fillMapelSelect(document.getElementById('rtMapel'));
  fillKelasSelect(document.getElementById('rtKelas'));
  const tpSel = document.getElementById('tgTP');
  tpSel.innerHTML = '';
  for(let i=1;i<=30;i++){ tpSel.innerHTML += `<option value="${i}">TP ${i}</option>`; }
}

