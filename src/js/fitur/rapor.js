/* =========================================================================
   RAPOR RINGKAS (SEMUA MAPEL PER SISWA, PER KELAS)
   ========================================================================= */
/* ---------- Pengaturan Rapor kustom ---------- */
function raporKonfigDefault_(){
  return {
    ujianNama: 'UTS/UAS',
    ujianIds: [UJIAN_DEFAULT_ID],
    ujianNilai: 'katrol',            // 'katrol' | 'akhir'
    tpHarian: {tampil:true,  jumlah:0},   // TP dari nilai harian, jumlah 0 = semua TP yang ada
    tpOto:    {tampil:false, jumlah:0},   // TP otomatis dari katrol ujian, jumlah 0 = ikut halaman UTS/STS
    akhirTP: 'harian',               // nilai akhir memakai TP 'harian' atau 'otomatis' (tidak digabung)
    akhir: {aktif:true, bobotTP:2, bobotUjian:1, bulat:true},
    tampil: {ujian:true},
    perMapel: {}                     // pengaturan khusus per mapel (menimpa pengaturan bawaan)
  };
}
function normInti_(c, def){
  const a = Object.assign({}, def.akhir, c.akhir||{});
  a.aktif = !!a.aktif; a.bulat = a.bulat!==false;
  a.bobotTP = Math.max(0, Number(a.bobotTP)||0);
  a.bobotUjian = Math.max(0, Number(a.bobotUjian)||0);
  let h = c.tpHarian, o = c.tpOto, akhirTP = c.akhirTP;
  if(!h && !o && c.tpSumber){   // format lama (satu sumber saja)
    const oto = c.tpSumber==='otomatis';
    h = {tampil: !oto, jumlah: c.tpJumlah}; o = {tampil: oto, jumlah: c.tpJumlah};
    akhirTP = oto ? 'otomatis' : 'harian';
  }
  const nj = x=> Math.max(0, Math.min(30, parseInt(x,10)||0));
  h = Object.assign({}, def.tpHarian, h||{}); o = Object.assign({}, def.tpOto, o||{});
  return {
    ujianNama: String(c.ujianNama||def.ujianNama).slice(0,30),
    ujianIds: Array.isArray(c.ujianIds) ? c.ujianIds.map(String) : def.ujianIds,
    ujianNilai: c.ujianNilai==='akhir' ? 'akhir' : 'katrol',
    tpHarian: {tampil: !!h.tampil, jumlah: nj(h.jumlah)},
    tpOto: {tampil: !!o.tampil, jumlah: nj(o.jumlah)},
    akhirTP: akhirTP==='otomatis' ? 'otomatis' : 'harian',
    akhir: a
  };
}
function normalisasiRaporKonfig_(c){
  const def = raporKonfigDefault_();
  if(!c || typeof c!=='object' || Array.isArray(c.kolom)) return def;
  const t = Object.assign({}, def.tampil, c.tampil||{});
  const hasil = Object.assign(normInti_(c, def), {tampil: {ujian: t.ujian!==false}, perMapel: {}});
  if(c.perMapel && typeof c.perMapel==='object' && !Array.isArray(c.perMapel)){
    Object.keys(c.perMapel).forEach(m=>{
      if(c.perMapel[m] && typeof c.perMapel[m]==='object') hasil.perMapel[m] = normInti_(c.perMapel[m], def);
    });
  }
  return hasil;
}
// Pengaturan yang berlaku untuk satu mapel: milik mapel itu kalau ada, kalau tidak, pengaturan bawaan.
function cfgMapel_(cfg, mapel){
  const k = cfg.perMapel && cfg.perMapel[mapel];
  return k ? Object.assign({}, cfg, k) : cfg;
}
function raporKonfig_(){
  let c = null;
  try{ c = DB.raporKonfigJson ? JSON.parse(DB.raporKonfigJson) : null; }catch(e){ c = null; }
  return normalisasiRaporKonfig_(c);
}
function simpanRaporKonfig_(cfg){
  DB.raporKonfigJson = JSON.stringify(normalisasiRaporKonfig_(cfg));
  saveDB();
}

