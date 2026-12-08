/* =========================================================================
   PEMBANTU TEMPLATE EXCEL RDM (dipakai halaman "Isi Template RDM", template-rdm.js)
   - Daftar materi per TP (disimpan di DB.materiTPJson)
   - Pembaca/penulis XLSX lewat XML (JSZip): hanya sel yang diisi yang berubah,
     bagian lain file tidak disentuh.
   Fitur "Isi Template Excel" lama di halaman Rapor sudah digabung ke halaman RDM.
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
// Mengikuti pilihan Kelas & Mapel di halaman Isi Template RDM (rdmKelas, rdmMapel)
function renderMateriTP_(paksa){
  const list = document.getElementById('mtList');
  if(!list) return;
  if(paksa!==true && document.activeElement && list.contains(document.activeElement)) return;   // jangan ganggu yang sedang mengetik
  const selK = document.getElementById('rdmKelas'), selM = document.getElementById('rdmMapel');
  const kelasObj = selK && getKelasObj(selK.value), mapel = selM && selM.value;
  const judul = document.getElementById('mtJudul');
  if(!kelasObj || !mapel){ _mtKunci_ = null; if(judul) judul.textContent = ''; list.innerHTML = '<div class="empty-note">Pilih kelas dan mapel.</div>'; return; }
  _mtKunci_ = {kelompok: kelasObj.kelompok, mapel};
  if(judul) judul.textContent = mapel + ' · tingkat ' + kelasObj.kelompok;
  const arr = materiTPGet_(mapel, kelasObj.kelompok);

  list.innerHTML = Array.from({length: TPL_MAKS_TP}, (_,i)=>
    `<div class="field" style="margin-bottom:6px;"><label>TP ${i+1}</label><input type="text" class="mt-in" data-i="${i}" maxlength="300" value="${escapeHtml(arr[i]||'')}" placeholder="Materi / KD singkat untuk TP ${i+1}"></div>`).join('');
}
// Simpan memakai kunci (kelompok+mapel) yang tampil saat daftar digambar, jadi aman walau pilihan baru saja diganti
function materiTPSimpanLangsung_(){
  if(!_mtKunci_) return;
  const arr = Array.from({length: TPL_MAKS_TP}, ()=> '');
  document.querySelectorAll('#mtList .mt-in').forEach(el=>{ arr[parseInt(el.getAttribute('data-i'),10)] = el.value; });
  materiTPSimpan_(_mtKunci_.mapel, _mtKunci_.kelompok, arr);
}
function materiTPPasang_(){
  const list = document.getElementById('mtList');
  if(list) list.addEventListener('input', debounce_(materiTPSimpanLangsung_, 400));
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
  // KKTP: sel isian yang tampak di template bisa C5 (kolom B tersembunyi). Bila B5 kosong, pakai C5.
  if(String(peta['B5']===undefined ? '' : peta['B5']).trim()==='' && String(peta['C5']===undefined ? '' : peta['C5']).trim()!=='') peta['B5'] = peta['C5'];
  return peta;
}
// Ganti isi satu sel; atribut gaya (s=...) dipertahankan. tipe 's' = teks bersama (val = indeks), selain itu angka.
function tplIsiSelMentah_(xml, ref, val, tipe){
  const re = new RegExp('<c r="' + ref + '"((?:\\s+[\\w:]+="[^"]*")*)\\s*(?:/>|>[\\s\\S]*?</c>)');
  let ketemu = false;
  const out = xml.replace(re, (m, attrs)=>{
    ketemu = true; attrs = attrs.replace(/\s+t="[^"]*"/, '');
    return '<c r="' + ref + '"' + attrs + (tipe==='s' ? ' t="s"' : '') + '><v>' + val + '</v></c>';
  });
  return ketemu ? out : null;
}
function tplIsiSel_(xml, ref, val, tipe){
  const out = tplIsiSelMentah_(xml, ref, val, tipe);
  if(out===null) return null;
  // KKTP (B5): bila B5 dan C5 TIDAK digabung, sel isian yang tampak adalah C5 (kolom B tersembunyi),
  // jadi C5 ikut diisi. Bila digabung (B5:C5 dst.), cukup B5.
  if(ref==='B5' && !/<mergeCell\s+ref="B5:[C-Z]+5"/.test(out)){
    const dua = tplIsiSelMentah_(out, 'C5', val, tipe);
    if(dua!==null) return dua;
  }
  return out;
}
function tplUnduh_(blob, nama){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nama;
  document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
