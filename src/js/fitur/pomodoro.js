/* =========================================================================
   POMODORO TIMER
   Satu mesin timer global (bukan timer terpisah-terpisah) yang tampilannya
   dipasang ulang di beberapa tempat: atas Kunci Jawaban (halaman UTS/STS)
   dan bawah Input Nilai Harian —
   supaya guru bisa mulai timer dari halaman manapun dan tetap berjalan
   walau pindah tab/menu, bahkan tetap lanjut (catch-up) kalau halaman
   sempat ditutup lalu dibuka lagi. Ada bunyi ticking halus tiap detik
   selama mode Fokus (bisa dimatikan lewat tombol Ticking di widget).
   ========================================================================= */
const POMO_STORAGE_KEY = 'pomodoroState_v1';
const POMO_MOUNTS = [['uts','UTS'],['harian','HARIAN']];
const POMO_MODE_LABEL = {fokus:'Fokus', pendek:'Istirahat Pendek', panjang:'Istirahat Panjang'};
const POMO_MODE_WARNA = {fokus:'var(--hijau)', pendek:'var(--accent)', panjang:'var(--biru)'};

function pomoDefaultSettings(){ return {fokus:25, pendek:5, panjang:15, siklus:4}; }

function pomoLoadState(){
  let st = null;
  try{ st = JSON.parse(localStorage.getItem(POMO_STORAGE_KEY) || 'null'); }catch(e){ st = null; }
  const def = pomoDefaultSettings();
  if(!st || typeof st !== 'object') st = {};
  st.settings = Object.assign(def, (st.settings && typeof st.settings==='object') ? st.settings : {});
  if(st.mode !== 'fokus' && st.mode !== 'pendek' && st.mode !== 'panjang') st.mode = 'fokus';
  if(!Number.isFinite(st.cycle) || st.cycle < 0) st.cycle = 0;
  if(!Number.isFinite(st.secondsLeft) || st.secondsLeft < 0) st.secondsLeft = st.settings.fokus*60;
  st.running = !!st.running;
  st.muted = !!st.muted;
  if(!Number.isFinite(st.lastTick)) st.lastTick = null;
  return st;
}
let POMO = pomoLoadState();
let pomoIntervalId = null;

