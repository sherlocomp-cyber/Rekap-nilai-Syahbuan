/* =========================================================================
   ISI TEMPLATE EXCEL (SAS & SUMATIF) dari data Rapor Ringkas
   File .xlsx diedit langsung di XML-nya (JSZip). Yang diubah hanya:
   kolom Nilai (F7 dst), kotak Materi (B3) & KKTP (B5) di sheet SUM, serta
   daftar teks bersama (ditambah di akhir). Bagian lain tidak disentuh.
   ========================================================================= */
const TPL_MAKS_TP = 15;

/* ---------- Daftar materi per TP (disimpan di DB.materiTPJson) ---------- */
function materiTPAll_(){
  try{ const o = DB.materiTPJson ? JSON.parse(DB.materiTPJson) : {}; return (o && typeof o==='object' && !Array.isArray(o)) ? o : {}; }
  catch(e){ return {}; }
}
// Daftar materi dipakai bersama oleh semua kelas paralel satu tingkat (mis. 4A & 4B), per mapel.
// Kunci: "mapel||kelompok". Daftar lama yang sempat tersimpan per kelas tetap terbaca & dipindahkan saat disimpan.
function materiTPGet_(mapel, kelompok){
  const o = materiTPAll_();
  let a = o[mapel + '||' + kelompok];
  if(!Array.isArray(a)){
    const ids = (DB.kelasList||[]).filter(k=> String(k.kelompok)===String(kelompok)).map(k=>k.id);
    for(const id of ids){ if(Array.isArray(o[mapel + '||' + id])){ a = o[mapel + '||' + id]; break; } }
  }
  return Array.isArray(a) ? a.map(x=> String(x||'')) : [];
}
function materiTPSimpan_(mapel, kelompok, arr){
  const o = materiTPAll_();
  const a = arr.map(x=> String(x||'').trim());
  while(a.length && !a[a.length-1]) a.pop();
  (DB.kelasList||[]).filter(k=> String(k.kelompok)===String(kelompok)).forEach(k=>{ delete o[mapel + '||' + k.id]; });
  if(a.length) o[mapel + '||' + kelompok] = a; else delete o[mapel + '||' + kelompok];
  DB.materiTPJson = JSON.stringify(o);
  saveDB();
}
let _mtKunci_ = null;   // {kelompok, mapel} yang sedang tampil di daftar materi
function renderMateriTP_(paksa){
  const list = document.getElementById('mtList');
  if(!list) return;
  if(paksa!==true && document.activeElement && list.contains(document.activeElement)) return;   // jangan ganggu yang sedang mengetik
  const selK = document.getElementById('mtKelas'), selM = document.getElementById('mtMapel');
  fillKelasSelect(selK); fillMapelSelect(selM);
  const kelasObj = getKelasObj(selK.value);
  if(!kelasObj || !selM.value){ _mtKunci_ = null; list.innerHTML = '<div class="empty-note">Pilih kelas dan mapel.</div>'; return; }
  _mtKunci_ = {kelompok: kelasObj.kelompok, mapel: selM.value};
  const arr = materiTPGet_(selM.value, kelasObj.kelompok);
  list.innerHTML = Array.from({length: TPL_MAKS_TP}, (_,i)=>
    `<div class="field" style="margin-bottom:6px;"><label>TP ${i+1}</label><input type="text" class="mt-in" data-i="${i}" maxlength="300" value="${escapeHtml(arr[i]||'')}" placeholder="Materi / KD singkat untuk TP ${i+1}"></div>`).join('');
}

