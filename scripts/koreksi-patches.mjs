// Perubahan atas src/koreksi.js yang diterapkan SAAT BUILD oleh scripts/polish.mjs (sebelum disisipkan ke index.html).
// Tiap patch = teks yang dicari (harus ada TEPAT 1x di koreksi.js) -> penggantinya. Bila teks tidak ditemukan,
// build GAGAL dengan pesan jelas (bukan diam-diam salah). Bila `sudah` (penanda hasil patch) sudah ada di koreksi.js,
// patch dilewati — jadi aman bila suatu saat perubahan ini dipindahkan langsung ke koreksi.js; setelah itu file ini boleh dihapus.
//
// Isi:
//  1. Bagian A selesai -> otomatis buka bagian berikutnya yang belum selesai (B, lalu C) untuk siswa yang sama.
//  2. Klik/cari siswa baru -> otomatis mulai dari bagian yang belum selesai (A -> B -> C); semua selesai = tetap di bagian sekarang.
//     Tombol sebelumnya/berikutnya & pindah otomatis (tetapBag) tidak memindahkan bagian.
//  3. Bagian A: tombol A di keyboard = Spasi (tidak dijawab / kosong = salah).
export const KOREKSI_PATCHES = [
  {
    nama: "bagBelum: bagian pertama yang belum selesai",
    sudah: `function bagBelum(`,
    cari: `function selesaiBag(kd,id,bag){ var n=nBag(kd,bag); return n>0 && terisiBag(kd,id,bag)>=n; }
`,
    ganti: `function selesaiBag(kd,id,bag){ var n=nBag(kd,bag); return n>0 && terisiBag(kd,id,bag)>=n; }
/* bagian pertama (A -> B -> C, mulai dari 'dari') yang BELUM selesai untuk siswa ini; hanya bagian yang kuncinya ada. '' = semua selesai */
function bagBelum(kd,id,dari){
  var o=['A','B','C'];
  for(var i=Math.max(0,o.indexOf(dari||'A')); i<o.length; i++){
    if(nBag(kd,o[i])>0 && !selesaiBag(kd,id,o[i])) return o[i];
  }
  return '';
}
`
  },
  {
    nama: "pilihSiswa: klik siswa baru mulai dari bagian yang belum",
    sudah: `function pilihSiswa(id,tetapBag)`,
    cari: `function pilihSiswa(id){
  var kd=getKunci(false); if(!kd) return;
  K.siswaId=id; K.f=-1;
`,
    ganti: `function pilihSiswa(id,tetapBag){
  var kd=getKunci(false); if(!kd) return;
  K.siswaId=id; K.f=-1;
  /* klik/cari siswa baru: otomatis mulai dari bagian yang belum selesai (A -> B -> C).
     Semua selesai = tetap di bagian sekarang. tetapBag=true (navigasi otomatis/sebelah) = jangan pindah bagian. */
  if(!tetapBag){ var bg=bagBelum(kd,id,'A'); if(bg) K.bag=bg; }
`
  },
  {
    nama: "berikutnya (tab A) tetap di bagian",
    sudah: `pilihSiswa(s.id,true); return; }`,
    cari: `if(hitung(kd,jawabSiswa(s.id,kd.n)).terisi<kd.n){ pilihSiswa(s.id); return; }`,
    ganti: `if(hitung(kd,jawabSiswa(s.id,kd.n)).terisi<kd.n){ pilihSiswa(s.id,true); return; }`
  },
  {
    nama: "berikutnyaBag tetap di bagian",
    sudah: `if(!selesaiBag(kd,s.id,bag)){
      pilihSiswa(s.id,true);`,
    cari: `    if(!selesaiBag(kd,s.id,bag)){
      pilihSiswa(s.id);`,
    ganti: `    if(!selesaiBag(kd,s.id,bag)){
      pilihSiswa(s.id,true);`
  },
  {
    nama: "sebelah tetap di bagian",
    sudah: `(idx+arah+n)%n)].id,true)`,
    cari: `pilihSiswa(list[(idx<0?0:(idx+arah+n)%n)].id);`,
    ganti: `pilihSiswa(list[(idx<0?0:(idx+arah+n)%n)].id,true);`
  },
  {
    nama: "jawab: Bagian A selesai -> lanjut ke B/C",
    sudah: `function lanjutDariA(`,
    cari: `  var jw=jawabSiswa(s.id,kd.n);
  pushUndo(snapA(s,jw));
  catatWaktu(s.id, jw.replace(/-/g,'')==='');
  getJawab()[s.id]=jw.slice(0,K.pos)+huruf+jw.slice(K.pos+1);
  K.pos++; simpan(); segarkan();
}`,
    ganti: `  var jw=jawabSiswa(s.id,kd.n), sebelum=hitung(kd,jw).terisi;
  pushUndo(snapA(s,jw));
  catatWaktu(s.id, jw.replace(/-/g,'')==='');
  getJawab()[s.id]=jw.slice(0,K.pos)+huruf+jw.slice(K.pos+1);
  K.pos++; simpan(); segarkan();
  /* soal terakhir yang belum terisi baru saja diisi -> Bagian A selesai */
  if(sebelum<kd.n && hitung(kd,jawabSiswa(s.id,kd.n)).terisi>=kd.n) lanjutDariA(s.id);
}
/* Bagian A selesai -> otomatis buka bagian berikutnya yang belum selesai (B, lalu C) untuk siswa yang SAMA.
   Jeda singkat supaya jawaban terakhir sempat terlihat. Batal bila pengguna sudah pindah siswa/bagian. */
function lanjutDariA(id){
  setTimeout(function(){
    var kd=getKunci(false);
    if(!kd || K.siswaId!==id || K.bag!=='A') return;
    var bg=bagBelum(kd,id,'B'); if(!bg) return;
    K.bag=bg; K.f=-1; panelKoreksi(); daftarSiswa();
    try{ var pn=$('kkPanel'); if(pn) pn.scrollIntoView({block:'start'}); }catch(e){}
  },450);
}`
  },
  {
    nama: "keyboard: tombol A = Spasi (kosong)",
    sudah: `lk==='a'){ e.preventDefault(); var b=$('kkLewati')`,
    cari: `else if(k===' '){ e.preventDefault(); var b=$('kkLewati'); if(b) b.click(); }`,
    ganti: `else if(k===' '||lk==='a'){ e.preventDefault(); var b=$('kkLewati'); if(b) b.click(); }`
  },
  {
    nama: "teks tombol Kosong",
    sudah: `Kosong = salah (Spasi / A)`,
    cari: `id="kkLewati">Kosong = salah (Spasi)</button>`,
    ganti: `id="kkLewati">Kosong = salah (Spasi / A)</button>`
  },
  {
    nama: "teks petunjuk keyboard",
    sudah: `Spasi atau A = tidak dijawab`,
    cari: `Spasi = tidak dijawab (dianggap salah)`,
    ganti: `Spasi atau A = tidak dijawab (dianggap salah)`
  },
  {
    nama: "komentar header",
    sudah: `Spasi atau tombol A) untuk soal`,
    cari: `   - Bagian A: opsi "Kosong = salah" (Spasi) untuk soal yang tidak dijawab siswa; terhitung sudah dinilai dan salah.`,
    ganti: `   - Bagian A: opsi "Kosong = salah" (Spasi atau tombol A) untuk soal yang tidak dijawab siswa; terhitung sudah dinilai dan salah.
   - Bagian A selesai -> otomatis buka bagian berikutnya yang belum selesai (B, lalu C) untuk siswa yang sama (B selesai -> C).
   - Klik/cari siswa baru -> otomatis mulai dari bagian yang belum selesai (A, lalu B, lalu C). Tombol sebelumnya/berikutnya
     dan pindah otomatis tetap di bagian yang sedang dibuka.`
  },
];
