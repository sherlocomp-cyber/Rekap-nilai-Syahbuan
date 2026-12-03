/* ---------- Bagian B & C: butir kunci + skor per soal ---------- */
function itemsB(kd){
  return String(kd.b||'').split('\n').map(function(l){
    var m=l.trim().match(/^(\d{1,3})\s*[.)|:\-]?\s*\|?\s*(.*)$/);
    return m ? {no:m[1], teks:m[2]} : null;
  }).filter(Boolean);
}
function itemsC(kd){
  return String(kd.c||'').split('\n').map(function(l){
    var m=l.trim().match(/^(\d{1,3})\s*[.)|:]?\s*(.*)$/); if(!m) return null;
    var kunci='', kr={};
    m[2].split(/\s*\|\s*/).forEach(function(p){
      var k=p.match(/^KUNCI\s*:\s*(.*)$/i);
      if(k){ kunci=k[1]; return; }
      var s=p.match(/^([0-4])\s*:\s*(.*)$/);
      if(s){ kr[s[1]]=s[2]; return; }
      if(!kunci) kunci=p;
    });
    return {no:m[1], kunci:kunci, kr:kr};
  }).filter(Boolean);
}
function skorStrRaw(j,id,n){
  var st=ensure()['skor'+j], key=kJawab();
  if(!st[key]) st[key]={};
  return pad(st[key][id],n,'-');
}
/* Bonus Bagian B: kd.bb = string '0'/'1' per soal ('1' = bonus). Disimpan di kunci (per ujian+mapel+tingkat),
   jadi sekali aktif berlaku untuk SEMUA siswa pada nomor soal itu. Soal bonus otomatis bernilai penuh (BOBOT_B). */
function bonusB(kd,i){ return String((kd&&kd.bb)||'').charAt(i)==='1'; }
/* Skor yang dipakai untuk tampilan & hitungan: soal bonus Bagian B selalu dianggap terisi penuh.
   Data asli siswa (skorStrRaw) tidak diubah, jadi bonus bisa dimatikan lagi tanpa kehilangan skor lama. */
function skorStr(j,id,n){
  var str=skorStrRaw(j,id,n);
  if(j!=='B') return str;
  var kd=getKunci(false); if(!kd||!kd.bb) return str;
  for(var i=0;i<n;i++) if(bonusB(kd,i)) str=str.slice(0,i)+String(BOBOT_B)+str.slice(i+1);
  return str;
}
function setSkor(j,id,n,i,ch){
  var st=ensure()['skor'+j], key=kJawab();
  if(!st[key]) st[key]={};
  var s=pad(st[key][id],n,'-');
  st[key][id]=s.slice(0,i)+ch+s.slice(i+1);
}
/* ringkasan B/C satu siswa: {n, terisi, jml, nilai}
   B: jml = jumlah poin (tiap soal 0-2), nilai = jml (maks = maks nilai/bagian)
   C: jml = jumlah skor 0-4, nilai = jml / (n x 4) x maks nilai/bagian */
function ringkasBC(j,kd,id){
  var items=(j==='B')?itemsB(kd):itemsC(kd), n=items.length, s=skorStr(j,id,n), jml=0, terisi=0;
  for(var i=0;i<n;i++){ var ch=s.charAt(i); if(ch!=='-'){ terisi++; jml+=parseInt(ch,10)||0; } }
  var nilai;
  if(j==='B') nilai=Math.round(Math.min(maksBagian(), jml)*100)/100;
  else nilai = n ? Math.round(jml/(n*4)*maksBagian()*100)/100 : 0;
  return {n:n, terisi:terisi, jml:jml, nilai:nilai};
}
/* Nilai Akhir seperti fitur UTS/STS: hanya bila A, B, C terisi semua.
   Tiap bagian dibulatkan dulu (sama seperti yang dikirim ke tabel UTS/STS). */
function nilaiAkhirSiswa(kd,id){
  var rA=hitung(kd,jawabSiswa(id,kd.n)), rB=ringkasBC('B',kd,id), rC=ringkasBC('C',kd,id);
  if(rA.terisi<kd.n || !rB.n || rB.terisi<rB.n || !rC.n || rC.terisi<rC.n) return null;
  var a=Math.round(nilaiA(rA.benar,kd.n)), b=Math.round(rB.nilai), c=Math.round(rC.nilai);
  var maks3=maksBagian()*3, total=a+b+c;
  return {a:a, b:b, c:c, total:total, maks3:maks3, akhir:Math.round((total/maks3)*100)};
}
