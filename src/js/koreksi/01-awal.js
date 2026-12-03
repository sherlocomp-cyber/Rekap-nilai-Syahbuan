/* =========================================================================
   KOREKSI SOAL — modul tambahan (disisipkan otomatis saat build oleh
   scripts/polish.mjs, tepat sebelum </body>, setelah ui-polish.js).
   Alur: pilih Ujian + Mapel + Kelas -> pilih siswa -> tab Bagian A / B / C.
   Bagian A: ketik jawaban pilihan ganda (Q=A, W=B, E=C, R=D) atau tombol besar A/B/C/D.
   Bagian B: kunci isian tampil per soal (satu baris per soal); tiap soal 0, 1, atau 2 poin (BOBOT_B).
             Pintasan keyboard: Q/W/E = 0/1/2 (atau tombol angka 0/1/2) mengisi soal kosong pertama.
             Tombol "Bonus" per soal: sekali aktif, soal itu bernilai penuh untuk SEMUA siswa (disimpan di kunci: kd.bb).
   Bagian C: kunci + kriteria skor 0-4 tampil per soal; ketuk kriteria yang cocok = skor.
             Pintasan keyboard: Q/W/E/R = 1/2/3/4 (atau tombol angka 0-4) mengisi soal kosong pertama.
   Nilai A & C = skor / skor maksimal x maks nilai/bagian. Nilai B = jumlah poin (maks = maks nilai/bagian).
   Nilai Akhir (tampil di atas kartu siswa bila A, B, C lengkap) memakai rumus fitur UTS/STS:
   total = A+B+C (tiap bagian dibulatkan seperti saat dikirim), akhir = round(total / (maks x 3) x 100).
   Kotak "Belum dinilai" di atas daftar siswa: jumlah siswa yang belum selesai per bagian A / B / C.

   Tambahan (versi praktis):
   - Bagian B satu baris per soal (muat ~10 soal sekaligus) + tombol "Sisanya Benar".
   - Pindah otomatis ke siswa berikutnya: default aktif. Setelah Bagian C selesai, nilai siswa ditampilkan dulu,
     lalu pindah mengikuti urutan daftar yang dipilih (absen / koreksi awal / koreksi akhir). Bisa dimatikan lewat centang.
   - Keyboard panah: kiri/kanan = pindah bagian A/B/C, atas/bawah = pindah nomor soal (B/C: soal yang disasar keyboard).
   - Daftar siswa menampilkan penanda A/B/C + filter "hanya yang belum selesai".
   - Header kartu siswa menempel (nama, skor sementara, tab) saat digulir.
   - Tombol Urungkan (maks 30 langkah, A/B/C).
   - Bagian A: opsi "Kosong = salah" (Spasi atau tombol A) untuk soal yang tidak dijawab siswa; terhitung sudah dinilai dan salah.
   - Bagian A selesai -> otomatis buka bagian berikutnya yang belum selesai (B, lalu C) untuk siswa yang sama (B selesai -> C).
   - Pindah otomatis antar bagian (dua butir di bawah dan B selesai -> C) bisa dimatikan lewat centang; default aktif.
   - Klik/cari siswa baru -> otomatis mulai dari bagian yang belum selesai (A, lalu B, lalu C). Tombol sebelumnya/berikutnya
     dan pindah otomatis tetap di bagian yang sedang dibuka.
   - Analisis Soal: persentase tuntas per soal + pilihan salah terbanyak (A), soal tersulit.

   Data: DB.koreksi = { kunci:{key:{n,a,b,c}}, jawab:{key:{siswaId:"ABCD-X.."}}  (X = soal kosong/tidak dijawab = salah, '-' = belum dinilai), waktu:{key:{siswaId:{d,t}}},
                        skorB:{key:{siswaId:"2-10"}}  (poin per soal 0-2, '-' = belum),
                        skorC:{key:{siswaId:"43-0"}}  (skor per soal 0-4, '-' = belum) }
                        urut:{key:{siswaId:waktuPertamaDikoreksi}},
   (nilai berupa string/angka agar aman digabung oleh mergeDeep_ saat sinkron)
   Struktur data TIDAK berubah dari versi sebelumnya.
   Kunci lama di fitur Ujian (DB.kunciJawaban) TIDAK dipakai.
   ========================================================================= */
(function(){
'use strict';
if(typeof DB === 'undefined' || typeof PAGES === 'undefined' || document.getElementById('page-koreksi')) return;

var SEL_KEY = 'appRekapNilaiSekolah_v2_koreksiSel';
var AUTO_KEY = 'rn_kk_auto3'; /* pindah otomatis antar siswa; belum pernah diatur = aktif */
var AUTO_BAG_KEY = 'rn_kk_autobag'; /* pindah otomatis antar bagian A/B/C; belum pernah diatur = aktif */
var URUT_KEY = 'rn_kk_urut'; /* urutan daftar: 'absen' | 'awal' | 'akhir' */
var BOBOT_B = 2; /* poin maksimal per soal Bagian B (pilihan 0, 1, 2) */
var K = { ujian:'', mapel:'', kelas:'', siswaId:'', pos:0, panel:'', bag:'A', auto:true, autoBag:true, filter:false, cari:'', f:-1, urut:'absen' };
try{ var u_ = (typeof lsGet_==='function') ? lsGet_(URUT_KEY) : null; if(u_==='awal'||u_==='akhir') K.urut=u_; }catch(e){}
try{ K.auto = (typeof lsGet_==='function' ? lsGet_(AUTO_KEY) : null) !== '0'; }catch(e){}
try{ K.autoBag = (typeof lsGet_==='function' ? lsGet_(AUTO_BAG_KEY) : null) !== '0'; }catch(e){}

