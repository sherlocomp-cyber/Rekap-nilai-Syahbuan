# Panduan kerja: Rekap Nilai

Aplikasi satu halaman (HTML/CSS/JS polos, tanpa framework) → APK (Capacitor) dan GitHub Pages.
Komentar, nama fungsi, dan teks antarmuka berbahasa Indonesia.

## Perintah

```bash
npm run cek     # wajib sebelum commit: kelengkapan berkas + sintaks
npm run build   # rakit ke site/index.html (tanpa internet)
```

## Cara kerja rakitan

`src/index.html` hanya kerangka. Baris `<!-- @include path -->` diganti isi `src/path`
oleh `scripts/rakit.mjs`. **Urutan include = urutan eksekusi.**
Berkas di `js/` (kecuali `js/awal/`, `js/ui/input-tabel.js`, `js/ui/poles.js`, `js/koreksi*`)
digabung menjadi **satu** `<script>` dengan scope global bersama: tanpa `import`/`export`.
Berkas `js/koreksi/*` adalah potongan **satu IIFE** (dibuka di `01-awal.js`, ditutup di
`15-navigasi.js`), jadi tidak bisa diperiksa sendiri-sendiri.

## Peta fitur

| Fitur | JavaScript (`src/js/`) | HTML (`src/html/`) |
|---|---|---|
| Beranda | `fitur/beranda.js` | `halaman/dashboard.html` |
| Pengaturan, mapel & kelas | `fitur/pengaturan.js` | `halaman/pengaturan.html` |
| UTS/STS | `fitur/ujian-uts.js` | `halaman/uts.html` |
| Kunci jawaban | `fitur/kunci-jawaban.js` | `halaman/uts.html` |
| Setup / edit tugas, konversi nilai | `fitur/setup-tugas.js`, `edit-tugas.js`, `konversi-nilai.js` | `halaman/setuptugas.html` |
| Nilai harian (+ mode cepat) | `fitur/nilai-harian.js`, `nilai-harian-cepat.js` | `halaman/harian.html` |
| Rekap per mapel | `fitur/rekap-mapel.js` | `halaman/rekapmapel.html` |
| Rapor ringkas | `fitur/rapor.js` | `halaman/rapor.html` |
| Isi template Excel (SAS & Sumatif) | `fitur/template-excel.js` | — |
| Isi Template RDM (Sumatif, SAS, Nilai Akhir, Riwayat) | `fitur/template-rdm.js`, `nilai-akhir-rdm.js`, `riwayat-rdm.js` (`DB.riwayatRdm`, tombstone `rdm:`) | dibuat dari JS |
| Remedial | `fitur/rekap-remedial.js` | `halaman/remedial.html` |
| Pengerjaan tugas | `fitur/rekap-tugas.js` | `halaman/rekaptugas.html` |
| Ekspor Excel / PDF | `fitur/ekspor.js`, `ekspor-pdf.js` | — |
| Koreksi soal | `koreksi/*.js`, `koreksi-ekspor.js` | dibuat dari JS (`koreksi/09-kerangka.js`) |
| Pomodoro | `fitur/pomodoro.js` | titik pasang di `halaman/uts.html`, `harian.html` |
| Cadangan & pemulihan | `fitur/tombol-cadangan.js`, `jaring-pengaman.js` | `tombol-cadangan.html` |
| Simpan data lokal | `inti/penyimpanan.js` (`defaultDB`, `saveDB`) | — |
| Sinkron Firebase | `sinkron/*.js` | — |
| Navigasi | `ui/navigasi.js`, `navigasi-bawah.js` | `navigasi.html` |
| Dialog, toast, urungkan | `ui/dialog-toast.js` | `toast-modal.html` |
| Gaya | `css/01…16` (dasar), `css/poles.css` + `js/ui/poles.js` (lapisan tampilan terakhir, menang di cascade) | |

Jangan baca utuh `js/data/logo-sekolah.js` dan `html/head-ikon.html` (base64 sangat panjang).

## Memperbaiki fitur

1. Buka berkas fitur dari tabel di atas; cari nama fungsi dengan grep bila dipanggil lintas fitur.
2. Ubah, lalu `npm run cek && npm run build`.
3. Coba `site/index.html` di browser.

## Menambah halaman baru (id: `contoh`)

1. `src/html/halaman/contoh.html` berisi `<section class="page" id="page-contoh">…</section>`.
2. `src/js/fitur/contoh.js` berisi `function renderContoh(){…}`.
3. `src/index.html`: tambah kedua `@include` (JS sebelum `js/inti/inisialisasi.js`).
4. `js/ui/navigasi.js`: tambah ke `PAGES` dan baris `if(p==='contoh') renderContoh();`.
5. Tombol menu di `html/navigasi.html` (sidebar dan lembar "Lainnya") dengan `data-page="contoh"`.
6. Bila muncul di Beranda: `DASH_TILE_INFO` di `js/inti/data-bawaan.js`.
7. Bila bisa dipilih di navigasi bawah: `NAV_INFO_`, `NAV_RECENT_OK_`, dan daftar `opts`/`full`
   di `js/ui/navigasi-bawah.js`.

## Menambah berkas

Setiap berkas di `src/` harus disertakan tepat satu kali di `src/index.html`, diakhiri baris
baru, dan JS tidak boleh memuat teks `</script`.

## Aturan data (jangan dilanggar)

- Data pengguna ada di `localStorage` dan Firebase. Jangan ganti nama kunci penyimpanan atau
  bentuk data tanpa migrasi.
- Field baru di `DB`: tambahkan di `defaultDB()`, lalu periksa penggabungannya di
  `sinkron/gabung-data.js` (`mergeDeep_`). Penghapusan harus memakai tombstone agar data tidak
  hidup lagi saat sinkron.
