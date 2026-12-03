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

