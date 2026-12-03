/* ---------- Urungkan (maks 30 langkah) ---------- */
var UNDO=[];
function pushUndo(e){ UNDO.push(e); if(UNDO.length>30) UNDO.shift(); }
function snapA(s,jw){
  var w=getWaktu()[s.id];
  return {kind:'jawab', key:kJawab(), id:s.id, prev:jw, pos:K.pos, waktu:w?{d:w.d,t:w.t}:null, bag:'A'};
}
/* Urungkan hanya untuk SISWA YANG SEDANG DIBUKA (koreksi tidak berurutan: jangan sampai mengubah siswa lain) */
function undoIdx(){
  for(var i=UNDO.length-1;i>=0;i--) if(UNDO[i].id===K.siswaId && UNDO[i].key===kJawab()) return i;
  return -1;
}
function undo(){
  var ix=undoIdx();
  if(ix<0){ toast('Belum ada langkah yang bisa diurungkan untuk siswa ini.'); return; }
  var e=UNDO.splice(ix,1)[0];
  if(e.kind==='skor'){
    var st=ensure()['skor'+e.j]; if(!st[e.key]) st[e.key]={};
    st[e.key][e.id]=e.prev;
    var wsb=ensure()['waktu'+e.j]; if(!wsb[e.key]) wsb[e.key]={};
    if(e.waktu) wsb[e.key][e.id]=e.waktu; else delete wsb[e.key][e.id];
  } else {
    var js=ensure().jawab; if(!js[e.key]) js[e.key]={};
    js[e.key][e.id]=e.prev;
    var ws=ensure().waktu; if(!ws[e.key]) ws[e.key]={};
    if(e.waktu) ws[e.key][e.id]=e.waktu; else delete ws[e.key][e.id];
    K.pos=e.pos;
  }
  K.siswaId=e.id; K.bag=e.bag; K.f=-1;
  simpan(); segarkan();
}