function pomoSaveState(){ try{ localStorage.setItem(POMO_STORAGE_KEY, JSON.stringify(POMO)); }catch(e){} }
function pomoDurasiMode(mode){
  const s = POMO.settings;
  if(mode==='pendek') return s.pendek*60;
  if(mode==='panjang') return s.panjang*60;
  return s.fokus*60;
}
function pomoFmt(sec){
  sec = Math.max(0, Math.round(sec));
  return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
}
function pomoNextMode(){
  if(POMO.mode === 'fokus'){
    const cyc = POMO.cycle + 1;
    POMO.mode = (cyc % POMO.settings.siklus === 0) ? 'panjang' : 'pendek';
    POMO.cycle = cyc;
  } else {
    POMO.mode = 'fokus';
  }
  POMO.secondsLeft = pomoDurasiMode(POMO.mode);
}
function pomoBeep(){
  try{
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    [0,0.2].forEach((delay,i)=>{
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = i===0 ? 880 : 1174.66;
      o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime+delay);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime+delay+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime+delay+0.32);
      o.start(ctx.currentTime+delay); o.stop(ctx.currentTime+delay+0.35);
    });
  }catch(e){ /* audio tidak tersedia — abaikan saja, timer tetap jalan */ }
}
function pomoTickSound(){
  // Bunyi "tik" halus tiap detik, hanya dipakai saat mode Fokus & tidak di-mute.
  try{
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = 1000;
    o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.00001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime+0.002);
    g.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime+0.03);
    o.start(ctx.currentTime); o.stop(ctx.currentTime+0.035);
  }catch(e){ /* audio tidak tersedia — abaikan saja, timer tetap jalan */ }
}
function pomoCatchUp(){
  // Kalau timer sedang berjalan saat halaman ditutup, hitung ulang sisa
  // waktu berdasarkan selisih waktu nyata sejak tik terakhir, termasuk
  // melompati beberapa sesi kalau memang sudah lama berlalu.
  if(!POMO.running || !POMO.lastTick){ POMO.lastTick = Date.now(); return; }
  let elapsed = Math.floor((Date.now() - POMO.lastTick)/1000);
  let guard = 0;
  while(elapsed > 0 && guard < 2000){
    guard++;
    if(elapsed >= POMO.secondsLeft){ elapsed -= POMO.secondsLeft; pomoNextMode(); }
    else { POMO.secondsLeft -= elapsed; elapsed = 0; }
  }
  POMO.lastTick = Date.now();
}
function pomoWidgetHTML(sfx){
  return `<div class="card pomo-card">
    <h2>⏱️ Pomodoro Belajar/Mengajar</h2>
    <div class="sub">Atur waktu fokus &amp; istirahat, mis. untuk sesi STS atau saat mengisi Nilai Harian. Timer ini sama di semua menu &amp; tetap berjalan walau berpindah tab. Bunyi ticking halus akan terdengar tiap detik selama mode Fokus (bisa dimatikan lewat tombol Ticking).</div>
    <div class="pomo-ring-wrap">
      <div class="pomo-ring" id="pomoRing_${sfx}">
        <div class="pomo-ring-inner">
          <div class="pomo-time" id="pomoTime_${sfx}">25:00</div>
          <div class="pomo-mode" id="pomoModeTxt_${sfx}">Fokus</div>
        </div>
      </div>
    </div>
    <div class="pomo-cycles" id="pomoCycles_${sfx}">Siklus 0/4</div>
    <div class="btn-row" style="justify-content:center;margin-top:10px;">
      <button class="btn" id="pomoStart_${sfx}">▶️ Mulai</button>
      <button class="btn secondary" id="pomoPause_${sfx}" style="display:none;">⏸️ Jeda</button>
      <button class="btn secondary" id="pomoSkip_${sfx}">⏭️ Lewati</button>
      <button class="btn danger" id="pomoReset_${sfx}">Reset</button>
      <button class="btn secondary" id="pomoMute_${sfx}" title="Bunyi ticking saat Fokus">🔊 Ticking</button>
    </div>
    <details class="settings-block" style="margin-top:10px;">
      <summary>⚙️ Atur Durasi</summary>
      <div class="pomo-settings-row" style="margin-top:8px;">
        <div class="field"><label>Fokus (menit)</label><input type="number" min="1" max="120" id="pomoDurFokus_${sfx}"></div>
        <div class="field"><label>Istirahat Pendek (menit)</label><input type="number" min="1" max="60" id="pomoDurPendek_${sfx}"></div>
        <div class="field"><label>Istirahat Panjang (menit)</label><input type="number" min="1" max="60" id="pomoDurPanjang_${sfx}"></div>
        <div class="field"><label>Siklus s/ istirahat panjang</label><input type="number" min="1" max="12" id="pomoDurSiklus_${sfx}"></div>
      </div>
      <div class="btn-row" style="justify-content:center;"><button class="btn secondary" id="pomoSimpanSetting_${sfx}">Simpan Pengaturan</button></div>
    </details>
  </div>`;
}
function pomoRenderAll(){
  const total = pomoDurasiMode(POMO.mode);
  const pct = total>0 ? Math.min(100, Math.max(0, Math.round(100 - (POMO.secondsLeft/total*100)))) : 0;
  const warna = POMO_MODE_WARNA[POMO.mode] || 'var(--hijau)';
  POMO_MOUNTS.forEach(([,sfx])=>{
    const ring = document.getElementById('pomoRing_'+sfx);
    if(!ring) return; // widget belum terpasang di halaman ini (belum sempat dimount)
    if(ring.offsetParent === null) return; // widget di halaman yang sedang tersembunyi: lewati (dirender ulang saat halaman dibuka)
    ring.style.background = `conic-gradient(${warna} ${pct}%, var(--garis) 0)`;
    const timeEl = document.getElementById('pomoTime_'+sfx); if(timeEl) timeEl.textContent = pomoFmt(POMO.secondsLeft);
    const modeEl = document.getElementById('pomoModeTxt_'+sfx); if(modeEl) modeEl.textContent = POMO_MODE_LABEL[POMO.mode] || 'Fokus';
    const cyclesEl = document.getElementById('pomoCycles_'+sfx); if(cyclesEl) cyclesEl.textContent = 'Siklus '+POMO.cycle+'/'+POMO.settings.siklus;
    const btnStart = document.getElementById('pomoStart_'+sfx); if(btnStart) btnStart.style.display = POMO.running ? 'none' : '';
    const btnPause = document.getElementById('pomoPause_'+sfx); if(btnPause) btnPause.style.display = POMO.running ? '' : 'none';
    const btnMute = document.getElementById('pomoMute_'+sfx); if(btnMute) btnMute.textContent = POMO.muted ? '🔇 Ticking' : '🔊 Ticking';
    [['pomoDurFokus_','fokus'],['pomoDurPendek_','pendek'],['pomoDurPanjang_','panjang'],['pomoDurSiklus_','siklus']].forEach(([pre,key])=>{
      const el = document.getElementById(pre+sfx);
      if(el && document.activeElement !== el) el.value = POMO.settings[key];
    });
  });
}
function pomoTick(){
  if(!POMO.running) return;
  POMO.secondsLeft -= 1;
  POMO.lastTick = Date.now();
  let modeBerganti = false;
  if(POMO.secondsLeft <= 0){
    modeBerganti = true;
    pomoBeep();
    const selesai = POMO_MODE_LABEL[POMO.mode];
    pomoNextMode();
    if(typeof showToast==='function') showToast('⏱️ '+selesai+' selesai — waktunya '+POMO_MODE_LABEL[POMO.mode]+'.');
  } else if(POMO.mode === 'fokus' && !POMO.muted){
    // Ticking hanya berbunyi selama mode Fokus, bukan saat istirahat, dan tidak dobel dengan bunyi akhir sesi.
    pomoTickSound();
  }
  // Simpan tiap 5 detik saja (bukan tiap detik); transisi mode tetap tersimpan lewat pomoNextMode.
  if(modeBerganti || POMO.secondsLeft % 5 === 0) pomoSaveState();
  pomoRenderAll();
}
function pomoEnsureInterval(){ if(!pomoIntervalId) pomoIntervalId = setInterval(pomoTick, 1000); }
function pomoStart(){ POMO.running = true; POMO.lastTick = Date.now(); pomoEnsureInterval(); pomoSaveState(); pomoRenderAll(); }
function pomoPause(){ POMO.running = false; pomoSaveState(); pomoRenderAll(); }
function pomoReset(){ POMO.running = false; POMO.mode = 'fokus'; POMO.cycle = 0; POMO.secondsLeft = pomoDurasiMode('fokus'); pomoSaveState(); pomoRenderAll(); }
function pomoSkip(){ pomoNextMode(); pomoSaveState(); pomoRenderAll(); }
function pomoSimpanSetting(sfx){
  const val = (pre, def, min, max)=>{
    const el = document.getElementById(pre+sfx);
    const n = el ? +el.value : NaN;
    return Math.max(min, Math.min(max, Number.isFinite(n) && n>0 ? n : def));
  };
  const def = pomoDefaultSettings();
  POMO.settings = {
    fokus: val('pomoDurFokus_', def.fokus, 1, 120),
    pendek: val('pomoDurPendek_', def.pendek, 1, 60),
    panjang: val('pomoDurPanjang_', def.panjang, 1, 60),
    siklus: val('pomoDurSiklus_', def.siklus, 1, 12)
  };
  if(!POMO.running) POMO.secondsLeft = pomoDurasiMode(POMO.mode);
  pomoSaveState(); pomoRenderAll();
  if(typeof showToast==='function') showToast('Pengaturan pomodoro disimpan.');
}
function pomoMount(){
  POMO_MOUNTS.forEach(([low, sfx])=>{
    const box = document.getElementById('pomoMount-'+low);
    if(!box) return;
    box.innerHTML = pomoWidgetHTML(sfx);
    const on = (id, fn)=>{ const el = document.getElementById(id); if(el) el.addEventListener('click', fn); };
    on('pomoStart_'+sfx, pomoStart);
    on('pomoPause_'+sfx, pomoPause);
    on('pomoSkip_'+sfx, pomoSkip);
    on('pomoSimpanSetting_'+sfx, ()=>pomoSimpanSetting(sfx));
    on('pomoMute_'+sfx, ()=>{ POMO.muted = !POMO.muted; pomoSaveState(); pomoRenderAll(); });
    on('pomoReset_'+sfx, async ()=>{
      if(POMO.running || POMO.cycle>0){
        if(typeof confirmDialog === 'function'){
          if(!(await confirmDialog('Reset timer pomodoro ke awal (Fokus, siklus 0)?', {confirmLabel:'Reset', danger:true}))) return;
        }
      }
      pomoReset();
    });
  });
  pomoRenderAll();
}
pomoCatchUp();
pomoMount();
if(POMO.running) pomoEnsureInterval();

