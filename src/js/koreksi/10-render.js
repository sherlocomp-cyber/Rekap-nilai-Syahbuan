/* ---------- Render ---------- */
function isiPilihan(){
  if(typeof isiSelectUjian_==='function') isiSelectUjian_();
  var sm=$('kkMapel'), sk=$('kkKelas');
  sm.innerHTML=DB.mapelList.map(function(m){return '<option value="'+esc(m)+'">'+esc(m)+'</option>';}).join('');
  sk.innerHTML=DB.kelasList.map(function(k){return '<option value="'+esc(k.id)+'">'+esc(k.nama)+'</option>';}).join('');
  var sv={}; try{ sv=JSON.parse(lsGet_(SEL_KEY)||'{}'); }catch(e){}
  var mp=K.mapel||sv.mapel, kl=K.kelas||sv.kelas;
  if(mp && DB.mapelList.indexOf(mp)>=0) sm.value=mp;
  if(kl && DB.kelasList.some(function(k){return k.id===kl;})) sk.value=kl;
  K.mapel=sm.value; K.kelas=sk.value;
  K.ujian=($('kkUjian')||{}).value||'';
}
function render(){
  isiPilihan();
  var box=$('kkBody');
  if(!K.mapel||!K.kelas||!K.ujian){ box.innerHTML='<div class="card"><div class="empty-note">Tambahkan mapel dan kelas di Pengaturan dulu.</div></div>'; return; }
  var kd=getKunci(false), h='';
  h+='<div class="card"><h3 style="margin:0 0 6px;">Kunci Jawaban</h3>';
  h+='<div class="kk-info">'+(kd?('Bagian A: <b>'+kd.n+' soal</b>'+(kd.b?' · B: '+itemsB(kd).length:'')+(kd.c?' · C: '+itemsC(kd).length:'')):'Belum ada kunci untuk ujian/mapel/tingkat ini.')+'</div>';
  h+='<div class="btn-row"><button class="btn" id="kkSalinPrompt">📋 Salin Prompt Master</button>'+
     '<button class="btn secondary" id="kkTempel">Tempel Kunci dari AI</button>'+
     '<button class="btn secondary" id="kkAtur">Atur Kunci Manual</button></div>';
  if(K.panel==='tempel'){
    h+='<div style="margin-top:10px;"><textarea class="kk-ta" id="kkTa" placeholder="Tempel hasil AI di sini (blok #KUNCI ... #AKHIR)"></textarea>'+
       '<div class="btn-row"><button class="btn" id="kkTerapkan">Baca &amp; Simpan Kunci</button><button class="btn secondary" id="kkBatal">Tutup</button></div><div id="kkPrev" class="kk-info"></div></div>';
  }
  if(K.panel==='atur' && kd){
    h+='<div style="margin-top:10px;"><div class="row"><div class="field" style="max-width:150px;"><label>Jumlah soal A</label><input type="number" id="kkN" min="1" max="100" value="'+kd.n+'"></div></div>';
    h+='<div class="kk-info">Soal salah? Ubah di sini — skor semua siswa ikut berubah. <b>Bonus</b> = semua siswa dapat nilai benar.</div><div class="kk-edit">';
    for(var i=0;i<kd.n;i++){
      var c=kd.a.charAt(i);
      h+='<label>'+(i+1)+'<select data-kk-no="'+i+'">'+
        [['-','–'],['A','A'],['B','B'],['C','C'],['D','D'],['*','Bonus']].map(function(o){return '<option value="'+o[0]+'"'+(c===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>';
    }
    h+='</div><div class="row"><div class="field"><label>Kunci Bagian B (satu baris per nomor: 1 | kunci)</label><textarea class="kk-ta" id="kkB" style="min-height:90px;">'+esc(kd.b)+'</textarea></div>'+
       '<div class="field"><label>Kunci Bagian C (1 | KUNCI: ... | 4: ... | 3: ... | 2: ... | 1: ... | 0: ...)</label><textarea class="kk-ta" id="kkC" style="min-height:90px;">'+esc(kd.c)+'</textarea></div></div>'+
       '<div class="btn-row"><button class="btn" id="kkSimpanBC">Simpan Kunci B &amp; C</button><button class="btn secondary" id="kkTutup">Tutup</button></div></div>';
  }
  h+='</div>';
  if(kd){
    h+='<div class="kk-grid"><div class="card"><h3 style="margin:0 0 8px;">Siswa</h3><div class="kk-belum" id="kkBelum"></div>'+
       '<input type="search" id="kkCari" class="kk-cari" placeholder="🔍 Cari nama siswa ( / )" autocomplete="off" value="'+esc(K.cari)+'">'+
       '<label class="kk-filter">Urutan <select id="kkUrut">'+
       [['absen','Urut absen'],['awal','Koreksi: awal dulu'],['akhir','Koreksi: akhir dulu']].map(function(o){return '<option value="'+o[0]+'"'+(K.urut===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>'+
       '<label class="kk-filter"><input type="checkbox" id="kkFilter"'+(K.filter?' checked':'')+'> Hanya yang belum selesai (<span id="kkFilterBag">Bagian '+K.bag+'</span>)</label>'+
       '<div class="kk-siswa" id="kkSiswa"></div></div><div id="kkPanel"></div></div>';
    h+='<div id="kkHasil"></div>';
  }
  box.innerHTML=h;
  if(kd){ daftarSiswa(); panelKoreksi(); tabelHasil(); }
}
/* penanda kecil A/B/C per siswa: hijau = selesai, kuning = sebagian, abu = belum, pudar = tanpa kunci */
function chipsSiswa(kd,id){
  var out='';
  ['A','B','C'].forEach(function(bg){
    var n=nBag(kd,bg), t=n?terisiBag(kd,id,bg):0;
    var cls=!n?'na':(t>=n?'ok':(t>0?'sb':'kos'));
    out+='<i class="kk-chip '+cls+'" title="Bagian '+bg+(n?(' '+t+'/'+n):' (kunci belum ada)')+'">'+bg+'</i>';
  });
  return out;
}
function daftarSiswa(){
  var kd=getKunci(false), el=$('kkSiswa'); if(!el||!kd) return;
  var fb=$('kkFilterBag'); if(fb) fb.textContent='Bagian '+K.bag;
  var q=String(K.cari||'').trim().toLowerCase();
  var html=siswaTerurut().map(function(x){
    var s=x.s;
    if(K.filter && s.id!==K.siswaId && selesaiBag(kd,s.id,K.bag)) return '';
    if(q && s.nama.toLowerCase().indexOf(q)<0) return '';
    var lengkap=true;
    ['A','B','C'].forEach(function(bg){ if(nBag(kd,bg)>0 && !selesaiBag(kd,s.id,bg)) lengkap=false; });
    var ak=nilaiAkhirSiswa(kd,s.id);
    return '<button class="kk-sw'+(s.id===K.siswaId?' aktif':'')+(lengkap?' done':'')+'" data-kk-siswa="'+esc(s.id)+'"><span>'+x.absen+'. '+esc(s.nama)+(x.ke?' <small>· ke-'+x.ke+'</small>':'')+'</span><span class="kk-chips">'+chipsSiswa(kd,s.id)+(ak?'<small>'+ak.akhir+'</small>':'')+'</span></button>';
  }).join('');
  el.innerHTML=html||(q?'<div class="empty-note">Tidak ada nama yang cocok.</div>':'<div class="empty-note">🎉 Semua siswa sudah selesai di Bagian '+K.bag+'.</div>');
  updateBelum();
}
function siswaAktif(){ return siswaList().find(function(s){return s.id===K.siswaId;}); }

/* isi tab Bagian A (perilaku sama seperti sebelumnya) */
function bodyA(kd,s){
  var jw=jawabSiswa(s.id,kd.n), r=hitung(kd,jw), selesai=K.pos>=kd.n;
  var strip='';
  for(var i=0;i<kd.n;i++){
    var kc=kd.a.charAt(i), j=jw.charAt(i), cls='kk-c';
    if(j!=='-' || kc==='*'){ cls+=(kc==='*' || (kc!=='-' && j===kc))?' ok':' no'; }
    if(i===K.pos) cls+=' cur';
    strip+='<button class="'+cls+'" data-kk-pos="'+i+'" title="Soal '+(i+1)+'">'+(i+1)+(j==='X'?'∅':(j!=='-'?j:''))+'</button>';
  }
  var h='<div class="kk-info">Benar <span class="kk-skor">'+r.benar+' / '+kd.n+'</span> · Nilai A: <span class="kk-skor">'+nilaiA(r.benar,kd.n)+'</span> (maks '+maksBagian()+')'+
    ' · ⏱ <span class="kk-skor" id="kkTimer">'+(detikWaktu(s.id,r.terisi>=kd.n)==null?'mulai saat soal 1 diisi':fmtWaktu(detikWaktu(s.id,r.terisi>=kd.n)))+'</span></div>';
  if(selesai){
    h+='<div class="kk-no" style="font-size:34px;">Selesai ✓</div><div class="btn-row"><button class="btn" id="kkNext">🔍 Pilih siswa lain (Enter)</button><button class="btn secondary" id="kkUlang">Ulangi dari soal 1</button></div>';
  } else {
    h+='<div class="kk-no">Soal '+(K.pos+1)+' <small>dari '+kd.n+'</small></div>'+
      '<div class="kk-abcd"><button data-kk-j="A">A<small>Q</small></button><button data-kk-j="B">B<small>W</small></button><button data-kk-j="C">C<small>E</small></button><button data-kk-j="D">D<small>R</small></button></div>'+
      '<div class="btn-row"><button class="btn secondary" id="kkLewati">Kosong = salah (Spasi / A)</button><button class="btn secondary" id="kkMundur">⌫ Mundur &amp; hapus</button></div>';
  }
  h+='<div class="kk-strip">'+strip+'</div><div class="kk-info">Keyboard: Q W E R = A B C D · Spasi atau A = tidak dijawab (dianggap salah) · Backspace = mundur · ↑ ↓ pindah soal · ← → pindah bagian A/B/C · Enter atau / = cari siswa lain (tidak pindah otomatis)</div>';
  if(kd.a.indexOf('-')>=0) h+='<div class="kk-warn">⚠ Ada soal yang kuncinya belum terisi (tanda –). Soal itu dianggap salah untuk semua siswa sampai kuncinya diisi.</div>';
  return h;
}
/* nomor soal yang sedang disasar keyboard (B/C): fokus manual (atas/bawah) atau soal kosong pertama */
function targetIdx(kd,bag,id){
  var n=nBag(kd,bag); if(!n) return -1;
  if(K.f>=0 && K.f<n) return K.f;
  return skorStr(bag,id,n).indexOf('-');
}
function geserFokus(d){
  var kd=getKunci(false), s=siswaAktif(); if(!kd||!s) return;
  var n=nBag(kd,K.bag); if(!n) return;
  var t=targetIdx(kd,K.bag,s.id); if(t<0) t=(d>0?-1:n);
  K.f=Math.max(0,Math.min(n-1,t+d));
  panelKoreksi();
}
function pindahBag(d){
  var o=['A','B','C'], i=o.indexOf(K.bag), j=Math.max(0,Math.min(2,i+d));
  if(j===i) return;
  K.bag=o[j]; K.f=-1; panelKoreksi(); daftarSiswa();
}
/* teks stopwatch Bagian B/C di baris info (id kkTimer dipakai juga oleh pembaruan per detik di bawah) */
function timerBag(kd,s,bag){
  var dt=detikWaktu(s.id,selesaiBag(kd,s.id,bag),bag);
  return '⏱ <span class="kk-skor" id="kkTimer">'+(dt==null?'mulai saat soal pertama dinilai':fmtWaktu(dt))+'</span>';
}
/* isi tab Bagian B: satu baris per soal; tiap soal 0 (salah), 1 (sebagian), atau 2 (benar) poin */
function bodyB(kd,s){
  var it=itemsB(kd);
  if(!it.length) return '<div class="empty-note">Kunci Bagian B belum ada. Isi lewat “Atur Kunci Manual” atau “Tempel Kunci dari AI”.</div>';
  var str=skorStr('B',s.id,it.length), r=ringkasBC('B',kd,s.id), next=targetIdx(kd,'B',s.id);
  var h=(r.terisi>=it.length?'<div class="kk-done">✓ Bagian B <b>'+esc(s.nama)+'</b> selesai — nilai B '+r.nilai+'. Lanjut otomatis ke Bagian C siswa ini.</div>':'')+'<div class="kk-info">Poin <span class="kk-skor">'+r.jml+' / '+(it.length*BOBOT_B)+'</span> · Nilai B: <span class="kk-skor">'+(r.terisi?r.nilai:'–')+'</span> (maks '+maksBagian()+') · terisi '+r.terisi+'/'+it.length+' · '+timerBag(kd,s,'B')+'<br>0 = salah · 1 = sebagian · '+BOBOT_B+' = benar · keyboard Q/W/E (atau 0/1/'+BOBOT_B+') mengisi soal bertanda biru · ↑ ↓ pindah nomor · ← → pindah bagian A/B/C · tombol <b>Bonus</b> = nilai penuh untuk semua siswa di soal itu</div>';
  h+='<div class="kk-brows">';
  it.forEach(function(x,idx){
    var ch=str.charAt(idx), bon=bonusB(kd,idx);
    h+='<div class="kk-brow'+(ch!=='-'?' sudah':'')+(idx===next?' next':'')+(bon?' bonus':'')+'"><div class="kk-brow-k"><b>'+esc(x.no)+'.</b> '+esc(x.teks)+(bon?' <span class="kk-bonus-tag">BONUS</span>':'')+'</div>'+
       '<div class="kk-brow-a">'+
       '<button class="kk-sk no'+(ch==='0'?' on':'')+'" data-kk-b="'+idx+':0" title="Salah (Q)">0</button>'+
       '<button class="kk-sk half'+(ch==='1'?' on':'')+'" data-kk-b="'+idx+':1" title="Sebagian (W)">1</button>'+
       '<button class="kk-sk ok'+(ch==='2'?' on':'')+'" data-kk-b="'+idx+':2" title="Benar (E)">2</button>'+
       '<button class="kk-sk kk-bon'+(bon?' on':'')+'" data-kk-bonus="'+idx+'" title="Bonus: nilai penuh untuk semua siswa di soal ini">Bonus</button>'+
       '</div></div>';
  });
  h+='</div>';
  return h;
}
/* isi tab Bagian C: kunci + kriteria skor 0-4, ketuk kriteria = beri skor */
var HURUF_C={1:'Q',2:'W',3:'E',4:'R'};
function bodyC(kd,s){
  var it=itemsC(kd);
  if(!it.length) return '<div class="empty-note">Kunci Bagian C belum ada. Isi lewat “Atur Kunci Manual” atau “Tempel Kunci dari AI”.</div>';
  var str=skorStr('C',s.id,it.length), r=ringkasBC('C',kd,s.id), next=targetIdx(kd,'C',s.id);
  var h=(r.terisi>=it.length?'<div class="kk-done">✓ Bagian C <b>'+esc(s.nama)+'</b> selesai — nilai C '+r.nilai+'. Pilih siswa berikutnya sendiri dari daftar (tidak pindah otomatis).</div>':'')+'<div class="kk-info">Skor <span class="kk-skor">'+r.jml+' / '+(it.length*4)+'</span> · Nilai C: <span class="kk-skor">'+(r.terisi?r.nilai:'–')+'</span> (maks '+maksBagian()+') · terisi '+r.terisi+'/'+it.length+' · '+timerBag(kd,s,'C')+' · keyboard Q W E R = 1 2 3 4 (atau angka 0-4) mengisi soal bertanda biru · ↑ ↓ pindah nomor · ← → pindah bagian A/B/C</div>';
  it.forEach(function(x,idx){
    var ch=str.charAt(idx);
    h+='<div class="kk-bc'+(ch!=='-'?' sudah':'')+(idx===next?' next':'')+'"><div class="kk-bc-kunci"><b>'+esc(x.no)+'.</b> '+esc(x.kunci||'(kunci belum diisi)')+'</div><div class="kk-skala">';
    [4,3,2,1,0].forEach(function(sc){
      h+='<button class="kk-sk'+(ch===String(sc)?' on':'')+'" data-kk-c="'+idx+':'+sc+'"><b>'+sc+'</b><span>'+esc(x.kr[sc]||'')+'</span>'+(HURUF_C[sc]?'<i class="kk-key">'+HURUF_C[sc]+'</i>':'')+'</button>';
    });
    h+='</div></div>';
  });
  return h;
}
/* banner Nilai Akhir (hanya saat A, B, C lengkap; skor sementara selalu ada di header yang menempel) */
function bannerAkhir(kd,s){
  var x=nilaiAkhirSiswa(kd,s.id);
  if(!x) return '';
  return '<div class="kk-akhir"><div class="kk-akhir-n">'+x.akhir+'<small>NILAI AKHIR</small></div>'+
    '<div class="kk-akhir-d">Total <b>'+x.total+' / '+x.maks3+'</b><br>A '+x.a+' + B '+x.b+' + C '+x.c+'</div></div>';
}
function panelKoreksi(){
  var kd=getKunci(false), el=$('kkPanel'); if(!el||!kd) return;
  var s=siswaAktif();
  if(!s){ el.innerHTML='<div class="card"><div class="empty-note">Pilih siswa di sebelah kiri untuk mulai mengoreksi.</div></div>'; return; }
  var rA=hitung(kd,jawabSiswa(s.id,kd.n)), rB=ringkasBC('B',kd,s.id), rC=ringkasBC('C',kd,s.id), ak=nilaiAkhirSiswa(kd,s.id);
  function tab(kode,judul,info){ return '<button class="kk-tab'+(K.bag===kode?' aktif':'')+'" data-kk-bag="'+kode+'">'+judul+'<small>'+info+'</small></button>'; }
  var mini='A '+(rA.terisi?nilaiA(rA.benar,kd.n):'–')+' · B '+(rB.terisi?rB.nilai:'–')+' · C '+(rC.terisi?rC.nilai:'–')+' · Akhir '+(ak?ak.akhir:'–');
  var h='<div class="card"><div class="kk-sticky"><p class="kk-nama">'+(siswaList().indexOf(s)+1)+'. '+esc(s.nama)+'</p><div class="kk-mini">'+mini+'</div>'+
    '<div class="kk-tabs">'+
      tab('A','Bagian A',rA.terisi+'/'+kd.n)+
      tab('B','Bagian B',rB.n?(rB.terisi+'/'+rB.n):'–')+
      tab('C','Bagian C',rC.n?(rC.terisi+'/'+rC.n):'–')+
    '</div></div>'+
    bannerAkhir(kd,s);
  h+='<div class="kk-tools"><button class="btn secondary" id="kkUndo"'+(undoIdx()>=0?'':' disabled')+'>↶ Urungkan</button>'+
     (K.bag==='B' && rB.n && rB.terisi<rB.n ? '<button class="btn secondary" id="kkBSemua">✓ Sisanya Benar ('+BOBOT_B+')</button>' : '')+'</div>';
  h+=(K.bag==='B')?bodyB(kd,s):(K.bag==='C')?bodyC(kd,s):bodyA(kd,s);
  h+='<label class="kk-auto"><input type="checkbox" id="kkAutoBag"'+(K.autoBag?' checked':'')+'> Pindah otomatis antar bagian (A → B → C)</label>';
  if(K.bag!=='A'){
    h+='<div class="kk-nav" style="grid-template-columns:1fr;"><button class="btn" id="kkNextBag">🔍 Pilih siswa lain (Enter)</button></div>'+
       '<label class="kk-auto"><input type="checkbox" id="kkAuto"'+(K.auto?' checked':'')+'> Pindah otomatis ke siswa berikutnya urut daftar (tidak disarankan bila koreksi tidak berurutan)</label>';
  }
  h+='</div>';
  el.innerHTML=h;
  if(K.bag!=='A'){
    var nx=el.querySelector('.kk-brow.next, .kk-bc.next');
    if(nx && nx.scrollIntoView){ try{ nx.scrollIntoView({block:'nearest'}); }catch(e){} }
  }
}
