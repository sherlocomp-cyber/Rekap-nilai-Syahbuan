/* =========================================================================
   KUNCI JAWABAN (KUNCI SOAL)
   ========================================================================= */
const KJ_JUMLAH_SOAL_DEFAULT = 20; // dipakai kalau mapel+kelompok belum punya data / data rusak
function getKunciData(mapel, kelompok){
  if(!DB.kunciJawaban) DB.kunciJawaban = {};
  const key = keyOf(mapel, kelompok);
  let d = DB.kunciJawaban[key];
  if(!d || typeof d !== 'object'){
    d = { jumlahSoal: KJ_JUMLAH_SOAL_DEFAULT, jawaban: [] };
    DB.kunciJawaban[key] = d;
  }
  // Perbaikan penting: data yang disinkron lewat Firebase kadang KEHILANGAN
  // larik "jawaban" sepenuhnya (Firebase Realtime Database tidak menyimpan
  // larik kosong / larik berlubang berisi null apa adanya — bisa lenyap atau
  // berubah jadi objek biasa saat ditarik kembali). Kalau ini dibiarkan,
  // grid kunci jawaban gagal digambar total (layar kosong, tombol tidak
  // muncul sama sekali). Di sinilah data itu dinormalkan ulang setiap kali
  // dipakai, supaya grid SELALU bisa tampil apa pun bentuk data sebelumnya.
  if(!Array.isArray(d.jawaban)){
    const lama = (d.jawaban && typeof d.jawaban === 'object') ? d.jawaban : {};
    d.jawaban = [];
    Object.keys(lama).forEach(k=>{
      const i = parseInt(k, 10);
      if(Number.isInteger(i) && i >= 0) d.jawaban[i] = lama[k];
    });
  }
  if(!Number.isInteger(d.jumlahSoal) || d.jumlahSoal < 1 || d.jumlahSoal > 200){
    d.jumlahSoal = KJ_JUMLAH_SOAL_DEFAULT;
  }
  return d;
}
function currentKjSel(){
  const elMapel = document.getElementById('kjMapel');
  const elKelompok = document.getElementById('kjKelompok');
  return { mapel: elMapel ? elMapel.value : '', kelompok: elKelompok ? elKelompok.value : '' };
}
function renderKunciJawaban(){
  const sel = document.getElementById('kjMapel');
  const selKelompok = document.getElementById('kjKelompok');
  if(!sel || !selKelompok) return;
  fillMapelSelect(sel);
  fillKelompokSelect(selKelompok);
  drawKjGrid();
}
function drawKjGrid(){
  const box = document.getElementById('kjGrid');
  if(!box) return;
  const {mapel, kelompok} = currentKjSel();
  if(!mapel || !kelompok){
    box.innerHTML = '<div class="empty-note">Pilih mata pelajaran dan tingkat kelas dulu (tambahkan dulu di tab Pengaturan kalau belum ada).</div>';
    return;
  }
  // Seluruh proses digambar di dalam try/catch: kalau data yang tersimpan
  // untuk mapel ini ternyata dalam bentuk tak terduga (mis. rusak akibat
  // impor lama), grid TIDAK BOLEH diam kosong tanpa keterangan lagi —
  // tampilkan pesan jelas + tombol perbaikan, bukan layar hampa.
  try{
    const d = getKunciData(mapel, kelompok);
    document.getElementById('kjJumlahSoal').value = d.jumlahSoal;
    const opsi = [['–',''],['A','A'],['B','B'],['C','C'],['D','D'],['Bonus','BONUS']];
    let cols = [];
    for(let start=0; start<d.jumlahSoal; start+=5){
      let rows = '';
      const akhir = Math.min(start+5, d.jumlahSoal);
      for(let n=start+1; n<=akhir; n++){
        const cur = d.jawaban[n-1] || '';
        const opts = opsi.map(([label,val])=>
          `<option value="${val}" ${cur===val?'selected':''}>${label}</option>`
        ).join('');
        rows += `<div class="kj-row"><span class="kj-no">${n}.</span>`
          + `<select class="kj-select ${kjSelClass_(cur)}" data-no="${n}">${opts}</select></div>`;
      }
      cols.push(`<div class="kj-col">${rows}</div>`);
    }
    box.innerHTML = cols.join('');
  }catch(err){
    logWarn_('Gagal menggambar grid kunci jawaban:', err);
    box.innerHTML = '<div class="empty-note">⚠️ Data kunci jawaban mapel &amp; kelas ini tidak terbaca (kemungkinan rusak akibat sinkron/impor lama).<br>'
      + '<button type="button" class="btn danger" id="kjPerbaikiData" style="margin-top:8px;">🔧 Perbaiki &amp; kosongkan data ini</button></div>';
    const btnFix = document.getElementById('kjPerbaikiData');
    if(btnFix) btnFix.addEventListener('click', ()=>{
      DB.kunciJawaban[keyOf(mapel, kelompok)] = { jumlahSoal: KJ_JUMLAH_SOAL_DEFAULT, jawaban: [] };
      saveDB(); drawKjGrid(); showToast('Data kunci jawaban ini sudah diperbaiki.');
    });
  }
  // Catatan: klik tombol jawaban ditangani oleh SATU event delegation yang
  // dipasang sekali di bawah (lihat kjGridEl), bukan dengan memasang listener
  // baru ke tiap tombol di sini. Cara lama memicu box.innerHTML dibangun
  // ulang TOTAL setiap kali satu tombol di-tap (bisa ratusan tombol
  // sekaligus kalau jumlah soal banyak), yang di HP membuat posisi scroll
  // suka meloncat dan tombol terasa tidak responsif / "tidak bisa dipilih"
  // saat tap berturut-turut cepat. Sekarang satu tap hanya memperbarui
  // tampilan baris nomor itu saja: jauh lebih ringan, cepat, dan stabil.
}
// Kelas warna dropdown mengikuti jawaban yang sedang dipilih, supaya kunci
// jawaban tetap gampang dipindai sekilas walau bentuknya dropdown (bukan
// deretan tombol berwarna seperti sebelumnya).
function kjSelClass_(val){
  if(val==='A') return 'sel-a';
  if(val==='B') return 'sel-b';
  if(val==='C') return 'sel-c';
  if(val==='D') return 'sel-d';
  if(val==='BONUS') return 'sel-bonus';
  return '';
}
function tandaiJawabanKj_(sel){
  const no = +sel.dataset.no, val = sel.value; // value kosong ("") = belum diisi
  const {mapel, kelompok} = currentKjSel();
  const dd = getKunciData(mapel, kelompok);
  dd.jawaban[no-1] = val ? val : null;
  saveDB();
  // Perbarui HANYA warna dropdown baris ini, tanpa membangun ulang seluruh
  // grid (supaya scroll & posisi tidak ikut meloncat).
  sel.className = 'kj-select ' + kjSelClass_(val);
}
const kjGridEl = document.getElementById('kjGrid');
if(kjGridEl){
  // Event delegation: satu listener di kontainer tetap berfungsi untuk
  // semua dropdown jawaban walau grid-nya dibangun ulang (ganti mapel /
  // jumlah soal / reset), karena listener dipasang di elemen induk (#kjGrid)
  // yang tidak pernah diganti — bukan di dropdown yang bisa hilang-muncul.
  kjGridEl.addEventListener('change', (e)=>{
    const sel = e.target.closest('.kj-select');
    if(sel) tandaiJawabanKj_(sel);
  });
}
const kjMapelEl = document.getElementById('kjMapel');
if(kjMapelEl) kjMapelEl.addEventListener('change', drawKjGrid);
const kjKelompokEl = document.getElementById('kjKelompok');
if(kjKelompokEl) kjKelompokEl.addEventListener('change', drawKjGrid);
const btnKjTerapkanEl = document.getElementById('btnKjTerapkan');
if(btnKjTerapkanEl) btnKjTerapkanEl.addEventListener('click', ()=>{
  const {mapel, kelompok} = currentKjSel();
  if(!mapel || !kelompok) return showToast('Pilih mata pelajaran dan tingkat kelas dulu.');
  const d = getKunciData(mapel, kelompok);
  d.jumlahSoal = Math.max(1, Math.min(200, +document.getElementById('kjJumlahSoal').value || KJ_JUMLAH_SOAL_DEFAULT));
  saveDB(); drawKjGrid(); showToast('Jumlah soal diterapkan.');
});
// Isi kunci cepat: tempel satu string (mis. "BBBAACCDDD") lalu semua nomor terisi sekaligus.
// A/B/C/D = pilihan, * atau X = Bonus, - atau _ atau ? = dikosongkan; huruf Arab أ ب ج د juga dikenali.
// Spasi, koma, titik, titik koma, garis miring, dan garis tegak diabaikan. Jumlah soal otomatis menyesuaikan panjang string.
function kjParseCepat_(teks){
  const peta = {'A':'A','B':'B','C':'C','D':'D','*':'BONUS','X':'BONUS','-':'','_':'','?':'',
    '\u0623':'A','\u0627':'A','\u0628':'B','\u062C':'C','\u062F':'D'};
  const bersih = String(teks||'').replace(/[\s,;.\/|\u060C]+/g,'').toUpperCase();
  const hasil = [];
  for(const ch of bersih){
    if(!(ch in peta)) return {galat: ch};
    hasil.push(peta[ch] || null);
  }
  return {jawaban: hasil};
}
const btnKjCepatEl = document.getElementById('btnKjCepat');
if(btnKjCepatEl) btnKjCepatEl.addEventListener('click', async ()=>{
  const {mapel, kelompok} = currentKjSel();
  if(!mapel || !kelompok) return showToast('Pilih mata pelajaran dan tingkat kelas dulu.');
  const inp = document.getElementById('kjCepat');
  const r = kjParseCepat_(inp.value);
  if(r.galat) return showToast('Karakter tidak dikenali: "'+r.galat+'". Pakai A/B/C/D, * (Bonus), atau - (kosong).');
  if(!r.jawaban.length) return showToast('Isi kunci dulu, mis. BBBAACCDDD.');
  if(r.jawaban.length > 200) return showToast('Maksimal 200 soal.');
  const d = getKunciData(mapel, kelompok);
  const adaIsi = d.jawaban.some(v=>v);
  if(adaIsi && !(await confirmDialog('Kunci untuk "'+mapel+'" — Kelas '+kelompok+' sudah terisi. Timpa dengan '+r.jawaban.length+' jawaban baru?', {confirmLabel:'Timpa', danger:true}))) return;
  d.jumlahSoal = r.jawaban.length;
  d.jawaban = r.jawaban;
  saveDB(); drawKjGrid(); inp.value = '';
  showToast('Kunci cepat diterapkan: '+r.jawaban.length+' soal.');
});
const btnKjResetEl = document.getElementById('btnKjReset');
if(btnKjResetEl) btnKjResetEl.addEventListener('click', async ()=>{
  const {mapel, kelompok} = currentKjSel();
  if(!mapel || !kelompok) return;
  if(!(await confirmDialog('Kosongkan semua kunci jawaban untuk mapel "'+mapel+'" — Kelas '+kelompok+'?', {confirmLabel:'Kosongkan', danger:true}))) return;
  const d = getKunciData(mapel, kelompok);
  d.jawaban = [];
  saveDB(); drawKjGrid(); showToast('Kunci jawaban dikosongkan.');
});