/* ---------- Perhitungan nilai rapor ---------- */
function bulat2_(x){ return Math.round(x*100)/100; }
function rataArr_(arr){
  const v = arr.filter(x=> x!==null && x!==undefined && isFinite(x));
  return v.length ? bulat2_(v.reduce((a,b)=>a+b,0)/v.length) : null;
}
let _raporTPDibuat_ = false;
function ujianValidIds_(cfg){
  const ada = daftarUjian_().map(u=>u.id);
  return cfg.ujianIds.filter(id=> ada.includes(id));
}
// Nilai ujian (katrol/akhir), dirata-ratakan dari ujian yang dipilih.
function nilaiUjianRapor_(cfg, mapel, kelasId, nama){
  const vals = ujianValidIds_(cfg).map(id=> denganUjian_(id, ()=>{
    const d = peekUtsData(mapel, kelasId);
    if(!d) return null;
    const r = hitungNilaiStsSiswa(d, nama, mapel, kelasId);
    return cfg.ujianNilai==='akhir' ? r.akhir : r.katrol;
  }));
  return rataArr_(vals);
}
// Larik TP otomatis seorang siswa pada satu ujian. Kalau belum pernah dibuat (atau
// sudah tidak cocok dengan katrol), dibuat sekarang persis seperti di halaman UTS/STS.
function tpOtomatisSiswa_(ujianId, mapel, kelasId, nama){
  return denganUjian_(ujianId, ()=>{
    const d = peekUtsData(mapel, kelasId);
    if(!d) return null;
    const {katrol} = hitungNilaiStsSiswa(d, nama, mapel, kelasId);
    if(katrol===null || katrol===undefined) return null;
    const s = (d.siswa||[]).find(x=> x.nama===nama);
    if(!s) return null;
    const n = d.jumlahTP || 5;
    if(!tpSahDenganKatrol_(s.tp, n, katrol)){
      s.tp = acakTPuntukSiswa(katrol, n);
      _raporTPDibuat_ = true;
    }
    return s.tp;
  });
}
// Judul kolom TP untuk satu mapel. TP nilai harian dan TP otomatis dipisah (tidak digabung).
function judulTPHarian_(c, mapel, kelasObj){
  let labels = [...new Set(DB.tugas.filter(t=> t.mapel===mapel && kelasObj && t.kelompok===kelasObj.kelompok)
    .map(t=> String(t.tp===undefined||t.tp===null ? '' : t.tp)).filter(x=> x.trim()!==''))];
  labels.sort((a,b)=> a.localeCompare(b, undefined, {numeric:true}));
  return c.tpHarian.jumlah>0 ? labels.slice(0, c.tpHarian.jumlah) : labels;
}
function judulTPOto_(c, mapel, kelasObj){
  let n = c.tpOto.jumlah;
  if(!n){
    ujianValidIds_(c).forEach(id=>{
      const d = denganUjian_(id, ()=> peekUtsData(mapel, kelasObj ? kelasObj.id : ''));
      if(d && d.jumlahTP) n = Math.max(n, d.jumlahTP);
    });
  }
  return Array.from({length:n}, (_,i)=> 'TP ' + (i+1));
}
function infoTPMapel_(c, mapel, kelasObj){
  return {hH: judulTPHarian_(c, mapel, kelasObj), hO: judulTPOto_(c, mapel, kelasObj)};
}
function nilaiTPHarianSiswa_(mapel, kelasObj, nama, headers){
  if(!kelasObj) return headers.map(()=>null);
  return headers.map(label=>{
    const tugas = DB.tugas.filter(t=> t.mapel===mapel && t.kelompok===kelasObj.kelompok && String(t.tp)===label);
    return rataArr_(tugas.map(t=> nilaiAkhir_(t, nama)).filter(x=> x!==null));
  });
}
function nilaiTPOtoSiswa_(c, mapel, kelasObj, nama, headers){
  if(!kelasObj) return headers.map(()=>null);
  const larik = ujianValidIds_(c).map(id=> tpOtomatisSiswa_(id, mapel, kelasObj.id, nama)).filter(Boolean);
  // TP otomatis selalu bilangan bulat (tanpa koma), juga setelah dirata-ratakan antar ujian.
  return headers.map((_,i)=>{ const v = rataArr_(larik.map(tp=> tp[i])); return v===null ? null : Math.round(v); });
}
// Semua nilai satu siswa pada satu mapel: TP harian per nomor, TP otomatis per nomor, nilai ujian, nilai akhir.
// Nilai akhir memakai rata-rata TP dari SATU sumber saja (harian ATAU otomatis, sesuai pengaturan).
function hitungRaporSiswaMapel_(c, mapel, kelasObj, nama, info){
  const perluH = c.tpHarian.tampil || c.akhirTP==='harian';
  const perluO = c.tpOto.tampil || c.akhirTP==='otomatis';
  const vH = perluH ? nilaiTPHarianSiswa_(mapel, kelasObj, nama, info.hH) : [];
  const vO = perluO ? nilaiTPOtoSiswa_(c, mapel, kelasObj, nama, info.hO) : [];
  const ujian = kelasObj ? nilaiUjianRapor_(c, mapel, kelasObj.id, nama) : null;
  const rataTP = rataArr_(c.akhirTP==='otomatis' ? vO : vH);
  let akhir = null;
  const a = c.akhir, bobot = a.bobotTP + a.bobotUjian;
  if(a.aktif && rataTP!==null && ujian!==null && bobot>0){
    const v = (a.bobotTP*rataTP + a.bobotUjian*ujian)/bobot;
    akhir = a.bulat ? Math.round(v) : bulat2_(v);
  }
  return {vH, vO, ujian, akhir};
}

