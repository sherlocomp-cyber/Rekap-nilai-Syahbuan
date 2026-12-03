function currentPageId(){
  const active = document.querySelector('#tabNav button.active');
  return active ? active.dataset.page : 'pengaturan';
}

// Snackbar "Urungkan" untuk aksi hapus (8 detik). Hanya satu aktif; yang baru menggantikan yang lama.
const UNDO_MS = 8000;
let undoTimer_ = null;
function tutupUndo_(){
  clearTimeout(undoTimer_); undoTimer_ = null;
  const el = document.getElementById('undoBar');
  if(el) el.classList.remove('show');
}
function tawarkanUndo_(pesan, aksiUrungkan){
  let el = document.getElementById('undoBar');
  if(!el){
    el = document.createElement('div');
    el.id = 'undoBar'; el.className = 'undo-bar';
    el.setAttribute('role','status'); el.setAttribute('aria-live','polite');
    el.innerHTML = '<span class="undo-msg"></span><button type="button" class="undo-btn">Urungkan</button>';
    document.body.appendChild(el);
    el.querySelector('.undo-btn').addEventListener('click', ()=>{
      const fn = el._aksi; el._aksi = null; tutupUndo_();
      if(typeof fn !== 'function') return;
      try{ fn(); }catch(e){ logWarn_('Gagal mengurungkan:', e); showToast('Gagal mengurungkan.'); }
    });
  }
  el.querySelector('.undo-msg').textContent = pesan;
  el._aksi = aksiUrungkan;
  el.classList.add('show');
  clearTimeout(undoTimer_);
  undoTimer_ = setTimeout(()=>{ el._aksi = null; tutupUndo_(); }, UNDO_MS);
}

function showToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(showToast._h);
  showToast._h = setTimeout(()=> t.classList.remove('show'), 2200);
}

// ---------------------------------------------------------------------
// MODAL KONFIRMASI/INFO KUSTOM — pengganti confirm()/alert() bawaan
// browser, supaya tampilannya konsisten dengan desain aplikasi (ikut tema
// gelap/terang, tombol bergaya sama seperti tombol lain di app) dan tidak
// memutus alur di HP dengan kotak dialog sistem yang polos. Dipakai lewat
// confirmDialog(pesan) / alertDialog(pesan) yang MENGEMBALIKAN PROMISE —
// pemanggilnya harus 'await' hasilnya (fungsi pemanggil jadi async).
function showModal_(message, buttons){
  return new Promise(resolve=>{
    const overlay = document.getElementById('modalOverlay');
    const msgEl = document.getElementById('modalMsg');
    const actionsEl = document.getElementById('modalActions');
    msgEl.textContent = message;
    actionsEl.innerHTML = '';
    let selesai = false;
    function selesaikan(v){
      if(selesai) return; // jaga-jaga dari klik ganda / Escape setelah tombol ditekan
      selesai = true;
      overlay.classList.remove('show');
      document.removeEventListener('keydown', onKey);
      overlay.onclick = null;
      resolve(v);
    }
    // Tombol PALING KIRI dianggap tindakan "batal/tutup" — dipakai juga
    // kalau pengguna menekan Escape atau mengetuk area gelap di luar kotak.
    function onKey(e){ if(e.key==='Escape') selesaikan(buttons[0].value); }
    buttons.forEach(b=>{
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn' + (b.variant ? ' '+b.variant : '');
      btn.textContent = b.label;
      btn.addEventListener('click', ()=> selesaikan(b.value));
      actionsEl.appendChild(btn);
    });
    overlay.onclick = (e)=>{ if(e.target===overlay) selesaikan(buttons[0].value); };
    document.addEventListener('keydown', onKey);
    overlay.classList.add('show');
    setTimeout(()=>{
      const tombol = actionsEl.querySelectorAll('button');
      if(tombol.length) tombol[tombol.length-1].focus(); // fokus ke tombol utama (paling kanan) untuk keyboard/aksesibilitas
    }, 30);
  });
}
// Pengganti confirm(pesan) — kembalikan Promise<boolean>. Tambahkan
// {danger:true} untuk tindakan yang merusak/tidak bisa dibatalkan (mis.
// hapus data), supaya tombol konfirmasinya berwarna merah seperti tombol
// "danger" lain di aplikasi ini, bukan hijau seperti tindakan biasa.
function confirmDialog(message, opts){
  opts = opts || {};
  return showModal_(message, [
    {label: opts.cancelLabel || 'Batal', variant: 'secondary', value: false},
    {label: opts.confirmLabel || 'OK', variant: opts.danger ? 'danger' : '', value: true}
  ]);
}
// Pengganti alert(pesan) — kembalikan Promise yang selesai begitu pengguna
// menutup modalnya (boleh tidak di-'await' kalau pemanggilnya tidak perlu
// menunggu, sama seperti alert() aslinya sering dipakai sekadar memberi tahu).
function alertDialog(message){
  return showModal_(message, [{label:'OK', variant:'', value:true}]);
}