/* ---------- Pembantu baca/tulis XLSX ---------- */
function tplRomawi_(s){
  const m = {I:1,V:5,X:10}; let t = 0; s = String(s).toUpperCase();
  for(let i=0;i<s.length;i++){ const a=m[s[i]], b=m[s[i+1]]; if(!a) return null; t += (b && b>a) ? -a : a; }
  return t;
}
function tplNormKelas_(s){   // 'IV.A' -> '4A', '4A' -> '4A'
  s = String(s||'').toUpperCase().replace(/[\s.\-_]/g,'');
  const m = s.match(/^([IVX]+)(.*)$/);
  if(m){ const n = tplRomawi_(m[1]); if(n) return String(n) + m[2]; }
  return s;
}
function tplNorm_(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g,''); }
function tplPathSheet_(target){ return target.charAt(0)==='/' ? target.slice(1) : 'xl/' + target; }
function tplParse_(xml){ return new DOMParser().parseFromString(xml, 'application/xml'); }
function tplEsc_(t){ return String(t).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
async function tplDaftarSheet_(zip){
  const wb = tplParse_(await zip.file('xl/workbook.xml').async('string'));
  const rels = tplParse_(await zip.file('xl/_rels/workbook.xml.rels').async('string'));
  const tgt = {};
  [...rels.getElementsByTagName('Relationship')].forEach(r=>{ tgt[r.getAttribute('Id')] = r.getAttribute('Target'); });
  return [...wb.getElementsByTagName('sheet')].map(s=>{
    const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
    return {nama: s.getAttribute('name'), path: tgt[rid] ? tplPathSheet_(tgt[rid]) : null};
  }).filter(s=> s.path);
}
async function tplSharedStrings_(zip){
  const f = zip.file('xl/sharedStrings.xml');
  if(!f) return [];
  const d = tplParse_(await f.async('string'));
  return [...d.getElementsByTagName('si')].map(si=> [...si.getElementsByTagName('t')].map(t=>t.textContent).join(''));
}
// Peta sel -> teks (hanya untuk dibaca; XML aslinya tidak ditulis ulang dari DOM)
function tplPetaSel_(xml, ss){
  const d = tplParse_(xml), peta = {};
  [...d.getElementsByTagName('c')].forEach(c=>{
    const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0];
    let val = '';
    if(t==='s' && v) val = ss[parseInt(v.textContent,10)] || '';
    else if(t==='inlineStr') val = [...c.getElementsByTagName('t')].map(x=>x.textContent).join('');
    else if(v) val = v.textContent;
    peta[c.getAttribute('r')] = val;
  });
  return peta;
}
// Ganti isi satu sel; atribut gaya (s=...) dipertahankan. tipe 's' = teks bersama (val = indeks), selain itu angka.
function tplIsiSel_(xml, ref, val, tipe){
  const re = new RegExp('<c r="' + ref + '"((?:\\s+[\\w:]+="[^"]*")*)\\s*(?:/>|>[\\s\\S]*?</c>)');
  let ketemu = false;
  const out = xml.replace(re, (m, attrs)=>{
    ketemu = true; attrs = attrs.replace(/\s+t="[^"]*"/, '');
    return '<c r="' + ref + '"' + attrs + (tipe==='s' ? ' t="s"' : '') + '><v>' + val + '</v></c>';
  });
  return ketemu ? out : null;
}
function tplUnduh_(blob, nama){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nama;
  document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
function tplNilaiTP_(h, i, sumber){
  const arr = sumber==='harian' ? [h.vH[i]] : sumber==='otomatis' ? [h.vO[i]] : [h.vH[i], h.vO[i]];
  const v = arr.filter(x=> x!==null && x!==undefined && isFinite(x));
  return v.length ? v.reduce((p,q)=>p+q,0)/v.length : null;
}
// "3-5, 8" -> Set{3,4,5,8}; kosong -> {set:null} (= semua)
function tplParseDaftarNo_(teks){
  teks = String(teks||'').replace(/\s*[-–]\s*/g,'-').trim();
  if(!teks) return {set:null};
  const set = new Set();
  for(const bag of teks.split(/[,;\s]+/).filter(Boolean)){
    const m = bag.match(/^(\d+)(?:-(\d+))?$/);
    if(!m) return {galat: `"${bag}" tidak dikenali (contoh yang benar: 3-5 atau 3,4,7)`};
    let a = parseInt(m[1],10), b = m[2] ? parseInt(m[2],10) : a;
    if(a>b){ const t=a; a=b; b=t; }
    if(b>99) return {galat: `nomor "${bag}" terlalu besar`};
    for(let i=a;i<=b;i++) set.add(i);
  }
  return {set};
}

/* ---------- Proses satu file template ---------- */
async function tplProsesFile_(file, opsi){
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const sheets = await tplDaftarSheet_(zip);
  const ss = await tplSharedStrings_(zip);
  const adaSS = !!zip.file('xl/sharedStrings.xml');
  const kerja = [];
  for(const sh of sheets){
    const mSas = /^SAS\b/i.test(sh.nama), mSum = sh.nama.match(/^SUM\s*(\d+)/i);
    if(!mSas && !mSum) continue;
    const xml = await zip.file(sh.path).async('string');
    kerja.push({sh, jenis: mSas ? 'sas' : 'sum', n: mSum ? parseInt(mSum[1],10) : 0, xml, peta: tplPetaSel_(xml, ss)});
  }
  if(!kerja.length) return {galat: 'tidak ada sheet SAS/SUM'};
  const e2 = String(kerja[0].peta['E2']||'').trim();
  const bagi = e2.split('/');
  const kelasTeks = (bagi[0]||'').trim(), mapelTeks = bagi.slice(1).join('/').trim();
  const kk = tplNormKelas_(kelasTeks);
  const kelasObj = DB.kelasList.find(k=> tplNormKelas_(k.nama)===kk || tplNormKelas_(k.id)===kk);
  if(!kelasObj) return {galat: `kelas "${kelasTeks}" (sel E2: "${e2}") tidak ada di aplikasi`};
  const mapel = DB.mapelList.find(m=> tplNorm_(m)===tplNorm_(mapelTeks));
  if(!mapel) return {galat: `mapel "${mapelTeks}" (sel E2: "${e2}") tidak ada di daftar mapel aplikasi`};

  const baris = [];
  const isiMateri = opsi.isiMateri && adaSS, isiNama = opsi.isiNama && adaSS;
  if((opsi.isiMateri || opsi.isiNama) && !adaSS) baris.push('Nama, Materi & KKTP tidak diisi: file tidak punya daftar teks bersama');
  const materiArr = isiMateri ? materiTPGet_(mapel, kelasObj.kelompok) : [];

  // Tentukan sheet mana yang diisi / dilewati
  kerja.forEach(k=>{
    const sudah = Object.keys(k.peta).some(ref=>{
      const m = ref.match(/^F(\d+)$/); return m && parseInt(m[1],10)>=7 && String(k.peta[ref]).trim()!=='';
    });
    k.lewat = null;
    if(k.jenis==='sas'){ if(!opsi.isiSAS) k.lewat = 'tidak dipilih'; }
    else if(opsi.sumSet && !opsi.sumSet.has(k.n)) k.lewat = 'tidak dipilih';
    if(!k.lewat && opsi.lewati && sudah) k.lewat = 'nilainya sudah terisi';
  });
  const urut = kerja.filter(k=> k.jenis==='sum' && !k.lewat).map(k=>k.n).sort((a,b)=>a-b);
  kerja.forEach(k=>{ if(k.jenis==='sum') k.tpNo = opsi.nomor==='urut' ? urut.indexOf(k.n)+1 : k.n; });

  const cfgAll = raporKonfig_();
  const c0 = cfgMapel_(cfgAll, mapel);
  const c = Object.assign({}, c0, {tpHarian: Object.assign({}, c0.tpHarian, {tampil:true}), tpOto: Object.assign({}, c0.tpOto, {tampil:true})});
  const info = infoTPMapel_(c, mapel, kelasObj);
  const jmlTP = Math.max(info.hH.length, info.hO.length);
  const siswaApp = getSiswaList(kelasObj.id).map(s=>s.nama);
  const cache = {};
  const dataSiswa = (nama)=> cache[nama] || (cache[nama] = hitungRaporSiswaMapel_(c, mapel, kelasObj, nama, info));
  const bulat = v=> opsi.bulat ? Math.round(v) : bulat2_(v);

  // Teks baru untuk Materi/KKTP ditambahkan ke daftar teks bersama (di akhir, tanpa mengubah yang lama)
  const idxBaru = new Map(), teksBaru = []; let refBaru = 0;
  const tambahSS = (teks)=>{
    if(!idxBaru.has(teks)){ idxBaru.set(teks, ss.length + teksBaru.length); teksBaru.push(teks); }
    refBaru++; return idxBaru.get(teks);
  };

  const tidakCocok = new Set();
  for(const k of kerja){
    if(k.lewat){ baris.push(`${k.sh.nama}: dilewati (${k.lewat})`); continue; }
    let xml = k.xml, terisi = 0, jmlSiswa = 0, sheetTidakCocok = 0;
    const sumberK = (k.jenis==='sum' && opsi.srcPer && opsi.srcPer[k.n]) || opsi.sumber;
    const jmlSrc = sumberK==='harian' ? info.hH.length : sumberK==='otomatis' ? info.hO.length : jmlTP;
    const kosongTP = k.jenis==='sum' && k.tpNo > jmlSrc;
    for(const ref of Object.keys(k.peta)){
      const mr = ref.match(/^E(\d+)$/);
      if(!mr) continue;
      const r = parseInt(mr[1],10);
      if(r < 7) continue;
      const namaTpl = String(k.peta[ref]||'').trim();
      if(!namaTpl) continue;
      jmlSiswa++;
      const namaApp = siswaApp.find(n=> tplNorm_(n)===tplNorm_(namaTpl));
      if(!namaApp){ tidakCocok.add(namaTpl); sheetTidakCocok++; continue; }
      if(kosongTP) continue;
      const h = dataSiswa(namaApp);
      const v = k.jenis==='sas' ? h.ujian : tplNilaiTP_(h, k.tpNo-1, sumberK);
      if(v===null || v===undefined || !isFinite(v)) continue;
      const baru = tplIsiSel_(xml, 'F'+r, bulat(v));
      if(baru===null){ baris.push(`Sel F${r} tidak ditemukan di ${k.sh.nama}`); continue; }
      xml = baru; terisi++;
    }
    const materiSheet = (k.jenis==='sum' && isiMateri) ? String(materiArr[k.tpNo-1]||'').trim() : '';
    if(terisi===0 && !materiSheet){   // tidak ada yang bisa diisi: sheet dibiarkan persis seperti aslinya
      baris.push(`${k.sh.nama}${k.jenis==='sum' ? ` (TP ${k.tpNo})` : ''}: dilewati (belum ada nilai${k.jenis==='sum' ? ' maupun materi' : ''} untuk diisi)`);
      continue;
    }
    let ket = `${k.sh.nama}`;
    if(k.jenis==='sum' && opsi.nomor==='urut') ket += ` (TP ${k.tpNo})`;
    ket += `: ${terisi}/${jmlSiswa} terisi`;
    if(k.jenis==='sum') ket += ' · sumber ' + (sumberK==='harian' ? 'nilai harian' : sumberK==='otomatis' ? 'otomatis' : 'harian+otomatis');
    if(kosongTP) ket += ` (TP ke-${k.tpNo} belum ada di aplikasi)`;
    else if(terisi===0) ket += ' (belum ada nilai untuk ini di aplikasi)';
    else if(terisi + sheetTidakCocok < jmlSiswa) ket += ' (sebagian nilai belum ada)';
    if(k.jenis==='sum' && isiNama){
      const x = tplIsiSel_(xml, 'B2', tambahSS('SUM ' + k.n), 's');
      if(x){ xml = x; ket += ` · nama "SUM ${k.n}" diisi`; }
    }
    if(k.jenis==='sum' && isiMateri){
      const materi = materiSheet;
      const ada = [];
      if(materi){ const x = tplIsiSel_(xml, 'B3', tambahSS(materi), 's'); if(x){ xml = x; ada.push('materi'); } }
      if(opsi.kktp){ const x = tplIsiSel_(xml, 'B5', tambahSS(opsi.kktp), 's'); if(x){ xml = x; ada.push('KKTP ' + opsi.kktp); } }
      if(ada.length) ket += ' · ' + ada.join(' & ') + ' diisi';
      if(!materi) ket += ` · materi TP ${k.tpNo} belum diisi di daftar`;
    }
    zip.file(k.sh.path, xml, {createFolders:false});
    baris.push(ket);
  }
  if(teksBaru.length){
    let sx = await zip.file('xl/sharedStrings.xml').async('string');
    sx = sx.replace('</sst>', teksBaru.map(t=> `<si><t xml:space="preserve">${tplEsc_(t)}</t></si>`).join('') + '</sst>');
    sx = sx.replace(/uniqueCount="(\d+)"/, (m,n)=> `uniqueCount="${parseInt(n,10)+teksBaru.length}"`);
    sx = sx.replace(/(<sst[^>]*?\scount=")(\d+)"/, (m,a,n)=> a + (parseInt(n,10)+refBaru) + '"');
    zip.file('xl/sharedStrings.xml', sx, {createFolders:false});
  }
  if(tidakCocok.size) baris.push('⚠️ Nama di template yang tidak cocok dengan data aplikasi (tidak diisi): ' + [...tidakCocok].join('; '));
  const blob = await zip.generateAsync({type:'blob', compression:'DEFLATE', mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  return {blob, baris, kelas: kelasObj.nama, mapel};
}

/* ---------- Tombol & pengaturan ---------- */
const TPL_OPSI_IDS_ = ['isiTplSumber','isiTplBulat','isiTplSum','isiTplSAS','isiTplLewati','isiTplNomor','isiTplNama','isiTplMateri','isiTplKKTP'];
function tplSimpanOpsi_(){
  TPL_OPSI_IDS_.forEach(id=>{ const el = document.getElementById(id); lsSet_('isiTpl_'+id, el.type==='checkbox' ? (el.checked?'1':'0') : el.value); });
}
function tplMuatOpsi_(){
  TPL_OPSI_IDS_.forEach(id=>{
    const el = document.getElementById(id), v = lsGet_('isiTpl_'+id);
    if(v===null || v===undefined) return;
    if(el.type==='checkbox') el.checked = v==='1'; else el.value = v;
  });
}
async function tplJalankan_(){
  const inp = document.getElementById('isiTplFile');
  const lap = document.getElementById('isiTplLaporan');
  const btn = document.getElementById('btnIsiTpl');
  const files = [...(inp.files||[])];
  if(!files.length){ showToast('Pilih file template Excel dulu.'); return; }
  const daftar = tplParseDaftarNo_(document.getElementById('isiTplSum').value);
  if(daftar.galat){ showToast('Sheet SUM: ' + daftar.galat); return; }
  const opsi = {
    sumber: document.getElementById('isiTplSumber').value,
    srcPer: (()=>{ const o = {}; for(let i=1;i<=TPL_MAKS_TP;i++){ const v = document.getElementById('isiTplSrc'+i).value; if(v) o[i] = v; } return o; })(),
    bulat: document.getElementById('isiTplBulat').value==='1',
    sumSet: daftar.set,
    isiSAS: document.getElementById('isiTplSAS').checked,
    lewati: document.getElementById('isiTplLewati').checked,
    nomor: document.getElementById('isiTplNomor').value,
    isiNama: document.getElementById('isiTplNama').checked,
    isiMateri: document.getElementById('isiTplMateri').checked,
    kktp: document.getElementById('isiTplKKTP').value.trim()
  };
  tplSimpanOpsi_();
  btn.disabled = true; lap.innerHTML = 'Memproses…';
  try{
    await muatPustaka_('jszip');
    _raporTPDibuat_ = false;
    const hasil = [], html = [];
    for(const f of files){
      try{
        const r = await tplProsesFile_(f, opsi);
        if(r.galat){ html.push(`<div class="bad"><strong>${escapeHtml(f.name)}</strong> — dilewati: ${escapeHtml(r.galat)}</div>`); continue; }
        hasil.push({nama: f.name, blob: r.blob});
        html.push(`<div class="ok"><strong>${escapeHtml(f.name)}</strong> — kelas ${escapeHtml(r.kelas)}, ${escapeHtml(r.mapel)}</div><ul style="margin:4px 0 10px 18px;">${r.baris.map(b=>`<li>${escapeHtml(b)}</li>`).join('')}</ul>`);
      }catch(e){
        logWarn_('Isi template gagal:', e);
        html.push(`<div class="bad"><strong>${escapeHtml(f.name)}</strong> — gagal dibaca (bukan file .xlsx yang valid?)</div>`);
      }
    }
    if(_raporTPDibuat_){ _raporTPDibuat_ = false; saveDB(); }
    lap.innerHTML = html.join('');
    if(!hasil.length){ showToast('Tidak ada file yang berhasil diisi.'); return; }
    if(hasil.length===1){ tplUnduh_(hasil[0].blob, hasil[0].nama); }
    else{
      const z = new JSZip(), pakai = {};
      hasil.forEach(h=>{ let n = h.nama; if(pakai[n]){ n = n.replace(/(\.xlsx)?$/i, '_' + pakai[n] + '.xlsx'); } pakai[h.nama] = (pakai[h.nama]||0)+1; z.file(n, h.blob, {createFolders:false}); });
      tplUnduh_(await z.generateAsync({type:'blob'}), 'Template_Terisi.zip');
    }
    showToast('Selesai. File terunduh.');
  }catch(e){
    logWarn_('Isi template gagal:', e);
    lap.innerHTML = '<div class="bad">Gagal memuat pustaka atau memproses file. Cek internet lalu coba lagi.</div>';
  }finally{ btn.disabled = false; }
}
(function(){
  const sel = document.getElementById('isiTplSrcList');
  sel.innerHTML = Array.from({length: TPL_MAKS_TP}, (_,i)=>
    `<div class="field" style="margin-bottom:6px;"><label>SUM ${i+1}</label><select id="isiTplSrc${i+1}"><option value="">Ikuti bawaan</option><option value="harian">Nilai harian</option><option value="otomatis">Otomatis</option><option value="keduanya">Keduanya (dirata-rata)</option></select></div>`).join('');
  for(let i=1;i<=TPL_MAKS_TP;i++) TPL_OPSI_IDS_.push('isiTplSrc'+i);
  tplMuatOpsi_();
  document.getElementById('btnIsiTpl').addEventListener('click', tplJalankan_);
  // Simpan memakai kunci (kelas+mapel) yang tampil saat daftar digambar, jadi aman walau pilihan kelas/mapel baru saja diganti
  const simpanMateriLangsung = ()=>{
    if(!_mtKunci_) return;
    const arr = Array.from({length: TPL_MAKS_TP}, ()=> '');
    document.querySelectorAll('#mtList .mt-in').forEach(el=>{ arr[parseInt(el.getAttribute('data-i'),10)] = el.value; });
    materiTPSimpan_(_mtKunci_.mapel, _mtKunci_.kelompok, arr);
  };
  const simpanMateri = debounce_(simpanMateriLangsung, 400);
  document.getElementById('mtList').addEventListener('input', simpanMateri);
  const gantiPilihan = ()=>{ simpanMateriLangsung(); renderMateriTP_(true); };
  document.getElementById('mtKelas').addEventListener('change', gantiPilihan);
  document.getElementById('mtMapel').addEventListener('change', gantiPilihan);
})();

