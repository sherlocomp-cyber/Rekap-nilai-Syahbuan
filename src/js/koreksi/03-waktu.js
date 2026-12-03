/* ---------- Waktu koreksi Bagian A ----------
   Mulai terhitung saat soal 1 diisi. Tiap jawaban menambah selisih waktu sejak jawaban
   sebelumnya, dibatasi IDLE_MAX detik agar jeda panjang (istirahat) tidak ikut terhitung. */
var IDLE_MAX = 120;
/* Waktu Bagian B & C dicatat dengan cara yang sama, disimpan di DB.koreksi.waktuB / waktuC
   (bentuk data sama: {key:{siswaId:{d,t}}}). Argumen bag dihilangkan = Bagian A. */
function getWaktu(bag){
  var st=ensure()[(bag==='B'||bag==='C')?('waktu'+bag):'waktu'], key=kJawab();
  if(!st[key]) st[key]={};
  return st[key];
}
function catatWaktu(id, kosong, bag){
  var w=getWaktu(bag), now=Date.now(), r=w[id];
  if(kosong || !r || !r.t){ w[id]={d:0,t:now}; return; }
  r.d=Math.round((r.d+Math.min((now-r.t)/1000,IDLE_MAX))*10)/10; r.t=now;
}
function detikWaktu(id, selesai, bag){
  var r=getWaktu(bag)[id]; if(!r||!r.t) return null;
  return r.d + (selesai ? 0 : Math.min((Date.now()-r.t)/1000,IDLE_MAX));
}
function snapW(bag,id){ var w=getWaktu(bag)[id]; return w?{d:w.d,t:w.t}:null; }
/* ---------- Urutan pengoreksian ----------
   DB.koreksi.urut = {key:{siswaId:waktu pertama kali dinilai}}. Mengoreksi ulang tidak mengubahnya.
   Catatan tidak pernah dihapus (agar aman saat sinkron): siswa yang nilainya kosong lagi tidak diberi nomor,
   dan mendapat waktu baru saat dinilai lagi. */
function adaNilai(id){
  if(/[^-]/.test(String(getJawab()[id]||''))) return true;
  return ['B','C'].some(function(bg){ var st=ensure()['skor'+bg][kJawab()]; return !!st && /[^-]/.test(String(st[id]||'')); });
}
/* waktu pertama dinilai; data lama (belum tercatat) diperkirakan dari waktu koreksi: waktu terakhir - durasi */
function waktuUrut(id){
  if(!adaNilai(id)) return null;
  var st=ensure().urut[kJawab()];
  if(st && st[id]) return st[id];
  var min=null;
  ['A','B','C'].forEach(function(bg){
    var r=getWaktu(bg)[id]; if(!r||!r.t) return;
    var t=Math.round(r.t-(r.d||0)*1000); if(min===null||t<min) min=t;
  });
  return min;
}
/* dipanggil SEBELUM nilai dan waktu diubah */
function catatUrut(id){
  var semua=ensure().urut, key=kJawab(); if(!semua[key]) semua[key]={};
  if(!adaNilai(id)){ semua[key][id]=Date.now(); return; }
  if(!semua[key][id]){ var t=waktuUrut(id); if(t) semua[key][id]=t; }
}
/* {siswaId: nomor urut koreksi mulai 1} */
function nomorUrut(){
  var a=[], out={};
  siswaList().forEach(function(s,i){ var t=waktuUrut(s.id); if(t) a.push({id:s.id,t:t,i:i}); });
  a.sort(function(x,y){ return x.t-y.t || x.i-y.i; });
  a.forEach(function(x,n){ out[x.id]=n+1; });
  return out;
}
/* daftar siswa sesuai pilihan urutan: [{s, absen, ke}]; yang belum dikoreksi selalu di bawah, urut absen */
function siswaTerurut(){
  var no=nomorUrut(), arah=K.urut==='akhir'?-1:1;
  var a=siswaList().map(function(s,i){ return {s:s, absen:i+1, ke:no[s.id]||0}; });
  if(K.urut==='absen') return a;
  return a.sort(function(x,y){
    if(!x.ke || !y.ke) return (x.ke?0:1)-(y.ke?0:1) || x.absen-y.absen;
    return (x.ke-y.ke)*arah;
  });
}
function fmtWaktu(sec){
  if(sec==null) return '–';
  sec=Math.round(sec); var m=Math.floor(sec/60), d=sec%60;
  return m+':'+(d<10?'0':'')+d;
}
/* durasi panjang untuk perkiraan satu kelas: "1 jam 12 menit" / "35 menit" / "45 dtk" */
function fmtLama(sec){
  if(sec==null) return '–';
  sec=Math.round(sec);
  if(sec<60) return sec+' dtk';
  var mnt=Math.round(sec/60);
  if(mnt<60) return mnt+' menit';
  var j=Math.floor(mnt/60), m=mnt%60;
  return j+' jam'+(m?' '+m+' menit':'');
}
function jawabSiswa(id,n){ return pad(getJawab()[id],n,'-'); }
function simpan(){ try{ saveDB(); }catch(e){ console.warn(e); } }

/* skor satu siswa: {benar, terisi} */
function hitung(kunci, jw){
  var benar=0, terisi=0;
  for(var i=0;i<kunci.n;i++){
    var kc=kunci.a.charAt(i), j=jw.charAt(i);
    if(j!=='-') terisi++;
    if(kc==='*') benar++;
    else if(kc!=='-' && j===kc) benar++;
  }
  return {benar:benar, terisi:terisi};
}
function maksBagian(){
  try{ var d=getUtsData(K.mapel,K.kelas); return d && d.maksBagian ? d.maksBagian : 20; }catch(e){ return 20; }
}
function nilaiA(benar,n){ return Math.round((benar/n)*maksBagian()*100)/100; }

