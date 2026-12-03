/* =========================================================================
   SETUP TUGAS
   ========================================================================= */
function renderSetupTugas(){
  fillMapelSelect(document.getElementById('tgMapel'));
  fillKelompokSelect(document.getElementById('tgKelompok'));
  fillMapelSelect(document.getElementById('filterTgMapel'), true);
  fillKelompokSelect(document.getElementById('filterTgKelompok'), 'Semua');
  if(!document.getElementById('tgTanggal').value){
    document.getElementById('tgTanggal').value = new Date().toISOString().slice(0,10);
  }
  drawTugasList();
  if(document.getElementById('tgModeNilai').value==='kelompok') drawKelompokSiswaEditor();
}
/* ---- Jenis input tambahan: angka bebas, jumlah benar, dan pilihan cepat ---- */
const PILIHAN_PRESET_ = {
  p_tiga:{short:'Ya/Sebagian/Tidak', opts:[['Ya',100],['Sebagian',60],['Tidak',0]]},
  p_tuntas:{short:'Tuntas/Belum', opts:[['Tuntas',100],['Belum Tuntas',60]]},
  p_hafalan:{short:'Hafalan', opts:[['Lancar',100],['Cukup Lancar',85],['Kurang Lancar',70],['Belum Hafal',55]]},
  p_kualitatif:{short:'SB/B/C/PB', opts:[['Sangat Baik',95],['Baik',85],['Cukup',75],['Perlu Bimbingan',60]]},
  p_huruf:{short:'A/B/C/D', opts:[['A',95],['B',85],['C',75],['D',60]]},
  p_capaian:{short:'SB/BSH/MB/BB', opts:[['Sangat Berkembang',100],['Berkembang Sesuai Harapan',85],['Mulai Berkembang',70],['Belum Berkembang',55]]},
  p_frekuensi:{short:'Sikap', opts:[['Selalu',100],['Sering',85],['Kadang-kadang',70],['Belum Muncul',55]]}
};
function isPilihan_(j){ return typeof j==='string' && j.indexOf('p_')===0 && !!PILIHAN_PRESET_[j]; }
function pilihanOpts_(t){
  const pr = PILIHAN_PRESET_[t.jenis]; if(!pr) return [];
  return pr.opts.map((o,i)=>({l:o[0], n:(Array.isArray(t.pilihanNilai) && t.pilihanNilai[i]!==undefined && t.pilihanNilai[i]!==null) ? Number(t.pilihanNilai[i]) : o[1]}));
}
function renderPilihanInputs_(jenis, nilaiArr){
  const box = document.getElementById('tgPilihanInputs'); if(!box) return;
  const pr = PILIHAN_PRESET_[jenis];
  box.innerHTML = pr ? pr.opts.map((o,i)=>{
    const v = (nilaiArr && nilaiArr[i]!==undefined && nilaiArr[i]!==null) ? nilaiArr[i] : o[1];
    return `<label style="display:flex;flex-direction:column;gap:3px;font-size:11px;min-width:92px;flex:1 1 92px;">${escapeHtml(o[0])}<input type="number" data-pn="${i}" value="${v}" min="0" max="100"></label>`;
  }).join('') : '';
}
function toggleJenisBoxes(){
  const jenis = document.getElementById('tgJenis').value;
  document.getElementById('tgAngkaHint').style.display = jenis==='angka' ? 'flex' : 'none';
  document.getElementById('tgJumlahSoalBox').style.display = jenis==='skorsoal' ? 'flex' : 'none';
  document.getElementById('tgPilihanBox').style.display = isPilihan_(jenis) ? 'flex' : 'none';
  if(isPilihan_(jenis)) renderPilihanInputs_(jenis, null);
  document.getElementById('tgSkalaBox').style.display = jenis==='skala' ? 'flex' : 'none';
  document.getElementById('tgChecklistBox').style.display = jenis==='checklist' ? 'flex' : 'none';
  document.getElementById('tgPredikatBox').style.display = jenis==='predikat' ? 'flex' : 'none';
}
document.getElementById('tgJenis').addEventListener('change', toggleJenisBoxes);
toggleJenisBoxes();

/* ---- Penilaian kelompok: pengaturan kelompok siswa per tugas ---- */
// Struktur di tugas: penilaianKelompok:true, kelompokSiswa:{ kelasId:{jumlah:N, anggota:{idSiswa:nomorKelompok}} }
let tgKelompokDraft = {};
function siswaKey_(s){ return s.id || s.nama; }
function getKelasDalamKelompok_(kelompokId){ return DB.kelasList.filter(k=> (k.kelompok||k.nama)===kelompokId); }
function toggleModeNilai(){
  const mode = document.getElementById('tgModeNilai').value;
  document.getElementById('tgKelompokSiswaBox').style.display = mode==='kelompok' ? '' : 'none';
  if(mode==='kelompok') drawKelompokSiswaEditor();
}
function setModeNilaiDariTugas_(t){
  document.getElementById('tgModeNilai').value = (t && t.penilaianKelompok) ? 'kelompok' : 'individu';
  tgKelompokDraft = (t && t.penilaianKelompok && t.kelompokSiswa) ? JSON.parse(JSON.stringify(t.kelompokSiswa)) : {};
  toggleModeNilai();
}
/* Skor tiap siswa untuk dasar pembagian: 'harian' (rata-rata nilai harian mapel ini),
   'sts' (nilai akhir STS/UTS) atau 'acak' (tanpa skor). Hasil: {kunciSiswa: angka|null} */
