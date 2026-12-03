/* =========================================================================
   NILAI UTS / STS
   ========================================================================= */
// ---- Banyak ujian ----
function pastikanUjian_(db){
  if(!Array.isArray(db.ujianList)) db.ujianList = [];
  if(!db.ujianList.some(u=> u && u.id===UJIAN_DEFAULT_ID)) db.ujianList.unshift({id: UJIAN_DEFAULT_ID, nama: UJIAN_DEFAULT_NAMA});
  if(!db.utsLain || typeof db.utsLain !== 'object' || Array.isArray(db.utsLain)) db.utsLain = {};
  if(!db.uts || typeof db.uts !== 'object') db.uts = {};
}
function daftarUjian_(){ pastikanUjian_(DB); return DB.ujianList; }
function denganUjian_(id, fn){
  const prev = _ujianOverride_;
  _ujianOverride_ = id;
  try{ return fn(); } finally { _ujianOverride_ = prev; }
}
function ujianAktifId_(){
  if(_ujianOverride_) return _ujianOverride_;
  const id = lsGet_(UJIAN_AKTIF_KEY);
  return daftarUjian_().some(u=> u.id===id) ? id : UJIAN_DEFAULT_ID;
}
function namaUjianAktif_(){
  const id = ujianAktifId_();
  const u = daftarUjian_().find(x=> x.id===id);
  return u ? u.nama : UJIAN_DEFAULT_NAMA;
}
// Penyimpanan data UTS milik ujian yang sedang dipilih ("mapel||kelas" -> data).
function utsStore_(){
  pastikanUjian_(DB);
  const id = ujianAktifId_();
  if(id===UJIAN_DEFAULT_ID) return DB.uts;
  if(!DB.utsLain[id]) DB.utsLain[id] = {};
  return DB.utsLain[id];
}
// Semua entri UTS dari SEMUA ujian (dipakai perawatan data: ganti nama mapel, duplikat siswa, dst).
function semuaEntriUts_(db){
  const out = [];
  const ambil = (store, ujianId)=>{
    Object.keys(store||{}).forEach(key=>{ if(store[key]) out.push({key, entri: store[key], store, ujianId}); });
  };
  ambil(db.uts, UJIAN_DEFAULT_ID);
  Object.keys(db.utsLain||{}).forEach(id=> ambil(db.utsLain[id], id));
  return out;
}
function isiSelectUjian_(){
  const list = daftarUjian_(), aktif = ujianAktifId_();
  document.querySelectorAll('.sel-ujian').forEach(sel=>{
    sel.innerHTML = list.map(u=>`<option value="${escapeHtml(u.id)}"${u.id===aktif?' selected':''}>${escapeHtml(u.nama)}</option>`).join('');
  });
}
document.addEventListener('change', (e)=>{
  const t = e.target;
  if(t && t.classList && t.classList.contains('sel-ujian')){
    lsSet_(UJIAN_AKTIF_KEY, t.value);
    const pg = document.querySelector('.page.active');
    gotoPage(pg ? pg.id.replace(/^page-/, '') : 'uts');
  }
});
function getUtsData(mapel, kelas){
  const key = keyOf(mapel, kelas);
  const store = utsStore_();
  if(!store[key]){
    store[key] = {
      batasBawah: 70, batasAtas: 95, jumlahTP: 5, maksBagian: 20,
      siswa: getSiswaList(kelas).map(s=>({id:s.id, nama:s.nama, a:null, b:null, c:null, tp:[]}))
    };
  } else {
    // Sinkronkan daftar siswa terbaru (tambah siswa baru, tanpa menghapus
    // data lama walau siswa dihapus dari kelas). Dicocokkan lewat ID dulu
    // (identitas stabil) — nama dipakai sebagai fallback untuk entri lama
    // yang belum sempat kebagian id lewat migrasiSiswaKeId_.
    const existingIds = new Set(store[key].siswa.map(s=>s.id).filter(Boolean));
    const existingNames = new Set(store[key].siswa.map(s=>s.nama));
    getSiswaList(kelas).forEach(s=>{
      const sudahAda = (s.id && existingIds.has(s.id)) || existingNames.has(s.nama);
      if(!sudahAda) store[key].siswa.push({id:s.id, nama:s.nama, a:null, b:null, c:null, tp:[]});
    });
  }
  return store[key];
}
// Katrol memetakan Nilai Akhir siswa secara LINEAR dari rentang nilai akhir
// GABUNGAN kelas paralel [minGab, maxGab] ke rentang [bawah, atas] yang
// di-custom guru — BUKAN dari asumsi tetap skala 0-100. Jadi siswa dengan
// nilai akhir TERENDAH gabungan akan persis jadi `bawah`, siswa dengan
// nilai akhir TERTINGGI gabungan jadi `atas`, dan siswa lain menyesuaikan
// proporsional di antaranya. Kalau minGab/maxGab tidak diberikan (atau
// semua nilai gabungan sama, maxGab<=minGab), jatuh ke rumus lama (asumsi
// skala 0-100) supaya tidak error/NaN.
function hitungKatrol(nilaiAkhir, bawah, atas, minGab, maxGab){
  if(minGab===undefined || minGab===null || maxGab===undefined || maxGab===null || !(maxGab>minGab)){
    return Math.round((bawah + (nilaiAkhir/100)*(atas-bawah)) * 100)/100;
  }
  const posisi = Math.max(0, Math.min(1, (nilaiAkhir-minGab)/(maxGab-minGab)));
  return Math.round((bawah + posisi*(atas-bawah)) * 100)/100;
}
// Ambil Nilai Akhir (sebelum katrol) TERENDAH & TERTINGGI di antara SEMUA
// siswa pada kelas-kelas PARALEL (satu "kelompok", mis. kelas A & B pada
// tingkat yang sama) untuk mapel yang sama — supaya kedua kelas memakai
// SATU acuan skala katrol yang identik (bukan dihitung sendiri-sendiri per
// kelas). Batas bawah/atas tetap murni sesuai input guru; yang digabung di
// sini hanyalah acuan nilai terendah & tertinggi. Mengembalikan
// {min:null, max:null} kalau belum ada satupun siswa (di kelas manapun
// dalam kelompok itu) yang nilai A/B/C-nya sudah lengkap.
function hitungRentangGabungan(mapel, kelasId){
  const kelasObj = getKelasObj(kelasId);
  if(!kelasObj) return {min:null, max:null};
  const kelompok = kelasObj.kelompok || kelasObj.nama;
  const kelasParalel = DB.kelasList.filter(k => (k.kelompok||k.nama) === kelompok);
  let min = null, max = null;
  kelasParalel.forEach(k=>{
    const d = peekUtsData(mapel, k.id);
    if(!d) return;
    const totalMaks = (d.maksBagian||20)*3;
    (d.siswa||[]).forEach(s=>{
      if(s.a!=null && s.b!=null && s.c!=null){
        const akhir = Math.round(((s.a+s.b+s.c)/totalMaks)*100);
        if(min===null || akhir<min) min = akhir;
        if(max===null || akhir>max) max = akhir;
      }
    });
  });
  return {min, max};
}
// Ambil data UTS/STS yang SUDAH ADA saja, tanpa membuat entri baru (dipakai
// oleh Rekap per Mapel yang sifatnya cuma menampilkan, bukan mengedit) —
// beda dari getUtsData() yang otomatis membuat data kosong kalau belum ada.
function peekUtsData(mapel, kelas){
  const key = keyOf(mapel, kelas);
  pastikanUjian_(DB);
  const id = ujianAktifId_();
  const store = id===UJIAN_DEFAULT_ID ? DB.uts : DB.utsLain[id];
  return (store && store[key]) ? store[key] : null;
}
// Hitung nilai akhir & nilai katrol UTS/STS seorang siswa dari bagian A/B/C
// saja (SENGAJA TIDAK memakai s.tp — larik nilai per-TP itu hasil pengacakan
// otomatis di halaman UTS/STS, bukan nilai sungguhan, jadi tidak boleh ikut
// dipakai di rekap manapun).
// mapel & kelas bersifat OPSIONAL (untuk kompatibilitas pemanggil lama yang
// cuma butuh "akhir"), tapi WAJIB diisi kalau pemanggil butuh "katrol" yang
// akurat — tanpanya, katrol jatuh ke rumus lama (asumsi skala 0-100, tidak
// digabung dengan kelas paralel).
function hitungNilaiStsSiswa(utsData, nama, mapel, kelas){
  if(!utsData) return {akhir:null, katrol:null};
  const s = (utsData.siswa||[]).find(x=>x.nama===nama);
  const lengkap = s && s.a!==null && s.a!==undefined && s.b!==null && s.b!==undefined && s.c!==null && s.c!==undefined;
  if(!lengkap) return {akhir:null, katrol:null};
  const totalMaks = (utsData.maksBagian||20)*3;
  const total = s.a+s.b+s.c;
  const akhir = Math.round((total/totalMaks)*100);
  let katrol;
  if(mapel && kelas){
    const {min, max} = hitungRentangGabungan(mapel, kelas);
    katrol = hitungKatrol(akhir, utsData.batasBawah, utsData.batasAtas, min, max);
  } else {
    katrol = hitungKatrol(akhir, utsData.batasBawah, utsData.batasAtas);
  }
  return {akhir, katrol};
}
// Nilai TP acak: BILANGAN BULAT (tanpa koma), maksimal 99 (tidak pernah 100).
// Karena TP bulat, rata-rata TP tidak bisa persis sama dengan katrol yang
// berdesimal; jumlah TP dipilih sedekat mungkin dengan katrol x n, dengan
// syarat rata-rata TP DIBULATKAN selalu sama dengan katrol DIBULATKAN.
const TP_MAKS_ = 99;
function jumlahTargetTP_(katrol, n){
  const k = Math.max(0, Math.min(TP_MAKS_, katrol));
  const R = Math.round(k);
  let S = Math.round(k*n);
  const lo = Math.ceil((R-0.5)*n), hi = Math.ceil((R+0.5)*n)-1;
  S = Math.max(lo, Math.min(hi, S));
  return Math.max(0, Math.min(TP_MAKS_*n, S));
}
function acakTPuntukSiswa(katrol, jumlahTP){
  const n = Math.max(1, jumlahTP|0);
  const S = jumlahTargetTP_(katrol, n);
  if(n===1) return [S];
  const base = S/n;
  let off = [];
  for(let i=0;i<n;i++) off.push(Math.random()*10 - 5);
  const rata = off.reduce((x,y)=>x+y,0)/n;
  let vals = off.map(o=> Math.max(0, Math.min(TP_MAKS_, Math.round(base + o - rata))));
  let diff = S - vals.reduce((x,y)=>x+y,0);
  let guard = 0;
  while(diff!==0 && guard++ < 10000){
    const arah = diff>0 ? 1 : -1;
    let bergerak = false;
    const urut = vals.map((_,i)=>i).sort(()=>Math.random()-0.5);
    for(const i of urut){
      if(diff===0) break;
      const nv = vals[i] + arah;
      if(nv>=0 && nv<=TP_MAKS_){ vals[i] = nv; diff -= arah; bergerak = true; }
    }
    if(!bergerak) break;
  }
  return vals;
}
// TP tersimpan dianggap sah hanya kalau jumlahnya pas, semua bilangan bulat
// 0..99, dan jumlahnya sesuai katrol saat ini (katrol bisa bergeser kalau
// nilai siswa lain di kelas paralel berubah).
function tpSahDenganKatrol_(tp, jumlahTP, katrol){
  if(!Array.isArray(tp) || tp.length!==jumlahTP) return false;
  if(tp.some(v=> !Number.isInteger(v) || v>TP_MAKS_ || v<0)) return false;
  return tp.reduce((x,y)=>x+y,0) === jumlahTargetTP_(katrol, jumlahTP);
}

