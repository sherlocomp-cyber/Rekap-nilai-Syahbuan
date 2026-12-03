/* ---------- Aksi ---------- */
function fokusCari(){
  var el=$('kkCari'); if(!el) return;
  try{ el.scrollIntoView({block:'center'}); }catch(e){}
  el.focus(); el.select();
}
function pilihSiswa(id,tetapBag){
  var kd=getKunci(false); if(!kd) return;
  K.siswaId=id; K.f=-1;
  /* klik/cari siswa baru: otomatis mulai dari bagian yang belum selesai (A -> B -> C).
     Semua selesai = tetap di bagian sekarang. tetapBag=true (navigasi otomatis/sebelah) = jangan pindah bagian. */
  if(K.autoBag && !tetapBag){ var bg=bagBelum(kd,id,'A'); if(bg) K.bag=bg; }
  if(K.cari){ K.cari=''; var ci=$('kkCari'); if(ci) ci.value=''; }
  try{ if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); }catch(e){}
  var jw=jawabSiswa(id,kd.n), i=jw.indexOf('-');
  K.pos = i<0 ? kd.n : i;
  segarkan();
}
function jawab(huruf){
  var kd=getKunci(false), s=siswaAktif(); if(!kd||!s||K.pos>=kd.n) return;
  var jw=jawabSiswa(s.id,kd.n), sebelum=hitung(kd,jw).terisi;
  pushUndo(snapA(s,jw));
  catatUrut(s.id);
  catatWaktu(s.id, jw.replace(/-/g,'')==='');
  getJawab()[s.id]=jw.slice(0,K.pos)+huruf+jw.slice(K.pos+1);
  K.pos++; simpan(); segarkan();
  /* soal terakhir yang belum terisi baru saja diisi -> Bagian A selesai */
  if(sebelum<kd.n && hitung(kd,jawabSiswa(s.id,kd.n)).terisi>=kd.n) lanjutDariA(s.id);
}
/* Bagian A selesai -> otomatis buka bagian berikutnya yang belum selesai (B, lalu C) untuk siswa yang SAMA.
   Jeda singkat supaya jawaban terakhir sempat terlihat. Batal bila pengguna sudah pindah siswa/bagian. */