/* ---------- Tampilan Rapor ---------- */
function renderRapor(){
  fillKelasSelect(document.getElementById('raporKelas'));
  renderMateriTP_();
  renderRaporAtur_();
  drawRapor();
}
function currentRaporSel(){ return {kelas: document.getElementById('raporKelas').value}; }
function rataMapelUntukSiswa(mapel, kelasObj, nama){
  const tugasRelevan = DB.tugas.filter(t=>t.mapel===mapel && kelasObj && t.kelompok===kelasObj.kelompok);
  const tpSet = [...new Set(tugasRelevan.map(t=>t.tp))];
  if(tpSet.length===0) return null;
  const tpAverages = [];
  tpSet.forEach(tp=>{
    const nilaiList = tugasRelevan.filter(t=>t.tp===tp).map(t=> nilaiAkhir_(t, nama)).filter(v=>v!==null);
    if(nilaiList.length>0) tpAverages.push(nilaiList.reduce((a,b)=>a+b,0)/nilaiList.length);
  });
  if(tpAverages.length===0) return null;
  return Math.round((tpAverages.reduce((a,b)=>a+b,0)/tpAverages.length)*100)/100;
}
function isiPilihanRapor_(mapelRelevan, cfg, kelasObj){
  const selNilai = document.getElementById('raporNilai');
  const selMapel = document.getElementById('raporMapel');
  const nilaiLama = selNilai.value, mapelLama = selMapel.value;
  const opsi = [];
  if(mapelRelevan.some(m=> cfgMapel_(cfg,m).akhir.aktif)) opsi.push({v:'__akhir', t:'Nilai Akhir Rapor'});
  if(cfg.tampil.ujian) opsi.push({v:'__ujian', t:'Nilai ' + cfg.ujianNama});
  let maxH = 0, maxO = 0, adaH = false, adaO = false;
  mapelRelevan.forEach(m=>{
    const c = cfgMapel_(cfg, m);
    if(c.tpHarian.tampil){ adaH = true; maxH = Math.max(maxH, judulTPHarian_(c, m, kelasObj).length); }
    if(c.tpOto.tampil){ adaO = true; maxO = Math.max(maxO, judulTPOto_(c, m, kelasObj).length); }
  });
  for(let i=1;i<=maxH;i++) opsi.push({v:'h:'+i, t:`TP ke-${i} (nilai harian)`});
  for(let i=1;i<=maxO;i++) opsi.push({v:'o:'+i, t:`TP ke-${i} (otomatis)`});
  if(!opsi.length) opsi.push({v:'__ujian', t:'Nilai ' + cfg.ujianNama});
  selNilai.innerHTML = opsi.map(o=>`<option value="${o.v}">${escapeHtml(o.t)}</option>`).join('');
  if(opsi.some(o=>o.v===nilaiLama)) selNilai.value = nilaiLama;
  selMapel.innerHTML = mapelRelevan.map(m=>`<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
  if(mapelRelevan.includes(mapelLama)) selMapel.value = mapelLama;
}
function drawRapor(){
  const {kelas} = currentRaporSel();
  const wrap = document.querySelector('#page-rapor .table-wrap');
  if(!kelas){ wrap.innerHTML = '<div class="empty-note">Pilih kelas terlebih dahulu.</div>'; return; }
  const kelasObj = getKelasObj(kelas);
  const siswaAll = getSiswaList(kelas).map(s=>s.nama);
  const cari = (document.getElementById('raporCariSiswa').value||'').trim().toLowerCase();
  const siswa = cari ? siswaAll.filter(n=> n.toLowerCase().includes(cari)) : siswaAll;
  const mapelRelevan = DB.mapelList.filter(m => DB.tugas.some(t=> t.mapel===m && kelasObj && t.kelompok===kelasObj.kelompok));
  const cfg = raporKonfig_();
  isiPilihanRapor_(mapelRelevan, cfg, kelasObj);
  const mode = document.getElementById('raporMode').value;
  document.getElementById('raporFNilai').style.display = mode==='ringkas' ? '' : 'none';
  document.getElementById('raporFMapel').style.display = mode==='detail' ? '' : 'none';

  if(mapelRelevan.length===0){
    wrap.innerHTML = '<div class="empty-note">Belum ada tugas untuk kelas ini di mapel manapun.</div>';
    return;
  }
  if(!document.getElementById('raporTable')){
    wrap.innerHTML = '<table id="raporTable"><thead></thead><tbody></tbody></table>';
  }
  const kkm = (DB.remedialKKM===undefined || DB.remedialKKM===null) ? 70 : DB.remedialKKM;
  const sel = (v)=> (v===null || v===undefined) ? '<td>-</td>' : `<td class="${v>=kkm?'ok':'bad'}">${v}</td>`;
  const selTebal = (v)=> (v===null || v===undefined) ? '<td>-</td>' : `<td class="${v>=kkm?'ok':'bad'}"><strong>${v}</strong></td>`;
  let thead = '', tbody = '';
  _raporTPDibuat_ = false;

  if(mode==='detail'){
    const mapel = document.getElementById('raporMapel').value || mapelRelevan[0];
    const cm = cfgMapel_(cfg, mapel);
    const info = infoTPMapel_(cm, mapel, kelasObj);
    const dua = cm.tpHarian.tampil && cm.tpOto.tampil;
    const kolH = cm.tpHarian.tampil ? info.hH.map(l=> dua ? l+' (Harian)' : l) : [];
    const kolO = cm.tpOto.tampil ? info.hO.map(l=> dua ? l+' (Otomatis)' : l) : [];
    thead = '<tr><th>No</th><th>Nama Siswa</th>'
      + kolH.concat(kolO).map(h=>`<th>${escapeHtml(h)}</th>`).join('')
      + (cfg.tampil.ujian ? `<th>${escapeHtml(cm.ujianNama)}</th>` : '')
      + (cm.akhir.aktif ? '<th>Nilai Akhir</th>' : '') + '</tr>';
    const span = 2 + kolH.length + kolO.length + (cfg.tampil.ujian?1:0) + (cm.akhir.aktif?1:0);
    if(siswa.length===0) tbody = `<tr><td colspan="${span}" class="empty-note">Tidak ada siswa yang cocok dengan pencarian "${escapeHtml(cari)}".</td></tr>`;
    siswa.forEach((nama, idx)=>{
      const h = hitungRaporSiswaMapel_(cm, mapel, kelasObj, nama, info);
      tbody += `<tr><td>${idx+1}</td><td class="nama">${escapeHtml(nama)}</td>`
        + (cm.tpHarian.tampil ? h.vH.map(sel).join('') : '')
        + (cm.tpOto.tampil ? h.vO.map(sel).join('') : '')
        + (cfg.tampil.ujian ? sel(h.ujian) : '')
        + (cm.akhir.aktif ? selTebal(h.akhir) : '') + '</tr>';
    });
  } else {
    const pilih = document.getElementById('raporNilai').value || '__ujian';
    thead = '<tr><th>No</th><th>Nama Siswa</th>' + mapelRelevan.map(m=>`<th>${escapeHtml(m)}</th>`).join('') + '<th>Rata-rata Umum</th></tr>';
    if(siswa.length===0) tbody = `<tr><td colspan="${mapelRelevan.length+3}" class="empty-note">Tidak ada siswa yang cocok dengan pencarian "${escapeHtml(cari)}".</td></tr>`;
    const infoMapel = {};
    mapelRelevan.forEach(m=>{ infoMapel[m] = infoTPMapel_(cfgMapel_(cfg, m), m, kelasObj); });
    siswa.forEach((nama, idx)=>{
      const nilaiMapel = [];
      const cells = mapelRelevan.map(m=>{
        const c0 = cfgMapel_(cfg, m);
        // paksa sumber TP yang dipilih ikut dihitung walau kolomnya disembunyikan
        const c = pilih[0]==='h' && pilih[1]===':' ? Object.assign({}, c0, {tpHarian: Object.assign({}, c0.tpHarian, {tampil:true})})
                : pilih[0]==='o' && pilih[1]===':' ? Object.assign({}, c0, {tpOto: Object.assign({}, c0.tpOto, {tampil:true})}) : c0;
        const h = hitungRaporSiswaMapel_(c, m, kelasObj, nama, infoMapel[m]);
        let v;
        if(pilih==='__akhir') v = h.akhir;
        else if(pilih==='__ujian') v = h.ujian;
        else if(pilih[0]==='h') v = h.vH[parseInt(pilih.slice(2),10)-1];
        else v = h.vO[parseInt(pilih.slice(2),10)-1];
        if(v!==null && v!==undefined) nilaiMapel.push(v);
        return sel(v);
      }).join('');
      tbody += `<tr><td>${idx+1}</td><td class="nama">${escapeHtml(nama)}</td>${cells}${selTebal(rataArr_(nilaiMapel))}</tr>`;
    });
  }
  document.getElementById('raporTable').innerHTML = `<thead>${thead}</thead><tbody>${tbody}</tbody>`;
  if(_raporTPDibuat_){ _raporTPDibuat_ = false; saveDB(); }
}

/* ---------- Editor "Atur Penilaian Rapor" ---------- */
let _raporAturTarget_ = ''; // '' = pengaturan bawaan (semua mapel), selain itu nama mapel
function teksRumusRapor_(a){
  const total = a.bobotTP + a.bobotUjian;
  return `Nilai Akhir = (${a.bobotTP} × rata-rata semua TP + ${a.bobotUjian} × nilai ujian) ÷ ${total}`;
}
function renderRaporAtur_(){
  const body = document.getElementById('raporAturBody');
  if(!body) return;
  const cfg = raporKonfig_();
  if(_raporAturTarget_ && !DB.mapelList.includes(_raporAturTarget_)) _raporAturTarget_ = '';
  const target = _raporAturTarget_;
  const khusus = !!(target && cfg.perMapel[target]);
  const c = target ? cfgMapel_(cfg, target) : cfg;   // nilai yang ditampilkan di formulir
  const a = c.akhir;
  const pilihTarget = `<option value=""${target===''?' selected':''}>Semua mapel (pengaturan bawaan)</option>` +
    DB.mapelList.map(m=>`<option value="${escapeHtml(m)}"${m===target?' selected':''}>${escapeHtml(m)}${cfg.perMapel[m]?' ★':''}</option>`).join('');
  const cekUjian = daftarUjian_().map(u=>`<label><input type="checkbox" class="rc-uj" value="${escapeHtml(u.id)}"${c.ujianIds.includes(u.id)?' checked':''}> ${escapeHtml(u.nama)}</label>`).join('');
  const bagianInti = `
    <div class="settings-block" style="margin-bottom:8px;">
      <div style="font-weight:800;margin-bottom:6px;">1. Nilai Ujian (UTS/UAS)</div>
      <small class="hint">Centang ujian yang dipakai. Kalau lebih dari satu, nilainya dirata-ratakan jadi satu kolom.</small>
      <div class="rk-cek">${cekUjian}</div>
      <div class="row">
        <div class="field"><label>Nama kolom</label><input type="text" class="rc-unama" maxlength="30" value="${escapeHtml(c.ujianNama)}"></div>
        <div class="field"><label>Nilai yang diambil</label><select class="rc-unilai"><option value="katrol"${c.ujianNilai==='katrol'?' selected':''}>Nilai Katrol</option><option value="akhir"${c.ujianNilai==='akhir'?' selected':''}>Nilai Akhir (sebelum katrol)</option></select></div>
      </div>
    </div>
    <div class="settings-block" style="margin-bottom:8px;">
      <div style="font-weight:800;margin-bottom:6px;">2. Nilai TP (ditampilkan satu per satu: TP 1, TP 2, ...)</div>
      <small class="hint">TP nilai harian dan TP otomatis dipisah, tidak digabung. Keduanya bisa ditampilkan bersamaan.</small>
      <label style="display:block;margin-top:6px;font-weight:700;"><input type="checkbox" class="rc-h-tampil"${c.tpHarian.tampil?' checked':''}> Tampilkan TP dari nilai harian</label>
      <div class="row"><div class="field"><label>Tampilkan sampai TP ke-</label><input type="number" class="rc-h-jumlah" min="0" max="30" step="1" value="${c.tpHarian.jumlah||''}" placeholder="kosong = semua TP yang ada"></div></div>
      <label style="display:block;margin-top:6px;font-weight:700;"><input type="checkbox" class="rc-o-tampil"${c.tpOto.tampil?' checked':''}> Tampilkan TP otomatis (dari katrol ujian yang dicentang)</label>
      <div class="row"><div class="field"><label>Tampilkan sampai TP ke-</label><input type="number" class="rc-o-jumlah" min="0" max="30" step="1" value="${c.tpOto.jumlah||''}" placeholder="kosong = ikut jumlah TP di halaman UTS/STS"></div></div>
      <small class="hint">TP otomatis diambil dari halaman Nilai UTS/STS (kalau belum ada, dibuat otomatis). Jika lebih dari satu ujian dicentang, TP ke-1, ke-2, dst dirata-ratakan antar ujian lalu dibulatkan.</small>
    </div>
    <div class="settings-block" style="margin-bottom:8px;">
      <label style="font-weight:800;"><input type="checkbox" class="rc-aktif"${a.aktif?' checked':''}> 3. Aktifkan Nilai Akhir Rapor</label>
      <div class="rc-akhir" style="${a.aktif?'':'display:none;'}margin-top:8px;">
        <div class="row">
          <div class="field"><label>TP yang dipakai untuk nilai akhir</label><select class="rc-akhirtp"><option value="harian"${c.akhirTP==='harian'?' selected':''}>Semua TP dari nilai harian</option><option value="otomatis"${c.akhirTP==='otomatis'?' selected':''}>Semua TP otomatis</option></select></div>
        </div>
        <div class="row">
          <div class="field"><label>Bobot nilai TP (nilai harian)</label><input type="number" class="rc-bt" min="0" step="0.5" value="${a.bobotTP}"></div>
          <div class="field"><label>Bobot nilai ujian</label><input type="number" class="rc-bu" min="0" step="0.5" value="${a.bobotUjian}"></div>
        </div>
        <label><input type="checkbox" class="rc-bulat"${a.bulat?' checked':''}> Bulatkan nilai akhir menjadi bilangan bulat</label>
        <small class="hint rc-rumus" style="display:block;margin-top:4px;">${escapeHtml(teksRumusRapor_(a))}. TP yang dihitung hanya sampai TP ke-berapa yang Anda tentukan di atas. Nilai akhir hanya muncul jika nilai TP dan nilai ujian siswa itu sama-sama sudah ada.</small>
      </div>
    </div>`;
  const bagianTampil = `
    <div class="settings-block" style="margin-bottom:0;">
      <div style="font-weight:800;margin-bottom:6px;">4. Kolom lain (berlaku untuk semua mapel)</div>
      <div class="rk-cek">
        <label><input type="checkbox" class="rc-t-ujian"${cfg.tampil.ujian?' checked':''}> Tampilkan kolom nilai ujian</label>
      </div>
    </div>`;
  body.innerHTML = `
    <div class="row">
      <div class="field"><label>Pengaturan untuk</label><select class="rc-target">${pilihTarget}</select></div>
    </div>
    ${target ? `<label style="display:block;margin-bottom:8px;font-weight:700;"><input type="checkbox" class="rc-khusus"${khusus?' checked':''}> Atur khusus mapel ${escapeHtml(target)} (kalau tidak dicentang, mengikuti pengaturan bawaan)</label>` : '<small class="hint" style="display:block;margin-bottom:8px;">Ini pengaturan bawaan untuk semua mapel. Mapel bertanda ★ punya pengaturan sendiri. Pilih satu mapel di atas untuk membuatnya berbeda.</small>'}
    ${(!target || khusus) ? bagianInti : ''}
    ${!target ? bagianTampil : ''}`;
}
function bacaKonfigRaporDariDOM_(){
  const b = document.getElementById('raporAturBody');
  const q = s=> b.querySelector(s);
  const lama = raporKonfig_();
  const target = _raporAturTarget_;
  const inti = ()=> ({
    ujianNama: q('.rc-unama').value.trim() || 'UTS/UAS',
    ujianIds: [...b.querySelectorAll('.rc-uj:checked')].map(x=>x.value),
    ujianNilai: q('.rc-unilai').value,
    tpHarian: {tampil: q('.rc-h-tampil').checked, jumlah: q('.rc-h-jumlah').value},
    tpOto: {tampil: q('.rc-o-tampil').checked, jumlah: q('.rc-o-jumlah').value},
    akhirTP: q('.rc-akhirtp').value,
    akhir: {aktif: q('.rc-aktif').checked, bobotTP: q('.rc-bt').value, bobotUjian: q('.rc-bu').value, bulat: q('.rc-bulat').checked}
  });
  if(!target){
    if(!q('.rc-unama')) return lama;
    return normalisasiRaporKonfig_(Object.assign({}, lama, inti(), {
      tampil: {ujian: q('.rc-t-ujian').checked}
    }));
  }
  const baru = JSON.parse(JSON.stringify(lama));
  const cek = q('.rc-khusus');
  if(cek && cek.checked){
    // pertama kali dicentang: mulai dari pengaturan bawaan; sesudahnya baca formulir
    baru.perMapel[target] = q('.rc-unama') ? inti() : normInti_(lama, lama);
  } else {
    delete baru.perMapel[target];
  }
  return normalisasiRaporKonfig_(baru);
}
(function(){
  const body = document.getElementById('raporAturBody');
  const simpanTunda = debounce_(()=>{ simpanRaporKonfig_(bacaKonfigRaporDariDOM_()); drawRapor(); }, 500);
  body.addEventListener('input', (e)=>{
    if(e.target.matches('.rc-unama, .rc-h-jumlah, .rc-o-jumlah, .rc-bt, .rc-bu')){
      const rm = body.querySelector('.rc-rumus');
      if(rm && e.target.matches('.rc-bt, .rc-bu')){
        const bt = Math.max(0, Number(body.querySelector('.rc-bt').value)||0), bu = Math.max(0, Number(body.querySelector('.rc-bu').value)||0);
        rm.textContent = teksRumusRapor_({bobotTP: bt, bobotUjian: bu}) + '. Nilai akhir hanya muncul jika rata-rata TP dan nilai ujian siswa itu sama-sama sudah ada.';
      }
      simpanTunda();
    }
  });
  body.addEventListener('change', (e)=>{
    const t = e.target;
    if(t.matches('.rc-target')){ _raporAturTarget_ = t.value; renderRaporAtur_(); return; }
    if(!t.matches('input, select')) return;
    simpanRaporKonfig_(bacaKonfigRaporDariDOM_());
    if(t.matches('.rc-aktif, .rc-khusus')) renderRaporAtur_();
    drawRapor();
  });
  ['raporMode','raporNilai','raporMapel'].forEach(id=> document.getElementById(id).addEventListener('change', drawRapor));
})();

document.getElementById('raporKelas').addEventListener('change', drawRapor);
document.getElementById('raporCariSiswa').addEventListener('input', debounce_(drawRapor, CARI_DEBOUNCE_MS));
document.getElementById('btnRaporExportExcel').addEventListener('click', ()=> exportTableToExcel('raporTable', 'Rapor_Ringkas'));
document.getElementById('btnRaporExportPDF').addEventListener('click', ()=>{
  const {kelas} = currentRaporSel();
  exportTableToPDF('raporTable', 'Rapor_Ringkas', `Rapor Ringkas Semua Mapel - Kelas ${kelas||''}`);
});