function renderUts(){
  isiSelectUjian_();
  fillMapelSelect(document.getElementById('utsMapel'));
  fillKelasSelect(document.getElementById('utsKelas'));
  drawUtsTable();
  renderKunciJawaban();
}
function currentUtsSel(){
  return {mapel: document.getElementById('utsMapel').value, kelas: document.getElementById('utsKelas').value};
}
function drawUtsTable(){
  const {mapel, kelas} = currentUtsSel();
  if(!mapel || !kelas){
    document.getElementById('utsTable').innerHTML='';
    const info = document.getElementById('utsFilterInfo');
    if(info) info.textContent = '';
    return;
  }
  const d = getUtsData(mapel, kelas);
  document.getElementById('utsMaksBagian').value = d.maksBagian;
  document.getElementById('utsBatasBawah').value = d.batasBawah;
  document.getElementById('utsBatasAtas').value = d.batasAtas;
  document.getElementById('utsJumlahTP').value = d.jumlahTP;
  // Acuan nilai TERENDAH & TERTINGGI untuk skala katrol, digabung dari
  // seluruh kelas paralel (mis. A & B) — batas bawah/atas sendiri (d.batasBawah/
  // d.batasAtas) tetap murni custom sesuai input guru, tidak diubah di sini.
  const {min: minGab, max: maxGab} = hitungRentangGabungan(mapel, kelas);

  const totalMaks = d.maksBagian*3;
  let thead = `<tr><th>No</th><th>Nama Siswa</th><th>A</th><th>B</th><th>C</th><th>Total<br>(${totalMaks})</th><th>Nilai Akhir</th><th>Katrol</th>`;
  for(let i=1;i<=d.jumlahTP;i++) thead += `<th>TP${i}</th>`;
  thead += '</tr>';

  let tbody = '';
  let tpBerubah = false;
  d.siswa.forEach((s, idx)=>{
    // PENTING: gunakan != (bukan !==) supaya `undefined` (field belum
    // pernah ada sama sekali, mis. dari data lama/impor) diperlakukan SAMA
    // seperti `null` (sengaja kosong) — keduanya berarti "belum diisi".
    // Sebelumnya dipakai !== yang HANYA menolak null, sehingga field yang
    // undefined lolos dianggap "lengkap" lalu dihitung (undefined+undefined
    // = NaN) — itulah asal tampilan "NaN"/"null" di kolom Total/Nilai
    // Akhir/TP untuk siswa yang sebenarnya belum ada nilainya sama sekali.
    const lengkap = s.a!=null && s.b!=null && s.c!=null;
    let total=null, akhir=null, katrol=null;
    if(lengkap){
      total = s.a+s.b+s.c;
      akhir = Math.round((total/totalMaks)*100);
      katrol = hitungKatrol(akhir, d.batasBawah, d.batasAtas, minGab, maxGab);
      if(!tpSahDenganKatrol_(s.tp, d.jumlahTP, katrol)){ s.tp = acakTPuntukSiswa(katrol, d.jumlahTP); tpBerubah = true; }
    } else if(s.tp && s.tp.length){
      // Belum lengkap (mis. baru dihapus salah satu bagiannya) — jangan
      // biarkan nilai TP acakan LAMA (dari saat masih lengkap) nyangkut
      // dan ditampilkan seolah masih berlaku. Kosongkan supaya kolom TP
      // ikut tampil "-" sampai A/B/C lengkap lagi.
      s.tp = [];
    }
    tbody += `<tr data-lengkap="${lengkap?1:0}">
      <td>${idx+1}</td>
      <td class="nama">${escapeHtml(s.nama)}</td>
      <td>${opsiBagian(s.a, idx, 'a', d.maksBagian)}</td>
      <td>${opsiBagian(s.b, idx, 'b', d.maksBagian)}</td>
      <td>${opsiBagian(s.c, idx, 'c', d.maksBagian)}</td>
      <td>${total===null?'-':total}</td>
      <td class="${akhir!==null?(akhir>=70?'ok':'bad'):''}">${akhir===null?'-':akhir}</td>
      <td>${katrol===null?'-':katrol}</td>
      ${(s.tp||[]).map(v=>`<td>${v}</td>`).join('') || Array(d.jumlahTP).fill('<td>-</td>').join('')}
    </tr>`;
  });
  document.getElementById('utsTable').innerHTML = `<thead>${thead}</thead><tbody>${tbody}</tbody>`;
  if(tpBerubah) saveDB();

  const UTS_FIELDS = ['a','b','c'];
  document.querySelectorAll('#utsTable .score-input').forEach(inp=>{
    inp.addEventListener('change', ()=>{
      const idx = +inp.dataset.row, field = inp.dataset.field;
      const maksVal = +inp.dataset.max;
      let v = inp.value==='' ? null : Number(inp.value);
      if(v!==null){
        if(isNaN(v)) v = null;
        else v = Math.max(0, Math.min(maksVal, Math.round(v)));
      }
      const dd = getUtsData(mapel, kelas);
      dd.siswa[idx][field] = v;
      dd.siswa[idx].tp = []; // reset supaya dihitung ulang
      saveDB();
      drawUtsTable();
    });
    // Navigasi cepat pakai tombol arah keyboard: ◀️▶️ pindah antar bagian
    // A/B/C (nyambung ke baris berikut/sebelumnya di ujung), 🔼🔽 & Enter
    // pindah ke baris siswa berikutnya/sebelumnya pada bagian yang sama.
    // preventDefault dipakai supaya panah atas/bawah tidak menaikkan/
    // menurunkan angka bawaan <input type="number">.
    inp.addEventListener('keydown', (e)=>{
      const row = +inp.dataset.row, field = inp.dataset.field;
      const fi = UTS_FIELDS.indexOf(field);
      let targetRow = row, targetField = fi;
      if(e.key==='ArrowRight'){
        if(fi < UTS_FIELDS.length-1) targetField = fi+1;
        else { targetRow = row+1; targetField = 0; }
      } else if(e.key==='ArrowLeft'){
        if(fi > 0) targetField = fi-1;
        else { targetRow = row-1; targetField = UTS_FIELDS.length-1; }
      } else if(e.key==='ArrowDown' || e.key==='Enter'){
        targetRow = row+1;
      } else if(e.key==='ArrowUp'){
        targetRow = row-1;
      } else {
        return;
      }
      const target = document.querySelector(`#utsTable .score-input[data-row="${targetRow}"][data-field="${UTS_FIELDS[targetField]}"]`);
      if(target){
        e.preventDefault();
        target.focus();
        target.select();
      }
    });
  });

  applyUtsFilter();
}
function opsiBagian(val, idx, field, maks){
  const v = (val===null || val===undefined) ? '' : String(val);
  let opts = `<option value=""${v===''?' selected':''}>-</option>`;
  for(let i=1;i<=20;i++){
    opts += `<option value="${i}"${v===String(i)?' selected':''}>${i}</option>`;
  }
  return `<select class="score-input" data-row="${idx}" data-field="${field}" data-max="${maks}">${opts}</select>`;
}
// Filter tampilan tabel UTS/STS berdasarkan status isian (semua/sudah/belum)
// + info jumlah siswa yang sudah & belum lengkap. Baris disembunyikan lewat
// CSS (bukan dihapus dari DOM) supaya data-row tiap input tetap cocok
// dengan indeks d.siswa, sehingga listener change/keydown tidak perlu
// dipasang ulang.
let UTS_FILTER = 'semua';
function applyUtsFilter(){
  let sudah = 0, belum = 0;
  document.querySelectorAll('#utsTable tbody tr').forEach(tr=>{
    const lengkap = tr.dataset.lengkap==='1';
    if(lengkap) sudah++; else belum++;
    let show = true;
    if(UTS_FILTER==='sudah') show = lengkap;
    else if(UTS_FILTER==='belum') show = !lengkap;
    tr.style.display = show ? '' : 'none';
  });
  const info = document.getElementById('utsFilterInfo');
  if(info){
    const total = sudah+belum;
    info.textContent = total>0 ? `${sudah} sudah diisi • ${belum} belum diisi (dari ${total} siswa)` : '';
  }
}
document.querySelectorAll('#utsFilterBtns [data-filter]').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    UTS_FILTER = btn.dataset.filter;
    document.querySelectorAll('#utsFilterBtns [data-filter]').forEach(b=> b.classList.toggle('active', b===btn));
    applyUtsFilter();
  });
});
document.getElementById('btnUjianTambah').addEventListener('click', ()=>{
  const inp = document.getElementById('utsUjianNama');
  const nama = inp.value.trim().replace(/\s+/g,' ');
  if(!nama) return showToast('Isi dulu nama ujian baru (mis. UAS Semester 1 2026).');
  if(nama.length > 60) return showToast('Nama ujian maksimal 60 karakter.');
  if(daftarUjian_().some(u=> u.nama.toLowerCase()===nama.toLowerCase())) return showToast('Nama ujian itu sudah ada.');
  const id = 'uj' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
  DB.ujianList.push({id, nama});
  DB.utsLain[id] = {};
  lsSet_(UJIAN_AKTIF_KEY, id);
  inp.value = '';
  saveDB(); renderUts();
  showToast('Ujian "'+nama+'" ditambahkan. Isian nilainya masih kosong.');
});
document.getElementById('btnUjianRename').addEventListener('click', ()=>{
  const inp = document.getElementById('utsUjianNama');
  const nama = inp.value.trim().replace(/\s+/g,' ');
  if(!nama) return showToast('Ketik nama baru di kolom nama ujian dulu.');
  if(nama.length > 60) return showToast('Nama ujian maksimal 60 karakter.');
  const id = ujianAktifId_();
  if(daftarUjian_().some(u=> u.id!==id && u.nama.toLowerCase()===nama.toLowerCase())) return showToast('Nama ujian itu sudah dipakai ujian lain.');
  const u = DB.ujianList.find(x=> x.id===id);
  if(!u) return;
  u.nama = nama;
  inp.value = '';
  saveDB(); renderUts();
  showToast('Nama ujian diubah.');
});
document.getElementById('utsMapel').addEventListener('change', drawUtsTable);
document.getElementById('utsKelas').addEventListener('change', drawUtsTable);
document.getElementById('btnUtsTerapkan').addEventListener('click', ()=>{
  const {mapel, kelas} = currentUtsSel();
  if(!mapel||!kelas) return showToast('Pilih mapel dan kelas dulu.');
  const d = getUtsData(mapel, kelas);
  d.maksBagian = Math.max(1, +document.getElementById('utsMaksBagian').value || 20);
  d.batasBawah = +document.getElementById('utsBatasBawah').value || 0;
  d.batasAtas = +document.getElementById('utsBatasAtas').value || 100;
  d.jumlahTP = Math.max(1, Math.min(30, +document.getElementById('utsJumlahTP').value || 5));
  d.siswa.forEach(s=> s.tp = []);
  saveDB(); drawUtsTable();
  showToast(d.batasAtas>=100 ? 'Diterapkan. Batas atas ≥100: nilai TP tetap dibatasi maksimal 99, jadi rata-rata TP bisa sedikit di bawah katrol.' : 'Pengaturan diterapkan.');
});
document.getElementById('btnUtsAcakUlang').addEventListener('click', ()=>{
  const {mapel, kelas} = currentUtsSel();
  if(!mapel||!kelas) return;
  const d = getUtsData(mapel, kelas);
  d.siswa.forEach(s=> s.tp = []);
  saveDB(); drawUtsTable(); showToast('Nilai TP diacak ulang.');
});
document.getElementById('btnUtsExportExcel').addEventListener('click', ()=> exportTableToExcel('utsTable', 'Nilai_UTS_STS'));
document.getElementById('btnUtsExportPDF').addEventListener('click', ()=>{
  const {mapel,kelas} = currentUtsSel();
  exportTableToPDF('utsTable', 'Nilai_UTS_STS', `${namaUjianAktif_()} - ${mapel||''} - Kelas ${kelas||''}`);
});