function hitungSkorKelompok_(k, dasar){
  const out = {};
  const mapel = document.getElementById('tgMapel').value;
  const kelompokId = document.getElementById('tgKelompok').value;
  (k.siswa||[]).forEach(sw=>{ out[siswaKey_(sw)] = null; });
  if(dasar==='harian'){
    const tugasList = DB.tugas.filter(t=> t.mapel===mapel && t.kelompok===kelompokId && t.id!==editingTugasId);
    (k.siswa||[]).forEach(sw=>{
      const arr = [];
      tugasList.forEach(t=>{
        const v = nilaiAkhir_(t, sw.nama);
        if(v!==null && v!==undefined) arr.push(v);
      });
      if(arr.length) out[siswaKey_(sw)] = Math.round(arr.reduce((x,y)=>x+y,0)/arr.length*100)/100;
    });
  } else if(dasar==='sts'){
    const ut = peekUtsData(mapel, k.id);
    (k.siswa||[]).forEach(sw=>{
      const r = hitungNilaiStsSiswa(ut, sw.nama, mapel, k.id);
      if(r && r.akhir!==null && r.akhir!==undefined) out[siswaKey_(sw)] = r.akhir;
    });
  }
  return out;
}
function drawKelompokSiswaEditor(){
  const box = document.getElementById('tgKelompokSiswaList');
  const kelasArr = getKelasDalamKelompok_(document.getElementById('tgKelompok').value);
  if(!kelasArr.length){ box.innerHTML = '<div class="empty-note">Pilih kelas terlebih dahulu.</div>'; return; }
  box.innerHTML = kelasArr.map(k=>{
    const siswa = k.siswa || [];
    if(!tgKelompokDraft[k.id]) tgKelompokDraft[k.id] = {jumlah: Math.max(1, Math.ceil(siswa.length/4)), anggota:{}};
    const d = tgKelompokDraft[k.id];
    if(!d.anggota) d.anggota = {};
    if(!d.dasar) d.dasar = 'harian';
    const jml = Math.max(1, +d.jumlah || 1);
    const skor = hitungSkorKelompok_(k, d.dasar);
    const info = {};
    for(let n=1;n<=jml;n++) info[n] = {n:0, jumlahSkor:0, totalSkor:0, L:0, P:0};
    let tanpa = 0;
    siswa.forEach(sw=>{
      const no = d.anggota[siswaKey_(sw)];
      if(no && no<=jml){
        const g = info[no]; g.n++;
        if(sw.jk==='L') g.L++; else if(sw.jk==='P') g.P++;
        const sc = skor[siswaKey_(sw)];
        if(sc!==null && sc!==undefined){ g.jumlahSkor++; g.totalSkor += sc; }
      } else tanpa++;
    });
    const ringkas = Object.keys(info).map(n=>{
      const g = info[n];
      let jkTxt = '';
      if(g.n){ if(g.L&&!g.P) jkTxt=' (L)'; else if(g.P&&!g.L) jkTxt=' (P)'; else if(g.L&&g.P) jkTxt=' (L+P)'; }
      const rata = g.jumlahSkor ? ` • rata-rata ${Math.round(g.totalSkor/g.jumlahSkor*10)/10}` : '';
      return `<div>K${n}${jkTxt}: ${g.n} siswa${rata}</div>`;
    }).join('') + `<div>Tanpa kelompok: ${tanpa}</div>`;
    const opsi = no => `<option value="">Tanpa kelompok</option>` + Array.from({length:jml},(_,i)=>`<option value="${i+1}" ${no===i+1?'selected':''}>Kelompok ${i+1}</option>`).join('');
    const tanpaJk = siswa.filter(sw=> sw.jk!=='L' && sw.jk!=='P').length;
    return `<div class="kj-kelas">
      <div class="kj-head">
        <strong>Kelas ${escapeHtml(k.nama)}</strong>
        <label style="font-size:12px;">Jumlah kelompok</label>
        <input type="number" min="1" max="20" value="${jml}" data-kj-jumlah="${escapeHtml(k.id)}">
      </div>
      <div class="kj-head" style="margin-top:6px;">
        <label style="font-size:12px;">Bagi otomatis berdasarkan</label>
        <select data-kj-dasar="${escapeHtml(k.id)}" style="max-width:210px;">
          <option value="harian" ${d.dasar==='harian'?'selected':''}>Nilai Harian (rata-rata)</option>
          <option value="sts" ${d.dasar==='sts'?'selected':''}>Nilai Akhir STS</option>
          <option value="acak" ${d.dasar==='acak'?'selected':''}>Acak (tanpa nilai)</option>
        </select>
        <label style="font-size:12px;display:flex;align-items:center;gap:5px;"><input type="checkbox" data-kj-pisah="${escapeHtml(k.id)}" ${d.pisahJk?'checked':''} style="width:auto;"> Pisahkan laki-laki &amp; perempuan</label>
      </div>
      <div class="btn-row" style="margin-top:6px;">
        <button type="button" class="btn" data-kj-auto="${escapeHtml(k.id)}" style="font-size:12px;padding:6px 11px;">⚖️ Bagi otomatis</button>
        <button type="button" class="btn secondary" data-kj-reset="${escapeHtml(k.id)}" style="font-size:12px;padding:6px 11px;">Kosongkan</button>
      </div>
      <small class="hint">Bagi otomatis membuat kelompok seimbang: siswa berkemampuan tinggi dan rendah disebar merata (pola ular) ke semua kelompok. Setelah itu Anda tetap bisa memindahkan siswa secara manual lewat pilihan kelompok di bawah. Jenis kelamin (L/P) disimpan di data siswa dan dipakai untuk pemisahan.${tanpaJk? ` <b>${tanpaJk} siswa belum diisi L/P.</b>`:''}</small>
      ${kjPanel_(k, d, skor, jml)}
      <div class="kj-sub">Atur manual per siswa</div>
      ${siswa.length? siswa.map(sw=>{
        const key = siswaKey_(sw), sc = skor[key];
        return `<div class="kj-row"><span>${escapeHtml(sw.nama)}${sc!==null&&sc!==undefined?` <small class="hint">(${sc})</small>`:''}</span>
          <select data-kj-jk-kelas="${escapeHtml(k.id)}" data-kj-jk-siswa="${escapeHtml(key)}" style="max-width:62px;" title="Jenis kelamin">
            <option value="" ${!sw.jk?'selected':''}>L/P</option><option value="L" ${sw.jk==='L'?'selected':''}>L</option><option value="P" ${sw.jk==='P'?'selected':''}>P</option>
          </select>
          <select data-kj-kelas="${escapeHtml(k.id)}" data-kj-siswa="${escapeHtml(key)}">${opsi(d.anggota[key]&&d.anggota[key]<=jml ? d.anggota[key] : null)}</select></div>`;
      }).join('') : '<div class="empty-note">Belum ada siswa di kelas ini.</div>'}
    </div>`;
  }).join('');
}

