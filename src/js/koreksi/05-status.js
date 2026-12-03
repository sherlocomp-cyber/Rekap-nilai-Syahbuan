/* ---------- status per bagian (A/B/C) ---------- */
function nBag(kd,bag){ return bag==='A' ? kd.n : (bag==='B' ? itemsB(kd).length : itemsC(kd).length); }
function terisiBag(kd,id,bag){
  if(bag==='A') return hitung(kd,jawabSiswa(id,kd.n)).terisi;
  return ringkasBC(bag,kd,id).terisi;
}
function selesaiBag(kd,id,bag){ var n=nBag(kd,bag); return n>0 && terisiBag(kd,id,bag)>=n; }
/* bagian pertama (A -> B -> C, mulai dari 'dari') yang BELUM selesai untuk siswa ini; hanya bagian yang kuncinya ada. '' = semua selesai */
function bagBelum(kd,id,dari){
  var o=['A','B','C'];
  for(var i=Math.max(0,o.indexOf(dari||'A')); i<o.length; i++){
    if(nBag(kd,o[i])>0 && !selesaiBag(kd,id,o[i])) return o[i];
  }
  return '';
}

/* Berapa siswa yang BELUM selesai dinilai di tiap bagian.
   belum = soal belum terisi semua; sebagian = di antaranya yang sudah mulai terisi.
   ada=false bila kunci bagian itu belum dibuat. */
function hitungBelum(kd){
  var list=siswaList(), nB=itemsB(kd).length, nC=itemsC(kd).length;
  var h={total:list.length, A:{ada:true,belum:0,sebagian:0}, B:{ada:nB>0,belum:0,sebagian:0}, C:{ada:nC>0,belum:0,sebagian:0}};
  function catat(o,terisi,n){ if(terisi<n){ o.belum++; if(terisi>0) o.sebagian++; } }
  list.forEach(function(s){
    catat(h.A, hitung(kd,jawabSiswa(s.id,kd.n)).terisi, kd.n);
    if(h.B.ada) catat(h.B, ringkasBC('B',kd,s.id).terisi, nB);
    if(h.C.ada) catat(h.C, ringkasBC('C',kd,s.id).terisi, nC);
  });
  return h;
}
function updateBelum(){
  var el=$('kkBelum'), kd=getKunci(false); if(!el||!kd) return;
  var h=hitungBelum(kd);
  function baris(huruf,o){
    var isi;
    if(!o.ada) isi='<span>kunci belum ada</span>';
    else if(!o.belum) isi='<span class="ok">✓ semua selesai</span>';
    else isi='<span><b>'+o.belum+'</b> belum'+(o.sebagian?' <small>('+o.sebagian+' baru sebagian)</small>':'')+'</span>';
    return '<div><span>Bagian '+huruf+'</span>'+isi+'</div>';
  }
  el.innerHTML='<div class="kk-belum-judul">Belum dinilai (dari '+h.total+' siswa)</div>'+baris('A',h.A)+baris('B',h.B)+baris('C',h.C);
}

