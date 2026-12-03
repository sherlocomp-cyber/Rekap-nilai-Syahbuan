/* ---------- util ---------- */
function esc(s){ return (typeof escapeHtml==='function') ? escapeHtml(s) : String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function seg(s){ return String(s==null?'':s).replace(/[.#$\[\]\/]/g,'_'); }
function toast(m){ try{ showToast(m); }catch(e){} }
function $(id){ return document.getElementById(id); }
function ensure(){
  if(!DB.koreksi || typeof DB.koreksi!=='object') DB.koreksi = {};
  if(!DB.koreksi.kunci || typeof DB.koreksi.kunci!=='object') DB.koreksi.kunci = {};
  if(!DB.koreksi.jawab || typeof DB.koreksi.jawab!=='object') DB.koreksi.jawab = {};
  if(!DB.koreksi.waktu || typeof DB.koreksi.waktu!=='object') DB.koreksi.waktu = {};
  if(!DB.koreksi.waktuB || typeof DB.koreksi.waktuB!=='object') DB.koreksi.waktuB = {};
  if(!DB.koreksi.waktuC || typeof DB.koreksi.waktuC!=='object') DB.koreksi.waktuC = {};
  if(!DB.koreksi.skorB || typeof DB.koreksi.skorB!=='object') DB.koreksi.skorB = {};
  if(!DB.koreksi.skorC || typeof DB.koreksi.skorC!=='object') DB.koreksi.skorC = {};
  if(!DB.koreksi.urut || typeof DB.koreksi.urut!=='object') DB.koreksi.urut = {};
  return DB.koreksi;
}
function kelasObj(){ return DB.kelasList.find(function(k){return k.id===K.kelas;}); }
function kelompok(){ var k=kelasObj(); return k ? (k.kelompok||k.nama) : ''; }
function kKunci(){ return [seg(K.ujian),seg(K.mapel),seg(kelompok())].join('||'); }
function kJawab(){ return [seg(K.ujian),seg(K.mapel),seg(K.kelas)].join('||'); }
function siswaList(){ var k=kelasObj(); return k ? (k.siswa||[]) : []; }
function pad(s,n,ch){ s=String(s||''); while(s.length<n) s+=ch; return s.slice(0,n); }

function getKunci(create){
  var st=ensure().kunci, key=kKunci();
  if(!st[key]){
    if(!create) return null;
    st[key]={n:20,a:pad('',20,'-'),b:'',c:''};
  }
  var d=st[key];
  d.n = Math.max(1, Math.min(100, parseInt(d.n,10)||20));
  d.a = pad(d.a,d.n,'-'); d.b = d.b||''; d.c = d.c||'';
  return d;
}
function getJawab(){
  var st=ensure().jawab, key=kJawab();
  if(!st[key]) st[key]={};
  return st[key];
}