/* ---- Kartu kelompok, selisih keadilan, dan pengoptimal ---- */
let KJ_SEL = null; // {kelas, key} siswa yang sedang dipilih untuk dipindah/ditukar
function kjStat_(k, d, skor, jml){
  const g = {}, tanpa = [];
  for(let n=1;n<=jml;n++) g[n] = {n:0, sum:0, ns:0, L:0, P:0, m:[]};
  (k.siswa||[]).forEach(sw=>{
    const key = siswaKey_(sw), no = d.anggota[key], sc = skor[key];
    if(no && no<=jml){
      const x = g[no]; x.n++; x.m.push({sw, key, sc});
      if(sc!==null && sc!==undefined){ x.sum += sc; x.ns++; }
      if(sw.jk==='L') x.L++; else if(sw.jk==='P') x.P++;
    } else tanpa.push({sw, key, sc});
  });
  Object.keys(g).forEach(n=>{ g[n].avg = g[n].ns ? g[n].sum/g[n].ns : null; });
  return {g, tanpa};
}
function kjAdil_(st, pisahJk){
  const isu = [], ids = Object.keys(st.g), terisi = ids.filter(n=> st.g[n].n);
  if(terisi.length < 2) return {ok:null, isu};
  const ukuran = ids.map(n=> st.g[n].n), gap = Math.max(...ukuran) - Math.min(...ukuran);
  if(gap > (pisahJk ? 2 : 1)) isu.push(`Jumlah anggota timpang (${Math.min(...ukuran)}–${Math.max(...ukuran)} siswa).`);
  const avgId = ids.filter(n=> st.g[n].avg!==null);
  if(avgId.length >= 2){
    avgId.sort((a,b)=> st.g[a].avg - st.g[b].avg);
    const lo = avgId[0], hi = avgId[avgId.length-1], sel = st.g[hi].avg - st.g[lo].avg;
    if(sel > 5) isu.push(`Rata-rata nilai selisih ${Math.round(sel*10)/10} poin (K${hi} tertinggi, K${lo} terendah).`);
  }
  const L = ids.reduce((a,n)=>a+st.g[n].L,0), P = ids.reduce((a,n)=>a+st.g[n].P,0);
  if(!pisahJk && L && P){
    ids.forEach(n=>{ const x = st.g[n]; if(x.n>=2 && (x.L===0 || x.P===0) && (x.L+x.P)===x.n) isu.push(`K${n} semuanya ${x.L? 'laki-laki':'perempuan'}.`); });
  }
  if(st.tanpa.length) isu.push(`${st.tanpa.length} siswa belum masuk kelompok (dinilai sendiri).`);
  return {ok: isu.length===0, isu};
}
function kjPanel_(k, d, skor, jml){
  const st = kjStat_(k, d, skor, jml), adil = kjAdil_(st, d.pisahJk), esc = escapeHtml;
  const sel = (KJ_SEL && KJ_SEL.kelas===k.id) ? KJ_SEL.key : null;
  const chip = m => `<button type="button" class="kj-chip${sel===m.key?' sel':''}" data-kj-chip="${esc(k.id)}" data-kj-key="${esc(m.key)}">${esc(m.sw.nama)}${m.sc!==null&&m.sc!==undefined?`<small>${Math.round(m.sc)}</small>`:''}</button>`;
  const pindah = n => sel ? `<button type="button" class="btn secondary" data-kj-pindah="${n}" data-kj-pk="${esc(k.id)}">Pindahkan ke sini</button>` : '';
  let html = '';
  if(adil.ok===true) html += `<div class="kj-adil ok">✓ Kelompok sudah seimbang (jumlah anggota &amp; rata-rata nilai).</div>`;
  else if(adil.ok===false) html += `<div class="kj-adil warn">⚠ Perlu disesuaikan:<ul>${adil.isu.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><button type="button" class="btn" data-kj-seimbang="${esc(k.id)}">⚖️ Seimbangkan otomatis</button></div>`;
  html += Object.keys(st.g).map(n=>{
    const x = st.g[n];
    const meta = [x.n+' siswa', x.avg!==null ? 'rata-rata '+(Math.round(x.avg*10)/10) : '', (x.L||x.P) ? 'L'+x.L+' P'+x.P : ''].filter(Boolean).join(' • ');
    return `<div class="kj-card"><div class="kj-card-h"><b>Kelompok ${n}</b><span>${meta}</span>${pindah(n)}</div><div class="kj-chips">${x.m.map(chip).join('') || '<small class="hint">Belum ada anggota</small>'}</div></div>`;
  }).join('');
  if(st.tanpa.length || sel) html += `<div class="kj-card"><div class="kj-card-h"><b>Tanpa kelompok</b><span>${st.tanpa.length} siswa</span>${pindah(0)}</div><div class="kj-chips">${st.tanpa.map(chip).join('') || '<small class="hint">Kosong</small>'}</div></div>`;
  html += `<small class="hint">Ketuk satu siswa, lalu ketuk siswa lain untuk menukar kelompok, atau ketuk "Pindahkan ke sini". Angka kecil di samping nama adalah nilai dasar pembagian.</small>`;
  return html;
}
// Tukar-tukar siswa antar kelompok (ukuran kelompok tetap) agar rata-rata nilai & komposisi L/P serata mungkin
function kjOptimasi_(k, d, skor){
  const jml = Math.max(1, +d.jumlah||1);
  const siswa = (k.siswa||[]).filter(sw=>{ const n = d.anggota[siswaKey_(sw)]; return n && n<=jml; });
  if(jml<2 || siswa.length<3) return;
  const vals = siswa.map(sw=>skor[siswaKey_(sw)]).filter(v=> v!==null && v!==undefined);
  const mean = vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : 0;
  const nilai = sw => { const v = skor[siswaKey_(sw)]; return (v===null||v===undefined) ? mean : v; };
  const totL = siswa.filter(x=>x.jk==='L').length, totP = siswa.filter(x=>x.jk==='P').length;
  const biaya = ()=>{
    const g = {};
    siswa.forEach(sw=>{ const n = d.anggota[siswaKey_(sw)]; const x = g[n] || (g[n] = {n:0,s:0,L:0}); x.n++; x.s += nilai(sw); if(sw.jk==='L') x.L++; });
    const arr = Object.values(g), avgs = arr.map(x=>x.s/x.n), m = avgs.reduce((a,b)=>a+b,0)/avgs.length;
    let c = avgs.reduce((a,v)=>a+(v-m)*(v-m), 0);
    if(!d.pisahJk && totL && totP) arr.forEach(x=>{ const e = x.n*totL/siswa.length; c += 4*(x.L-e)*(x.L-e); });
    return c;
  };
  let best = biaya(), baik = true, putaran = 0;
  while(baik && putaran++ < 50){
    baik = false;
    for(let i=0;i<siswa.length;i++) for(let j=i+1;j<siswa.length;j++){
      const A = siswa[i], B = siswa[j], ka = siswaKey_(A), kb = siswaKey_(B);
      if(d.anggota[ka]===d.anggota[kb]) continue;
      if(d.pisahJk && A.jk!==B.jk) continue;
      [d.anggota[ka], d.anggota[kb]] = [d.anggota[kb], d.anggota[ka]];
      const c = biaya();
      if(c < best-1e-9){ best = c; baik = true; }
      else [d.anggota[ka], d.anggota[kb]] = [d.anggota[kb], d.anggota[ka]];
    }
  }
}
// Pembagian otomatis seimbang: urut berdasarkan skor lalu sebar pola ular (1..n, n..1, ...)
function bagiKelompokOtomatis_(kelasId){
  const k = getKelasObj(kelasId), d = tgKelompokDraft[kelasId];
  if(!k || !d) return;
  const siswa = k.siswa || [];
  if(!siswa.length){ showToast('Belum ada siswa di kelas ini.'); return; }
  const jml = Math.max(1, +d.jumlah||1), dasar = d.dasar||'harian';
  const skor = hitungSkorKelompok_(k, dasar);
  const list = siswa.map(sw=>({key: siswaKey_(sw), jk: sw.jk||'', skor: skor[siswaKey_(sw)]}));
  if(dasar!=='acak' && !list.some(x=> x.skor!==null && x.skor!==undefined)){
    showToast(dasar==='sts' ? 'Belum ada Nilai Akhir STS untuk kelas ini. Pilih dasar lain atau isi nilai STS dulu.' : 'Belum ada nilai harian untuk mapel & kelas ini. Pilih dasar lain atau isi nilai harian dulu.');
    return;
  }
  let pools;
  if(d.pisahJk){
    const tanpaJk = list.filter(x=> x.jk!=='L' && x.jk!=='P').length;
    if(tanpaJk){ showToast(`Isi dulu L/P untuk ${tanpaJk} siswa yang belum diisi, lalu bagi otomatis lagi.`); return; }
    const L = list.filter(x=>x.jk==='L'), P = list.filter(x=>x.jk==='P');
    if(L.length && P.length){
      if(jml<2){ showToast('Untuk memisahkan laki-laki & perempuan, jumlah kelompok minimal 2.'); return; }
      let gL = Math.min(jml-1, Math.max(1, Math.round(jml*L.length/list.length)));
      let gP = jml-gL;
      if(gP>P.length){ gP=P.length; gL=jml-gP; }
      if(gL>L.length){ gL=L.length; gP=jml-gL; }
      pools = [{list:L, from:1, n:gL}, {list:P, from:gL+1, n:gP}];
    } else pools = [{list, from:1, n:jml}];
  } else pools = [{list, from:1, n:jml}];
  const acak = arr => { const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  d.anggota = {};
  pools.forEach(pool=>{
    const n = Math.max(1, pool.n), ukuran = new Array(n).fill(0);
    const taruh = (x, idx)=>{ d.anggota[x.key] = pool.from + idx; ukuran[idx]++; };
    if(dasar==='acak'){
      acak(pool.list).forEach((x,i)=> taruh(x, i%n));
    } else {
      const bernilai = pool.list.filter(x=> x.skor!==null && x.skor!==undefined).sort((a,b)=> b.skor-a.skor);
      const tanpaNilai = acak(pool.list.filter(x=> x.skor===null || x.skor===undefined));
      bernilai.forEach((x,i)=>{
        const ronde = Math.floor(i/n), pos = i%n;
        taruh(x, ronde%2===0 ? pos : n-1-pos);
      });
      tanpaNilai.forEach(x=>{ taruh(x, ukuran.indexOf(Math.min(...ukuran))); });
    }
  });
  kjOptimasi_(k, d, skor);
  KJ_SEL = null;
  drawKelompokSiswaEditor();
  showToast('Kelompok dibagi otomatis & diseimbangkan. Anda masih bisa menukar siswa secara manual.');
}
(function(){
  const box = document.getElementById('tgKelompokSiswaList');
  box.addEventListener('change', e=>{
    const el = e.target;
    if(el.dataset.kjJumlah){
      const d = tgKelompokDraft[el.dataset.kjJumlah]; if(!d) return;
      const jml = Math.min(20, Math.max(1, +el.value || 1));
      d.jumlah = jml;
      Object.keys(d.anggota).forEach(id=>{ if(d.anggota[id] > jml) delete d.anggota[id]; });
      drawKelompokSiswaEditor();
    } else if(el.dataset.kjDasar){
      const d = tgKelompokDraft[el.dataset.kjDasar]; if(!d) return;
      d.dasar = el.value; drawKelompokSiswaEditor();
    } else if(el.dataset.kjPisah){
      const d = tgKelompokDraft[el.dataset.kjPisah]; if(!d) return;
      d.pisahJk = el.checked; drawKelompokSiswaEditor();
    } else if(el.dataset.kjJkSiswa){
      const k = getKelasObj(el.dataset.kjJkKelas); if(!k) return;
      const sw = (k.siswa||[]).find(x=> siswaKey_(x)===el.dataset.kjJkSiswa); if(!sw) return;
      sw.jk = el.value; saveDB(); drawKelompokSiswaEditor();
    } else if(el.dataset.kjSiswa){
      const d = tgKelompokDraft[el.dataset.kjKelas]; if(!d) return;
      if(el.value==='') delete d.anggota[el.dataset.kjSiswa]; else d.anggota[el.dataset.kjSiswa] = +el.value;
      drawKelompokSiswaEditor();
    }
  });
  box.addEventListener('click', e=>{
    const btn = e.target.closest('button'); if(!btn) return;
    if(btn.dataset.kjChip){
      const kelas = btn.dataset.kjChip, key = btn.dataset.kjKey, d = tgKelompokDraft[kelas]; if(!d) return;
      if(!KJ_SEL || KJ_SEL.kelas!==kelas) KJ_SEL = {kelas, key};
      else if(KJ_SEL.key===key) KJ_SEL = null;
      else {
        const a = d.anggota[KJ_SEL.key], b = d.anggota[key];
        if(b) d.anggota[KJ_SEL.key] = b; else delete d.anggota[KJ_SEL.key];
        if(a) d.anggota[key] = a; else delete d.anggota[key];
        KJ_SEL = null;
      }
      drawKelompokSiswaEditor();
    } else if(btn.dataset.kjPindah!==undefined){
      const d = tgKelompokDraft[btn.dataset.kjPk]; if(!d || !KJ_SEL) return;
      const n = +btn.dataset.kjPindah;
      if(n) d.anggota[KJ_SEL.key] = n; else delete d.anggota[KJ_SEL.key];
      KJ_SEL = null; drawKelompokSiswaEditor();
    } else if(btn.dataset.kjSeimbang){
      const k = getKelasObj(btn.dataset.kjSeimbang), d = tgKelompokDraft[btn.dataset.kjSeimbang]; if(!k || !d) return;
      kjOptimasi_(k, d, hitungSkorKelompok_(k, d.dasar||'harian'));
      drawKelompokSiswaEditor(); showToast('Kelompok diseimbangkan. Ukuran tiap kelompok tidak berubah.');
    } else if(btn.dataset.kjAuto){ bagiKelompokOtomatis_(btn.dataset.kjAuto); }
    else if(btn.dataset.kjReset){
      if(tgKelompokDraft[btn.dataset.kjReset]) tgKelompokDraft[btn.dataset.kjReset].anggota = {};
      drawKelompokSiswaEditor();
    }
  });
})();
document.getElementById('tgModeNilai').addEventListener('change', toggleModeNilai);
document.getElementById('tgKelompok').addEventListener('change', ()=>{ if(document.getElementById('tgModeNilai').value==='kelompok') drawKelompokSiswaEditor(); });
// Ambil pengaturan kelompok (hanya kelas pada kelompok paralel terpilih & siswa yang masih ada)
function ambilKelompokSiswaUntukSimpan_(kelompokId){
  const out = {}; let total = 0;
  getKelasDalamKelompok_(kelompokId).forEach(k=>{
    const d = tgKelompokDraft[k.id]; if(!d) return;
    const jml = Math.max(1, +d.jumlah||1), anggota = {};
    (k.siswa||[]).forEach(sw=>{ const no = (d.anggota||{})[siswaKey_(sw)]; if(no && no<=jml){ anggota[siswaKey_(sw)] = no; total++; } });
    out[k.id] = {jumlah: jml, anggota, dasar: d.dasar||'harian', pisahJk: !!d.pisahJk};
  });
  return {data: out, total};
}
// Nomor kelompok siswa pada suatu tugas (null = individu) & daftar nama satu kelompok
function noKelompokSiswa_(t, kelasId, nama){
  if(!t || !t.penilaianKelompok || !t.kelompokSiswa) return null;
  const d = t.kelompokSiswa[kelasId]; if(!d || !d.anggota) return null;
  const sw = getSiswaList(kelasId).find(x=>x.nama===nama); if(!sw) return null;
  return d.anggota[siswaKey_(sw)] || null;
}
function namaSekelompok_(t, kelasId, nama){
  const no = noKelompokSiswa_(t, kelasId, nama);
  if(!no) return [nama];
  const d = t.kelompokSiswa[kelasId];
  return getSiswaList(kelasId).filter(x=> d.anggota[siswaKey_(x)]===no).map(x=>x.nama);
}

document.getElementById('btnSimpanTugas').addEventListener('click', ()=>{
  const mapel = document.getElementById('tgMapel').value;
  const kelompok = document.getElementById('tgKelompok').value;
  const nama = document.getElementById('tgNama').value.trim();
  const tp = +document.getElementById('tgTP').value;
  const nilaiMaks = +document.getElementById('tgNilaiMaks').value || 100;
  const tanggal = document.getElementById('tgTanggal').value;
  const keterangan = document.getElementById('tgKeterangan').value.trim();
  const jenis = document.getElementById('tgJenis').value;
  if(!mapel || !kelompok){ showToast('Pilih mapel dan kelas.'); return; }
  if(!nama){ showToast('Nama tugas wajib diisi.'); return; }
  if(nilaiMaks<=0){ showToast('Nilai maksimal harus lebih dari 0.'); return; }
  const dataTugas = {mapel, kelompok, tp, nama, nilaiMaks, keterangan, tanggal, jenis};
  if(jenis==='skala'){ dataTugas.skalaMax = +document.getElementById('tgSkalaMax').value; }
  if(jenis==='checklist'){
    const cn = +document.getElementById('tgChecklistNilai').value;
    const cnTidak = +document.getElementById('tgChecklistNilaiTidak').value;
    if(isNaN(cn) || cn<0 || cn>100){ showToast('Nilai jika dicentang harus antara 0-100.'); return; }
    if(isNaN(cnTidak) || cnTidak<0 || cnTidak>100){ showToast('Nilai jika tidak dicentang harus antara 0-100.'); return; }
    dataTugas.checklistNilai = cn;
    dataTugas.checklistNilaiTidak = cnTidak;
  }
  if(jenis==='predikat'){
    const pb = +document.getElementById('tgPredikatBawah').value || 0;
    const pa = +document.getElementById('tgPredikatAtas').value || 100;
    if(pb<0 || pa>100 || pb>=pa){ showToast('Batas predikat tidak valid: batas bawah harus lebih kecil dari batas atas, dan berada di rentang 0-100.'); return; }
    dataTugas.predikatBawah = pb;
    dataTugas.predikatAtas = pa;
  }
  if(jenis==='skorsoal'){
    const js = Math.floor(+document.getElementById('tgJumlahSoal').value);
    if(!(js>=1 && js<=1000)){ showToast('Jumlah soal harus antara 1-1000.'); return; }
    dataTugas.jumlahSoal = js;
  }
  if(isPilihan_(jenis)){
    const arr = [...document.querySelectorAll('#tgPilihanInputs input[data-pn]')].map(i=>i.value===''? NaN : Number(i.value));
    if(arr.length===0 || arr.some(n=>isNaN(n) || n<0 || n>100)){ showToast('Nilai tiap pilihan harus angka 0-100.'); return; }
    dataTugas.pilihanNilai = arr;
  }
  if(document.getElementById('tgModeNilai').value==='kelompok'){
    const hasil = ambilKelompokSiswaUntukSimpan_(kelompok);
    if(hasil.total===0){ showToast('Penilaian kelompok dipilih, tapi belum ada siswa yang dimasukkan ke kelompok.'); return; }
    dataTugas.penilaianKelompok = true;
    dataTugas.kelompokSiswa = hasil.data;
  } else {
    dataTugas.penilaianKelompok = false;
    dataTugas.kelompokSiswa = null;
  }
  if(editingTugasId){
    const idx = DB.tugas.findIndex(x=>x.id===editingTugasId);
    if(idx>-1){ DB.tugas[idx] = {...DB.tugas[idx], ...dataTugas}; }
    saveDB();
    batalEditTugas();
    drawTugasList();
    showToast('Tugas diperbarui.');
  } else {
    const t = {id: uid(), ...dataTugas};
    DB.tugas.push(t);
    saveDB();
    document.getElementById('tgNama').value='';
    document.getElementById('tgKeterangan').value='';
    document.getElementById('tgFormTitle').textContent = 'Tambah Tugas Baru';
    drawTugasList();
    showToast('Tugas disimpan.');
  }
});


/* ---- Daftar tugas mengikuti pilihan Mapel & Kelas di formulir (default) ---- */
function tgIkuti_(){ const c = document.getElementById('filterTgIkuti'); return !c || c.checked; }
function tgSyncFilter_(){
  const fm = document.getElementById('filterTgMapel'), fk = document.getElementById('filterTgKelompok');
  const ikuti = tgIkuti_();
  fm.disabled = fk.disabled = ikuti;
  if(ikuti){
    fm.value = document.getElementById('tgMapel').value;
    fk.value = document.getElementById('tgKelompok').value;
  }
}
(function(){
  const c = document.getElementById('filterTgIkuti');
  try{ if(localStorage.getItem('rn_tg_ikuti')==='0') c.checked = false; }catch(e){}
  c.addEventListener('change', ()=>{
    try{ localStorage.setItem('rn_tg_ikuti', c.checked ? '1' : '0'); }catch(e){}
    drawTugasList();
  });
  ['tgMapel','tgKelompok'].forEach(id=> document.getElementById(id).addEventListener('change', ()=>{ if(tgIkuti_()) drawTugasList(); }));
})();
document.getElementById('filterTgMapel').addEventListener('change', drawTugasList);
document.getElementById('filterTgKelompok').addEventListener('change', drawTugasList);
document.getElementById('filterTgCari').addEventListener('input', debounce_(drawTugasList, CARI_DEBOUNCE_MS));
document.getElementById('filterTgUrutkan').addEventListener('change', drawTugasList);

function jenisLabel(t){
  const dasar = jenisLabelDasar_(t);
  return t.penilaianKelompok ? dasar + ' • 👥 Kelompok' : dasar;
}
function jenisLabelDasar_(t){
  if(t.jenis==='skala') return `Skala 1-${t.skalaMax}`;
  if(t.jenis==='checklist'){
    const nTidak = (t.checklistNilaiTidak!==undefined && t.checklistNilaiTidak!==null) ? t.checklistNilaiTidak : 0;
    return `Ceklis (✓${t.checklistNilai} / ✗${nTidak})`;
  }
  if(t.jenis==='predikat') return `Predikat (${t.predikatBawah}-${t.predikatAtas})`;
  if(t.jenis==='angka') return `Angka 0-${t.nilaiMaks}`;
  if(t.jenis==='skorsoal') return `Benar dari ${t.jumlahSoal} soal`;
  if(isPilihan_(t.jenis)) return PILIHAN_PRESET_[t.jenis].short;
  return t.jenis;
}
function jumlahNilaiTerisi(tugasId){
  const rec = DB.nilaiHarian[tugasId] || {};
  return Object.values(rec).filter(v => v!==null && v!==undefined && v!=='').length;
}
function urutkanTugas(list, mode){
  const arr = list.slice();
  if(mode==='tanggal_terlama') arr.sort((a,b)=> (a.tanggal||'').localeCompare(b.tanggal||''));
  else if(mode==='nama_az') arr.sort((a,b)=> a.nama.localeCompare(b.nama,'id'));
  else if(mode==='nama_za') arr.sort((a,b)=> b.nama.localeCompare(a.nama,'id'));
  else if(mode==='tp') arr.sort((a,b)=> (a.tp||0)-(b.tp||0));
  else arr.sort((a,b)=> (b.tanggal||'').localeCompare(a.tanggal||'')); // tanggal_terbaru (default)
  return arr;
}
function drawTugasList(){
  tgSyncFilter_();
  const fm = document.getElementById('filterTgMapel').value;
  const fk = document.getElementById('filterTgKelompok').value;
  const fc = document.getElementById('filterTgCari').value.trim().toLowerCase();
  const urut = document.getElementById('filterTgUrutkan').value;
  let list = DB.tugas.filter(t => (!fm || t.mapel===fm) && (!fk || t.kelompok===fk) && (!fc || t.nama.toLowerCase().includes(fc)));
  list = urutkanTugas(list, urut);
  const box = document.getElementById('tugasListBox');
  if(list.length===0){ box.innerHTML = tgIkuti_() ? `<div class="empty-note">Belum ada tugas untuk ${escapeHtml(fm||'-')} • ${escapeHtml(kelompokLabel(fk)||'-')}. Isi formulir di atas untuk menambahkannya.</div>` : '<div class="empty-note">Belum ada tugas yang cocok dengan filter.</div>'; return; }
  box.innerHTML = list.map(t=>{
    const terisi = jumlahNilaiTerisi(t.id);
    const belumAdaNilai = terisi===0;
    return `<div class="tugas-item">
      <div class="top">
        <div>
          <strong>${escapeHtml(t.nama)}</strong>
          ${belumAdaNilai? `<span class="pill merah">Belum ada nilai</span>` : `<span class="pill hijau">${terisi} nilai terisi</span>`}
          <div class="meta">${escapeHtml(t.mapel)} • ${escapeHtml(kelompokLabel(t.kelompok))} • TP${t.tp} • Maks ${t.nilaiMaks} • ${jenisLabel(t)}${t.tanggal? ' • '+t.tanggal:''}</div>
          ${t.keterangan? `<div class="meta">📝 ${escapeHtml(t.keterangan)}</div>`:''}
        </div>
        <div class="btn-row" style="margin-top:0;flex-direction:column;gap:6px;">
          <button class="btn secondary" data-edit-tugas="${t.id}" style="max-width:90px;">✏️ Edit</button>
          <button class="btn secondary" data-dup-tugas="${t.id}" style="max-width:90px;">📋 Duplikat</button>
          <button class="btn danger" data-del-tugas="${t.id}" style="max-width:90px;">Hapus</button>
        </div>
      </div>
    </div>`;
  }).join('');
  box.querySelectorAll('[data-del-tugas]').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const id = btn.dataset.delTugas;
      const t = DB.tugas.find(x=>x.id===id);
      const terisi = jumlahNilaiTerisi(id);
      const pesan = terisi>0
        ? `Hapus tugas "${t?t.nama:''}"?\n\n⚠️ Ada ${terisi} nilai siswa yang sudah diinput untuk tugas ini dan akan IKUT TERHAPUS.`
        : `Hapus tugas "${t?t.nama:''}"? Belum ada nilai siswa yang terisi untuk tugas ini.`;
      if(!(await confirmDialog(pesan, {confirmLabel:'Hapus', danger:true}))) return;
      // Simpan salinan untuk "Urungkan": posisi tugas, nilai siswa, dan posisi di tiap konfigurasi kolom.
      const tugasIdx = DB.tugas.findIndex(x=>x.id===id);
      const tugasObj = tugasIdx >= 0 ? DB.tugas[tugasIdx] : null;
      const nilaiLama = DB.nilaiHarian[id];
      const posKolom = {};
      Object.keys(DB.hnKolomConfig).forEach(k=>{
        const i = Array.isArray(DB.hnKolomConfig[k]) ? DB.hnKolomConfig[k].indexOf(id) : -1;
        if(i !== -1) posKolom[k] = i;
      });
      DB.tugas = DB.tugas.filter(t=>t.id!==id);
      delete DB.nilaiHarian[id];
      Object.keys(DB.hnKolomConfig).forEach(k=>{
        DB.hnKolomConfig[k] = DB.hnKolomConfig[k].filter(tid=>tid!==id);
      });
      // Catat tombstone-nya SEBELUM disimpan/disinkron, supaya siklus
      // sinkron berikutnya tahu tugas ini SENGAJA dihapus dan tidak
      // menariknya balik dari server (lihat catatan di defaultDB & pushToFirebase).
      if(!DB.tugasTombstone) DB.tugasTombstone = {};
      DB.tugasTombstone[id] = Date.now();
      if(editingTugasId===id) batalEditTugas();
      saveDB(); drawTugasList();
      if(tugasObj){
        tawarkanUndo_('Tugas "'+tugasObj.nama+'" dihapus.', ()=>{
          if(!DB.tugas.some(x=>x.id===id)) DB.tugas.splice(Math.min(tugasIdx, DB.tugas.length), 0, tugasObj);
          if(nilaiLama !== undefined) DB.nilaiHarian[id] = nilaiLama;
          Object.keys(posKolom).forEach(k=>{
            if(!Array.isArray(DB.hnKolomConfig[k])) DB.hnKolomConfig[k] = [];
            if(DB.hnKolomConfig[k].indexOf(id) === -1) DB.hnKolomConfig[k].splice(Math.min(posKolom[k], DB.hnKolomConfig[k].length), 0, id);
          });
          if(!DB.tugasTombstone) DB.tugasTombstone = {};
          DB.tugasTombstone[id] = -Date.now();   // negatif = dihidupkan kembali; menang atas penghapusan lama saat sinkron
          saveDB(); drawTugasList(); showToast('Tugas dipulihkan.');
        });
      } else { showToast('Tugas dihapus.'); }
    });
  });
  box.querySelectorAll('[data-dup-tugas]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const t = DB.tugas.find(x=>x.id===btn.dataset.dupTugas);
      if(t) duplikatTugas(t);
    });
  });
  box.querySelectorAll('[data-edit-tugas]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const t = DB.tugas.find(x=>x.id===btn.dataset.editTugas);
      if(t) mulaiEditTugas(t);
    });
  });
}

