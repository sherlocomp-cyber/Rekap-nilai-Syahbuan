/* =========================================================================
   SINKRONISASI FIREBASE REALTIME DATABASE
   Konfigurasi (URL, secret & saklar auto-sync) disimpan TERPISAH dari data
   (DB), supaya tidak ikut tertimpa saat data ditarik dari Firebase.
   Cara kerja: memakai Firebase REST API langsung (tanpa SDK), yaitu
   PUT/GET biasa ke "<URL_DATABASE>/rekapNilai.json[?auth=SECRET]".
   ========================================================================= */
const SYNC_KEY = 'appRekapNilaiSekolah_syncConfig';
const FIREBASE_PATH = 'rekapNilai'; // node/key tempat seluruh data DB disimpan di database
let SYNC = loadSyncConfig();
let pushTimer = null;

function loadSyncConfig(){
  try{
    const raw = localStorage.getItem(SYNC_KEY);
    if(raw) return Object.assign({url:'', secret:'', auto:false}, JSON.parse(raw));
  }catch(e){ /* lanjut pakai default di bawah */ }
  // Default aman: URL & secret kosong, sinkron otomatis MATI. Pengguna harus
  // mengisi URL Firebase miliknya sendiri (lihat catatan di dekat DEFAULT_SYNC_URL).
  return {url: DEFAULT_SYNC_URL, secret: '', auto: false};
}
function saveSyncConfig(){ lsSet_(SYNC_KEY, JSON.stringify(SYNC)); }

// Menyusun endpoint REST Firebase dari URL database + node path, dan
// menempelkan ?auth=SECRET kalau kolom Secret diisi pengguna.
function buildFirebaseEndpoint_(extraQuery){
  let base = (SYNC.url || '').trim().replace(/\/+$/, '');
  let endpoint = base + '/' + FIREBASE_PATH + '.json';
  const params = [];
  if(SYNC.secret && SYNC.secret.trim()) params.push('auth=' + encodeURIComponent(SYNC.secret.trim()));
  if(extraQuery) params.push(extraQuery);
  if(params.length) endpoint += '?' + params.join('&');
  return endpoint;
}

function setSyncStatus(msg, type){
  const el = document.getElementById('syncStatus');
  if(!el) return;
  const colors = {ok:'var(--ok-text)', bad:'var(--bad-text)', busy:'var(--warn-text)'};
  el.textContent = msg;
  el.style.color = colors[type] || 'var(--abu)';
  if(type === 'ok') sinkronTerakhir_ = Date.now();
  perbaruiStatusHeader_();
}

function scheduleAutoPush(){
  if(!SYNC.auto || !SYNC.url) return;
  clearTimeout(pushTimer);
  // Tambahan jeda acak (0-1.5 detik) supaya kalau beberapa perangkat
  // mengetik lalu berhenti di waktu yang nyaris sama, PUT-nya tidak
  // dikirim di detik yang PERSIS sama juga (mengurangi risiko tabrakan
  // di WiFi yang lagi padat). Penggabungan data (lihat mergeDeep_) tetap
  // jadi pengaman utama meski tetap terjadi tabrakan.
  const jeda = 2500 + Math.floor(Math.random() * 1500);
  pushTimer = setTimeout(()=> pushToFirebase(true), jeda);
}

// Kalau perangkat sempat offline saat mau sinkron, jangan tunggu polling
// 45 detik berikutnya — langsung coba lagi begitu koneksi internet kembali.
window.addEventListener('online', ()=>{
  if(!SYNC.url) return;
  if(adaPerubahanBelumTerkirim){ pushToFirebase(true); }
  else if(SYNC.auto){ pullFromFirebase(false); }
});

// Koneksi kadang lambat atau jaringan sempat putus sesaat. Coba ulang
// beberapa kali dengan jeda yang makin panjang sebelum benar-benar
// dianggap gagal, supaya tidak terlalu sensitif.
function tunda_(ms){ return new Promise(r=> setTimeout(r, ms)); }
// PENTING: kalau Firebase MENOLAK data yang dikirim (mis. HTTP 400 karena ada
// key/nilai yang tidak valid, atau 401/403 karena Secret/Rules salah), itu
// BUKAN masalah koneksi — mengulang-ulang percobaan tidak akan membantu dan
// hanya menyembunyikan pesan error asli di balik teks generik "gagal
// terhubung". Untuk error 4xx begini, kita BERHENTI langsung (tanpa retry)
// dan bawa pesan asli dari Firebase (res.body) supaya kelihatan penyebabnya.
// Retry hanya dilakukan untuk masalah yang wajar diulang: gagal jaringan
// (fetch melempar exception) atau error server 5xx.
async function fetchDenganRetry_(url, options, maxPercobaan){
  maxPercobaan = maxPercobaan || 4; // ditambah dari 3 → 4 percobaan, membantu di WiFi yang lagi padat/banyak perangkat
  let errorTerakhir;
  for(let percobaan=1; percobaan<=maxPercobaan; percobaan++){
    try{
      const ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      const timer = ctl ? setTimeout(()=> ctl.abort(), FETCH_TIMEOUT_MS) : null;
      let res;
      try{ res = await fetch(url, ctl ? Object.assign({}, options, {signal: ctl.signal}) : options); }
      finally{ if(timer) clearTimeout(timer); }
      if(!res.ok){
        let pesanServer = '';
        try{ pesanServer = (await res.text() || '').trim(); }catch(eBaca){ /* abaikan */ }
        const err = new Error('HTTP ' + res.status + (pesanServer ? ': ' + pesanServer : ''));
        err.httpStatus = res.status;
        err.pesanServer = pesanServer;
        if(res.status >= 400 && res.status < 500){
          // Error dari sisi data/izin (data ditolak, auth salah, dll) — jangan
          // diulang, langsung lempar supaya pesan aslinya sampai ke pengguna.
          throw err;
        }
        throw err; // 5xx / lainnya: tetap dilempar, tapi akan dicoba ulang di bawah
      }
      return res;
    }catch(err){
      errorTerakhir = err;
      // Kalau ini error 4xx (data/izin ditolak), hentikan percobaan sekarang juga.
      if(err && err.httpStatus >= 400 && err.httpStatus < 500) break;
      if(percobaan < maxPercobaan){
        await tunda_(800 * percobaan); // 800ms, lalu 1600ms, dst (backoff)
      }
    }
  }
  throw errorTerakhir;
}

