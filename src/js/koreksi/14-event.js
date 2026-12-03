/* ---------- Event ---------- */
sec.addEventListener('change',function(e){
  var t=e.target;
  if(t.id==='kkMapel'||t.id==='kkKelas'){
    K.mapel=$('kkMapel').value; K.kelas=$('kkKelas').value; K.siswaId=''; K.pos=0; UNDO=[];
    lsSet_(SEL_KEY,JSON.stringify({mapel:K.mapel,kelas:K.kelas})); render(); return;
  }
  if(t.id==='kkUrut'){ K.urut=t.value; try{ lsSet_(URUT_KEY, K.urut); }catch(err){} t.blur(); daftarSiswa(); tabelHasil(); return; }
  if(t.id==='kkFilter'){ K.filter=!!t.checked; daftarSiswa(); return; }
  if(t.id==='kkAutoBag'){ K.autoBag=!!t.checked; try{ lsSet_(AUTO_BAG_KEY, K.autoBag?'1':'0'); }catch(err){} t.blur(); return; }
  if(t.id==='kkAuto'){ K.auto=!!t.checked; try{ lsSet_(AUTO_KEY, K.auto?'1':'0'); }catch(err){} return; }
  if(t.id==='kkN'){
    var kd=getKunci(true); kd.n=Math.max(1,Math.min(100,parseInt(t.value,10)||kd.n)); kd.a=pad(kd.a,kd.n,'-'); simpan(); render(); return;
  }
  if(t.hasAttribute && t.hasAttribute('data-kk-no')){
    var k2=getKunci(true), i=+t.getAttribute('data-kk-no');
    k2.a=k2.a.slice(0,i)+t.value+k2.a.slice(i+1); simpan(); segarkan(); return;
  }
});
sec.addEventListener('input',function(e){
  if(e.target.id==='kkCari'){ K.cari=e.target.value; daftarSiswa(); return; }
  if(e.target.id==='kkTa'){
    var p=parseKunci(e.target.value), pv=$('kkPrev');
    pv.innerHTML=p?('Terbaca: A '+p.jmlA+' soal (nomor 1–'+p.n+'), B '+p.jmlB+', C '+p.jmlC+'.'):'Belum terbaca — pastikan ada bagian "A" lalu baris seperti "1 B".';
  }
});
sec.addEventListener('click',function(e){
  var b=e.target.closest('button'); if(!b) return;
  if(b.id==='kkSalinPrompt'){
    var tx=promptMaster();
    salin(tx).then(function(ok){ if(ok) toast('Prompt master tersalin. Tempel ke AI bersama soalnya.'); else alertDialog('Salin otomatis gagal. Prompt master:\n\n'+tx); });
    return;
  }
  if(b.id==='kkTempel'){ K.panel=K.panel==='tempel'?'':'tempel'; render(); return; }
  if(b.id==='kkAtur'){ getKunci(true); K.panel=K.panel==='atur'?'':'atur'; render(); return; }
  if(b.id==='kkBatal'||b.id==='kkTutup'){ K.panel=''; render(); return; }
  if(b.id==='kkTerapkan'){
    var p=parseKunci(($('kkTa')||{}).value);
    if(!p) return alertDialog('Kunci belum terbaca. Pastikan hasil AI memuat bagian "A" dengan baris seperti "1 B".');
    var kd=getKunci(false);
    var lanjut=function(){
      var d=getKunci(true); d.n=p.n; d.a=p.a; d.b=p.b; d.c=p.c; d.bb=''; simpan(); K.panel=''; K.siswaId=''; K.pos=0; UNDO=[]; render();
      toast('Kunci tersimpan: A '+p.jmlA+' soal.');
    };
    if(kd && /[A-D*]/.test(kd.a)) confirmDialog('Kunci yang sudah ada akan diganti. Lanjutkan?',{confirmLabel:'Ganti'}).then(function(ya){ if(ya) lanjut(); });
    else lanjut();
    return;
  }
  if(b.id==='kkSimpanBC'){
    var d2=getKunci(true); d2.b=($('kkB')||{}).value.trim(); d2.c=($('kkC')||{}).value.trim(); simpan(); render(); toast('Kunci B & C tersimpan.'); return;
  }
  if(b.id==='kkLewati'){ jawab('X'); return; }
  if(b.id==='kkMundur'){ mundur(); return; }
  if(b.id==='kkNext'){ fokusCari(); return; }
  if(b.id==='kkNextBag'){ fokusCari(); return; }
  if(b.id==='kkUndo'){ undo(); return; }
  if(b.id==='kkBSemua'){ isiKosongB(); return; }
  if(b.id==='kkUlang'){ K.pos=0; segarkan(); return; }
  if(b.id==='kkKirim'){ kirimKeUts(); return; }
  if(b.hasAttribute('data-kk-siswa')){ pilihSiswa(b.getAttribute('data-kk-siswa')); return; }
  if(b.hasAttribute('data-kk-j')){ jawab(b.getAttribute('data-kk-j')); return; }
  if(b.hasAttribute('data-kk-pos')){ K.pos=+b.getAttribute('data-kk-pos'); panelKoreksi(); return; }
  if(b.hasAttribute('data-kk-bag')){ K.bag=b.getAttribute('data-kk-bag'); K.f=-1; panelKoreksi(); daftarSiswa(); return; }
  if(b.hasAttribute('data-kk-bonus')){ ubahBonusB(parseInt(b.getAttribute('data-kk-bonus'),10)); return; }
  if(b.hasAttribute('data-kk-b')){ beriSkor('B',b.getAttribute('data-kk-b')); return; }
  if(b.hasAttribute('data-kk-c')){ beriSkor('C',b.getAttribute('data-kk-c')); return; }
  if(b.hasAttribute('data-kk-nav')){ sebelah(parseInt(b.getAttribute('data-kk-nav'),10)||1); return; }
});
sec.addEventListener('keydown',function(e){
  if(!e.target || e.target.id!=='kkCari') return;
  if(e.key==='Enter'){
    e.preventDefault();
    var q=String(K.cari||'').trim().toLowerCase(); if(!q) return;
    var hit=siswaList().filter(function(s){ return s.nama.toLowerCase().indexOf(q)>=0; });
    if(hit.length===1) pilihSiswa(hit[0].id);
    else if(hit.length>1) toast('Ada '+hit.length+' nama cocok. Ketuk nama yang dimaksud di daftar.');
    else toast('Tidak ada nama yang cocok.');
  } else if(e.key==='Escape'){ K.cari=''; e.target.value=''; daftarSiswa(); e.target.blur(); }
});
document.addEventListener('keydown',function(e){
  if(!sec.classList.contains('active')||e.ctrlKey||e.metaKey||e.altKey||e.isComposing) return;
  var t=e.target, tag=t&&t.tagName;
  if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(t&&t.isContentEditable)) return;
  if(document.querySelector('#modalOverlay.show')) return;
  /* kartu nilai sedang tampil: Enter = lanjut, Esc = tetap; tombol lain diabaikan agar nilai tidak berubah */
  if(HASIL){
    e.preventDefault();
    if(e.key==='Enter') lanjutHasil(); else if(e.key==='Escape') tutupHasil();
    return;
  }
  var kd=getKunci(false); if(!kd) return;
  if(e.key==='/'){ e.preventDefault(); fokusCari(); return; }
  if(!siswaAktif()) return;
  var k=e.key, m={q:'A',w:'B',e:'C',r:'D'}, lk=k.length===1?k.toLowerCase():k;
  /* panah: kiri/kanan = pindah bagian A/B/C, atas/bawah = pindah nomor soal */
  if(k==='ArrowLeft'||k==='ArrowRight'){ e.preventDefault(); pindahBag(k==='ArrowRight'?1:-1); return; }
  if(k==='ArrowUp'||k==='ArrowDown'){
    e.preventDefault();
    if(K.bag==='A'){ K.pos=Math.max(0,Math.min(kd.n,K.pos+(k==='ArrowDown'?1:-1))); panelKoreksi(); }
    else geserFokus(k==='ArrowDown'?1:-1);
    return;
  }
  /* tab B & C: huruf dimatikan agar tidak salah ketik. Angka mengisi soal kosong pertama,
     Backspace = urungkan, Enter = siswa berikutnya yang belum selesai di bagian ini. */
  if(K.bag!=='A'){
    if(k==='Enter'){ e.preventDefault(); fokusCari(); return; }
    if(k==='Backspace'){ e.preventDefault(); undo(); return; }
    /* huruf: Bagian B Q/W/E = 0/1/2 ; Bagian C Q/W/E/R = 1/2/3/4 */
    var hurufSkor=(K.bag==='B')?{q:'0',w:'1',e:'2'}:{q:'1',w:'2',e:'3',r:'4'};
    if(hurufSkor[lk]) k=hurufSkor[lk];
    if(/^[0-9]$/.test(k)){
      var maks=(K.bag==='B')?BOBOT_B:4;
      if(+k>maks) return;
      var n=nBag(kd,K.bag), sa=siswaAktif(); if(!n) return;
      var tg=targetIdx(kd,K.bag,sa.id);
      if(tg<0) return;
      e.preventDefault(); beriSkor(K.bag,tg+':'+k,true);
    }
    return;
  }
  if(m[lk]){ e.preventDefault(); jawab(m[lk]); }
  else if(k===' '||lk==='a'){ e.preventDefault(); var b=$('kkLewati'); if(b) b.click(); }
  else if(k==='Backspace'){ e.preventDefault(); mundur(); }
  else if(k==='Enter'){ e.preventDefault(); fokusCari(); }
});

