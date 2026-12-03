"use strict";

/* =========================================================================
   DATA DASAR & PENYIMPANAN
   ========================================================================= */
const STORAGE_KEY = 'appRekapNilaiSekolah_v2';
// Banyak ujian: data ujian pertama (yang sudah ada sebelumnya) tetap di DB.uts dan
// kini bernama "UTS Semester 1 2026". Ujian tambahan disimpan di DB.utsLain[idUjian].
const UJIAN_DEFAULT_ID = 'uts-s1-2026';
const UJIAN_DEFAULT_NAMA = 'UTS Semester 1 2026';
const UJIAN_AKTIF_KEY = 'appRekapNilaiSekolah_v2_ujianAktif';
let _ujianOverride_ = null; // dipakai sementara oleh Rapor untuk menghitung ujian tertentu
// Ditandai true kalau data di perangkat ini GAGAL dibaca semata-mata karena
// pustaka kompresi (LZString) belum siap saat halaman dimuat (bukan karena
// datanya memang kosong/rusak). Dipakai untuk MENCEGAH proses lain (saveDB
// awal, auto-sync ke Firebase, dsb.) menimpa localStorage maupun Firebase
// dengan data kosong yang keliru. Dideklarasikan di sini (paling awal) supaya
// sudah tersedia sebelum loadDB() dipanggil.
let DB_GAGAL_BACA_SEMENTARA = false;
const LAST_BACKUP_KEY = 'appRekapNilaiSekolah_v2_lastBackupAt';
const LAST_PAGE_KEY = 'appRekapNilaiSekolah_v2_lastPage';

// ---- Helper localStorage aman (tidak melempar error di mode privat / penyimpanan penuh) ----
function lsGet_(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function lsSet_(k,v){ try{ localStorage.setItem(k,v); return true; }catch(e){ logWarn_('localStorage gagal:',k,e); return false; } }
function lsDel_(k){ try{ localStorage.removeItem(k); }catch(e){ /* abaikan */ } }
// ---- Log diagnostik: senyap secara default (ubah DEBUG_LOG=true saat debugging via chrome://inspect) ----
const DEBUG_LOG = false;
function logWarn_(){ if(DEBUG_LOG) console.warn.apply(console, arguments); }
function logInfo_(){ if(DEBUG_LOG) console.info.apply(console, arguments); }
// ---- Lazy-load pustaka ekspor (xlsx ~900KB, jspdf+autotable): dimuat hanya saat tombol ekspor ditekan ----
const LIB_URLS = {
  xlsx: ['https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'],
  jszip: ['https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'],
  pdf: ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js']
};
const LIB_PROMISES_ = {};
function muatSkrip_(url){
  return new Promise((resolve, reject)=>{
    const el = document.createElement('script');
    el.src = url; el.async = false;
    el.onload = resolve;
    el.onerror = ()=> { el.remove(); reject(new Error('Gagal memuat ' + url)); };
    document.head.appendChild(el);
  });
}
function muatPustaka_(nama){
  const siap = nama==='xlsx' ? (typeof XLSX !== 'undefined') : nama==='jszip' ? (typeof JSZip !== 'undefined') : !!(window.jspdf && window.jspdf.jsPDF);
  if(siap) return Promise.resolve();
  if(!LIB_PROMISES_[nama]){
    // jspdf harus dimuat berurutan (autotable bergantung pada jspdf)
    LIB_PROMISES_[nama] = LIB_URLS[nama].reduce((p,u)=> p.then(()=> muatSkrip_(u)), Promise.resolve())
      .catch(err=>{ delete LIB_PROMISES_[nama]; throw err; }); // boleh dicoba lagi
  }
  return LIB_PROMISES_[nama];
}
// ---- Debounce: tunda pemanggilan sampai pengguna berhenti mengetik (tabel panjang tidak digambar ulang tiap huruf) ----
function debounce_(fn, ms){
  let t = null;
  return function(){ const a = arguments, c = this; clearTimeout(t); t = setTimeout(()=> fn.apply(c, a), ms); };
}
const CARI_DEBOUNCE_MS = 180;
// ---- Delegasi klik terpusat untuk elemen [data-act] (pengganti onclick inline) ----
const AKSI_KLIK = {
  'unduh-darurat': ()=> unduhCadanganFile(DB, 'darurat-gagal-simpan'),
  'klik-fab-export': ()=>{ const el=document.getElementById('fabExport'); if(el) el.click(); }
};
document.addEventListener('click', function(e){
  const el = e.target.closest ? e.target.closest('[data-act]') : null;
  if(!el) return;
  const fn = AKSI_KLIK[el.getAttribute('data-act')];
  if(fn) fn(e, el);
});
// ---- Penanda "ada perubahan lokal yang belum terkirim ke Firebase" (bertahan walau tab ditutup) ----
const PENDING_KEY = 'appRekapNilaiSekolah_v2_pendingPush';
const FETCH_TIMEOUT_MS = 20000;
let EDIT_SEQ = 0; // naik setiap ada perubahan nyata dari pengguna (dipakai push untuk deteksi edit saat PUT berjalan)
let adaPerubahanBelumTerkirim = lsGet_(PENDING_KEY) === '1';
function tandaiPending_(v){ adaPerubahanBelumTerkirim = !!v; if(v) lsSet_(PENDING_KEY,'1'); else lsDel_(PENDING_KEY); if(typeof perbaruiStatusHeader_==='function') perbaruiStatusHeader_(); }
// Info tampilan (ikon + label) tiap menu, dipakai ulang oleh Beranda untuk
// tombol "Lanjutkan terakhir dibuka".
