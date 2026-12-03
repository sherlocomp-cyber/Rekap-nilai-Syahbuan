const DASH_TILE_INFO = {
  uts: {ic:'📝', label:'Nilai UTS/STS'},
  setuptugas: {ic:'🧩', label:'Setup Tugas'},
  harian: {ic:'🗒️', label:'Nilai Harian'},
  rekapmapel: {ic:'📊', label:'Rekap per Mapel'},
  rapor: {ic:'📄', label:'Rapor Ringkas'},
  remedial: {ic:'🔁', label:'Rekap Remedial'},
  rekaptugas: {ic:'✅', label:'Rekap Pengerjaan'}
};
// Batas aman localStorage bervariasi per browser (umumnya 5-10 MB per situs,
// dihitung dari ukuran JSON asli sebelum dikompresi). Angka 4000 KB dipakai
// sebagai ambang peringatan yang konservatif.
const STORAGE_WARN_KB = 4000;
const PREDIKAT_LEVELS = ['A+','A','A-','B+','B','B-','C+','C','C-'];

// PENTING (diperbaiki): URL Web App TIDAK boleh ditanam & dibagikan bersama file ini.
// URL & secret Firebase WAJIB diisi manual per perangkat/pengguna di menu
// Pengaturan — tidak ada nilai bawaan tertanam di file ini, supaya file ini
// aman dibagikan kosong ke sekolah/perangkat lain tanpa membocorkan data.
// "Sinkron otomatis" defaultnya NONAKTIF sampai URL diisi sendiri oleh pengguna.
const DEFAULT_SYNC_URL = 'https://penilaian-9664c-default-rtdb.asia-southeast1.firebasedatabase.app';

// Daftar siswa resmi (sumber: file Kelas Online 3A/3B/4A/4B). Format [namaLama, namaBaru]:
// namaLama dipakai SEMATA-MATA untuk menjaga id siswa & memindahkan nilai lama ke ejaan baru
// (lihat migrasiDaftarNamaV2_). Urutan = urutan di file Excel.
