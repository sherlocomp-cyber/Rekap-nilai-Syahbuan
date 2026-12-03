/* ---------- Penghitung waktu berjalan ---------- */
setInterval(function(){
  var el=$('kkTimer'), kd=getKunci(false), s=siswaAktif();
  if(!el||!kd||!s||!sec.classList.contains('active')) return;
  var done=selesaiBag(kd,s.id,K.bag), dt=detikWaktu(s.id,done,K.bag);
  if(dt!=null) el.textContent=fmtWaktu(dt);
},1000);

/* ---------- Kaitkan ke navigasi ---------- */
var asli=window.gotoPage;
window.gotoPage=function(p){ asli(p); if(p==='koreksi'){ try{ render(); }catch(err){ console.error(err); $('kkBody').innerHTML='<div class="card"><div class="empty-note">Gagal memuat Koreksi Soal: '+esc(err.message)+'</div></div>'; } } };
})();