function lanjutDariA(id){
  if(!K.autoBag) return;
  setTimeout(function(){
    var kd=getKunci(false);
    if(!K.autoBag || !kd || K.siswaId!==id || K.bag!=='A') return;
    var bg=bagBelum(kd,id,'B'); if(!bg) return;
    K.bag=bg; K.f=-1; panelKoreksi(); daftarSiswa();
    try{ var pn=$('kkPanel'); if(pn) pn.scrollIntoView({block:'start'}); }catch(e){}
  },450);
}
function mundur(){
  var kd=getKunci(false), s=siswaAktif(); if(!kd||!s||K.pos<=0) return;
  var jw=jawabSiswa(s.id,kd.n);
  pushUndo(snapA(s,jw));
  if(adaNilai(s.id)) catatUrut(s.id);
  K.pos--;
  getJawab()[s.id]=jw.slice(0,K.pos)+'-'+jw.slice(K.pos+1);
  simpan(); segarkan();
}
/* siswa berikutnya yang Bagian A-nya belum selesai (dipakai tab A) */
function berikutnya(){
  var kd=getKunci(false), list=siswaList(); if(!kd||!list.length) return;
  var idx=list.findIndex(function(s){return s.id===K.siswaId;}), n=list.length;
  for(var step=1; step<=n; step++){
    var s=list[(idx+step)%n];
    if(hitung(kd,jawabSiswa(s.id,kd.n)).terisi<kd.n){ pilihSiswa(s.id,true); return; }
  }
  toast('Semua siswa sudah selesai dikoreksi.');
}
/* siswa berikutnya yang BELUM selesai di bagian yang sedang dibuka (A/B/C) */
function berikutnyaBag(){
  var kd=getKunci(false), list=siswaList(); if(!kd||!list.length) return;
  var bag=K.bag, n=list.length;
  if(!nBag(kd,bag)){ toast('Kunci Bagian '+bag+' belum ada.'); return; }
  var idx=list.findIndex(function(s){return s.id===K.siswaId;});
  for(var step=1; step<=n; step++){
    var s=list[(idx+step+n)%n];
    if(!selesaiBag(kd,s.id,bag)){
      pilihSiswa(s.id,true);
      try{ $('kkPanel').scrollIntoView({block:'start'}); }catch(e){}
      return;
    }
  }
  toast('🎉 Semua siswa sudah selesai di Bagian '+bag+'.');
}
/* pindah siswa urut daftar (tombol "sebelumnya") */
function sebelah(arah){
  var list=siswaList(); if(!list.length) return;
  var idx=list.findIndex(function(s){return s.id===K.siswaId;}), n=list.length;
  pilihSiswa(list[(idx<0?0:(idx+arah+n)%n)].id,true);
  try{ $('kkPanel').scrollIntoView({block:'start'}); }catch(e){}
}
/* lanjut otomatis setelah soal terakhir sebuah bagian terisi (jeda singkat supaya hasil sempat terlihat) */
function autoLanjut(bag,id){
  /* Selesai Bagian B -> otomatis buka tab Bagian C SISWA YANG SAMA (tidak pindah siswa) */
  if(bag==='B' && K.autoBag){
    setTimeout(function(){
      var kd=getKunci(false);
      if(!K.autoBag || !kd || K.siswaId!==id || K.bag!=='B' || !nBag(kd,'C')) return;
      K.bag='C'; K.f=-1; panelKoreksi(); daftarSiswa();
      try{ var pn=$('kkPanel'); if(pn) pn.scrollIntoView({block:'start'}); }catch(e){}
    },450);
    return;
  }
  if(!K.auto) return;
  setTimeout(function(){
    if(K.siswaId===id && K.bag===bag) berikutnyaBag();
  },450);
}
/* beri skor B/C: ketuk lagi pada pilihan yang sama = hapus (keyboard: paksa = selalu isi) */
function beriSkor(j,idxSkor,paksa){
  var kd=getKunci(false), s=siswaAktif(); if(!kd||!s) return;
  var p=idxSkor.split(':'), i=parseInt(p[0],10), v=p[1];
  var n=(j==='B'?itemsB(kd):itemsC(kd)).length; if(!(i>=0&&i<n)) return;
  if(j==='B' && bonusB(kd,i)){ toast('Soal '+itemsB(kd)[i].no+' diset Bonus (nilai penuh untuk semua siswa). Matikan Bonus dulu untuk menilai manual.'); return; }
  var sudahSelesai=selesaiBag(kd,s.id,j); /* mengoreksi ulang bagian yang sudah lengkap tidak memicu pindah otomatis */
  var prev=skorStrRaw(j,s.id,n), lama=prev.charAt(i), baru=(!paksa && lama===v)?'-':v;
  pushUndo({kind:'skor', j:j, key:kJawab(), id:s.id, prev:prev, bag:j, waktu:snapW(j,s.id)});
  if(baru!=='-') catatUrut(s.id);
  if(baru!=='-') catatWaktu(s.id, prev.replace(/-/g,'')==='', j);
  setSkor(j,s.id,n,i,baru);
  /* fokus manual (panah atas/bawah): lanjut berurutan ke nomor berikutnya walau sudah terisi, seperti Bagian A.
     Soal Bonus dilewati; lewat soal terakhir = kembali otomatis ke soal kosong pertama. Skor dihapus = tetap di soal itu. */
  if(K.f>=0){
    var nx=i;
    if(baru!=='-'){ nx=i+1; while(j==='B' && nx<n && bonusB(kd,nx)) nx++; }
    K.f=nx<n?nx:-1;
  }
  simpan(); segarkan();
  if(!sudahSelesai && selesaiBag(kd,s.id,j)) autoLanjut(j,s.id);
}
/* Bagian B: isi semua soal yang masih kosong dengan nilai maksimal */
function isiKosongB(){
  var kd=getKunci(false), s=siswaAktif(); if(!kd||!s) return;
  var n=itemsB(kd).length; if(!n) return;
  var tampil=skorStr('B',s.id,n), prev=skorStrRaw('B',s.id,n);
  if(tampil.indexOf('-')<0){ toast('Semua soal sudah terisi.'); return; }
  pushUndo({kind:'skor', j:'B', key:kJawab(), id:s.id, prev:prev, bag:'B', waktu:snapW('B',s.id)});
  catatUrut(s.id);
  catatWaktu(s.id, prev.replace(/-/g,'')==='', 'B');
  for(var i=0;i<n;i++) if(tampil.charAt(i)==='-') setSkor('B',s.id,n,i,String(BOBOT_B));
  simpan(); segarkan(); autoLanjut('B',s.id);
}
/* Bagian B: aktif/nonaktifkan Bonus untuk satu nomor soal (berlaku untuk semua siswa) */
function ubahBonusB(i){
  var kd=getKunci(false); if(!kd) return;
  var it=itemsB(kd); if(!(i>=0&&i<it.length)) return;
  var bb=pad(kd.bb,it.length,'0'), on=bb.charAt(i)!=='1';
  kd.bb=bb.slice(0,i)+(on?'1':'0')+bb.slice(i+1);
  simpan(); segarkan();
  toast(on ? 'Soal B'+it[i].no+' = Bonus: semua siswa mendapat nilai penuh ('+BOBOT_B+').' : 'Bonus soal B'+it[i].no+' dimatikan. Skor siswa kembali seperti semula.');
}
function kirimKeUts(){
  var kd=getKunci(false); if(!kd) return;
  var d; try{ d=getUtsData(K.mapel,K.kelas); }catch(e){ return alertDialog('Data UTS/STS belum bisa dibuka.'); }
  var daftar=[];
  siswaList().forEach(function(s){
    var r=hitung(kd,jawabSiswa(s.id,kd.n)), rb=ringkasBC('B',kd,s.id), rc=ringkasBC('C',kd,s.id);
    if(!r.terisi && !rb.terisi && !rc.terisi) return;
    var row=d.siswa.find(function(x){return x.id && x.id===s.id;}) || d.siswa.find(function(x){return x.nama===s.nama;});
    if(row) daftar.push({row:row,
      a: r.terisi ? Math.round(nilaiA(r.benar,kd.n)) : null,
      b: rb.terisi ? Math.round(rb.nilai) : null,
      c: rc.terisi ? Math.round(rc.nilai) : null});
  });
  if(!daftar.length) return alertDialog('Belum ada nilai siswa yang bisa dikirim.');
  confirmDialog('Isi nilai A/B/C untuk '+daftar.length+' siswa pada ujian "'+namaUjian()+'" ('+K.mapel+', kelas '+(kelasObj()||{}).nama+')? Nilai yang sudah ada pada bagian yang terisi akan diganti.',{confirmLabel:'Terapkan'}).then(function(ya){
    if(!ya) return;
    daftar.forEach(function(x){
      if(x.a!=null) x.row.a=x.a;
      if(x.b!=null) x.row.b=x.b;
      if(x.c!=null) x.row.c=x.c;
    });
    simpan(); toast('Nilai A/B/C terkirim ke menu Nilai UTS/STS ('+daftar.length+' siswa).');
  });
}

