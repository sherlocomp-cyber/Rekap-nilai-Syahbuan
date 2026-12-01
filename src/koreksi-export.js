/* =========================================================================
   EKSPOR DATA KOREKSI KE EXCEL — modul tambahan (disisipkan otomatis saat build
   oleh scripts/polish.mjs, tepat sebelum </body>, SETELAH koreksi.js).
   Menambah tombol "Ekspor Data Kelas (Excel)" di kartu atas halaman Koreksi Soal.

   Satu file .xlsx untuk Ujian + Mapel + Kelas yang sedang dipilih, berisi sheet:
     Ringkasan      nilai A/B/C + Nilai Akhir + waktu per siswa
     Kunci          kunci Bagian A, kunci isian B, kunci + kriteria skor C, tanda bonus
     A Jawaban      huruf jawaban siswa tiap nomor (X = tidak dijawab) + baris KUNCI
     A Benar-Salah  1 = benar, 0 = salah tiap nomor + jumlah/persen benar per soal
     B Skor, B Benar-Salah   poin 0-2 tiap nomor, dan statusnya (Benar/Sebagian/Salah/Bonus)
     C Skor, C Benar-Salah   skor 0-4 tiap nomor, dan statusnya
     Detail         format panjang (1 baris = 1 siswa x 1 soal), siap untuk pivot table
     Analisis Soal  % tuntas, sebaran pilihan A-D, sebaran skor B/C per soal

   Modul ini HANYA MEMBACA DB.koreksi (tidak mengubah data). Aturan hitung disamakan
   dengan koreksi.js (BOBOT_B, bonus B, nilai A/B/C, Nilai Akhir).
   ========================================================================= */
(function(){
'use strict';
var sec=document.getElementById('page-koreksi');
if(!sec || typeof DB==='undefined' || document.getElementById('kkExportBar')) return;

var BOBOT_B=2; /* sama dengan koreksi.js */

function $(id){ return document.getElementById(id); }
function seg(s){ return String(s==null?'':s).replace(/[.#$\[\]\/]/g,'_'); }
function pad(s,n,ch){ s=String(s||''); while(s.length<n) s+=ch; return s.slice(0,n); }
function toast(m){ try{ showToast(m); }catch(e){ console.log(m); } }
function bulat2(x){ return Math.round(x*100)/100; }
function persen(x){ return Math.round(x*1000)/10; }

/* ---- parser kunci B & C (salinan dari koreksi.js) ---- */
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

function namaUjian(id){
  try{ var u=DB.ujianList.find(function(x){return x.id===id;}); return u?u.nama:''; }catch(e){ return ''; }
}

/* ---- kumpulkan semua data kelas terpilih ---- */
function bangun(S){
  var kel=(DB.kelasList||[]).find(function(k){return k.id===S.kelas;});
  if(!kel) return {err:'Kelas belum dipilih.'};
  var daftar=kel.siswa||[];
  if(!daftar.length) return {err:'Kelas ini belum punya siswa.'};
  var st=DB.koreksi||{};
  var kd=(st.kunci||{})[[seg(S.ujian),seg(S.mapel),seg(kel.kelompok||kel.nama)].join('||')];
  if(!kd) return {err:'Kunci jawaban untuk ujian/mapel/tingkat ini belum ada. Isi kuncinya dulu.'};
  var jk=[seg(S.ujian),seg(S.mapel),seg(S.kelas)].join('||');
  var JA=(st.jawab||{})[jk]||{}, SB=(st.skorB||{})[jk]||{}, SC=(st.skorC||{})[jk]||{}, WT=(st.waktu||{})[jk]||{};
  var n=Math.max(1,Math.min(100,parseInt(kd.n,10)||20));
  var a=pad(kd.a,n,'-'), bb=String(kd.bb||'');
  var itB=itemsB(kd), itC=itemsC(kd), nB=itB.length, nC=itC.length;
  var maks=20;
  try{ var d=getUtsData(S.mapel,S.kelas); if(d&&d.maksBagian) maks=d.maksBagian; }catch(e){}

  /* skor per butir B/C. Bonus B = selalu bernilai penuh (sama seperti koreksi.js) */
  function skorList(items,str,maksSkor,bonusOn){
    var out=[], jml=0, terisi=0;
    for(var q=0;q<items.length;q++){
      var ch=str.charAt(q), bon=!!bonusOn && bb.charAt(q)==='1';
      if(bon) ch=String(maksSkor);
      if(ch==='-'||ch===''){ out.push({skor:null,status:'Belum dinilai'}); continue; }
      var v=parseInt(ch,10)||0; terisi++; jml+=v;
      out.push({skor:v, status: bon?'Bonus':(v>=maksSkor?'Benar':(v>0?'Sebagian':'Salah'))});
    }
    return {list:out, jml:jml, terisi:terisi};
  }

  var rows=daftar.map(function(s,i){
    var jw=pad(JA[s.id],n,'-'), A=[], benarA=0, terisiA=0, q;
    for(q=0;q<n;q++){
      var kc=a.charAt(q), j=jw.charAt(q), skor, status;
      if(j!=='-') terisiA++;
      if(kc==='*'){ skor=1; status='Bonus'; benarA++; }
      else if(j==='-'){ skor=null; status='Belum dinilai'; }
      else if(j==='X'){ skor=0; status='Tidak dijawab'; }
      else if(kc==='-'){ skor=0; status='Kunci kosong'; }
      else if(j===kc){ skor=1; status='Benar'; benarA++; }
      else { skor=0; status='Salah'; }
      A.push({j:(j==='-'?null:j), kc:kc, skor:skor, status:status});
    }
    var RB=skorList(itB,pad(SB[s.id],nB,'-'),BOBOT_B,true);
    var RC=skorList(itC,pad(SC[s.id],nC,'-'),4,false);
    var nilaiA=terisiA ? bulat2(benarA/n*maks) : null;
    var nilaiB=RB.terisi ? bulat2(Math.min(maks,RB.jml)) : null;
    var nilaiC=(RC.terisi && nC) ? bulat2(RC.jml/(nC*4)*maks) : null;
    var akhir=null;
    if(terisiA>=n && nB && RB.terisi>=nB && nC && RC.terisi>=nC){
      akhir=Math.round((Math.round(nilaiA)+Math.round(nilaiB)+Math.round(nilaiC))/(maks*3)*100);
    }
    var w=WT[s.id];
    return {no:i+1, nama:s.nama, A:A, benarA:benarA, terisiA:terisiA, nilaiA:nilaiA,
            B:RB.list, jmlB:RB.jml, terisiB:RB.terisi, nilaiB:nilaiB,
            C:RC.list, jmlC:RC.jml, terisiC:RC.terisi, nilaiC:nilaiC,
            akhir:akhir, waktu:(w&&w.t)?Math.round(+w.d||0):null};
  });
  return {S:S, kel:kel, kd:kd, n:n, a:a, bb:bb, itB:itB, itC:itC, nB:nB, nC:nC, maks:maks, rows:rows, ujian:namaUjian(S.ujian)};
}

/* ---- helper lembar kerja ---- */
function lembar(aoa,opt){
  opt=opt||{};
  var ws=XLSX.utils.aoa_to_sheet(aoa), nk=0, lebar=[];
  aoa.forEach(function(r){ if(r.length>nk) nk=r.length; });
  for(var c=0;c<nk;c++){
    var mx=opt.min||6;
    aoa.forEach(function(r){ if(r[c]!=null) mx=Math.max(mx,String(r[c]).length); });
    lebar.push({wch:Math.min(mx+2,opt.max||38)});
  }
  ws['!cols']=lebar;
  var hr=opt.header||0;
  ws['!freeze']={xSplit:opt.x||0, ySplit:hr+1};
  if(opt.filterTo!=null){
    ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:hr,c:0},e:{r:opt.filterTo,c:Math.max(0,nk-1)}})};
  }
  return ws;
}
function rata(rows,fn){
  var v=rows.map(fn).filter(function(x){return x!=null;});
  return v.length ? bulat2(v.reduce(function(p,q){return p+q;},0)/v.length) : null;
}

function susun(r){
  var wb=XLSX.utils.book_new(); wb.Views=[{RTL:false}];
  var rows=r.rows, n=r.n, kel=r.kel, S=r.S, i, q;
  var tambah=function(nama,ws){ XLSX.utils.book_append_sheet(wb,ws,nama); };

  /* 1) Ringkasan */
  var info=[['Ujian',r.ujian],['Mata Pelajaran',S.mapel],['Kelas',kel.nama],['Maks nilai per bagian',r.maks],['Diekspor',new Date().toLocaleString('id-ID')],[]];
  var hr=info.length;
  var rg=info.concat([['No','Nama','Benar A','Dinilai A','Nilai A','Poin B','Dinilai B','Nilai B','Skor C','Dinilai C','Nilai C','Nilai Akhir','Waktu A (detik)','Status']]);
  rows.forEach(function(s){
    var lengkap=s.akhir!=null;
    rg.push([s.no,s.nama,
      s.terisiA?s.benarA:null, s.terisiA+'/'+n, s.nilaiA,
      s.terisiB?s.jmlB:null, s.terisiB+'/'+r.nB, s.nilaiB,
      s.terisiC?s.jmlC:null, s.terisiC+'/'+r.nC, s.nilaiC,
      s.akhir, s.waktu,
      lengkap?'Lengkap':'Belum lengkap']);
  });
  rg.push([]);
  rg.push([null,'Rata-rata kelas',null,null,rata(rows,function(s){return s.nilaiA;}),null,null,rata(rows,function(s){return s.nilaiB;}),null,null,rata(rows,function(s){return s.nilaiC;}),rata(rows,function(s){return s.akhir;}),null,null]);
  tambah('Ringkasan',lembar(rg,{header:hr,x:2,filterTo:hr+rows.length}));

  /* 2) Kunci */
  var kn=[['Bagian','No','Kunci','Bonus','Skor 4','Skor 3','Skor 2','Skor 1','Skor 0']];
  for(q=0;q<n;q++){
    var kc=r.a.charAt(q);
    kn.push(['A',q+1,kc==='*'?'BONUS':(kc==='-'?null:kc),kc==='*'?'Ya':null]);
  }
  r.itB.forEach(function(x,idx){ kn.push(['B',+x.no,x.teks,r.bb.charAt(idx)==='1'?'Ya':null]); });
  r.itC.forEach(function(x){ kn.push(['C',+x.no,x.kunci,null,x.kr[4]||null,x.kr[3]||null,x.kr[2]||null,x.kr[1]||null,x.kr[0]||null]); });
  tambah('Kunci',lembar(kn,{max:60}));

  /* 3) A Jawaban */
  var hA=['No','Nama'], hAB=['No','Nama'];
  for(q=0;q<n;q++){ hA.push(q+1); hAB.push(q+1); }
  hAB.push('Benar','Nilai A');
  var aj=[hA], kr=['','KUNCI'];
  for(q=0;q<n;q++){ var k=r.a.charAt(q); kr.push(k==='*'?'BONUS':(k==='-'?null:k)); }
  aj.push(kr);
  rows.forEach(function(s){ aj.push([s.no,s.nama].concat(s.A.map(function(e){ return e.j; }))); });
  tambah('A Jawaban',lembar(aj,{x:2,min:4,max:30}));

  /* 4) A Benar-Salah (+ jumlah & persen benar per soal) */
  var ab=[hAB];
  rows.forEach(function(s){ ab.push([s.no,s.nama].concat(s.A.map(function(e){ return e.skor; }),[s.terisiA?s.benarA:null,s.nilaiA])); });
  ab.push([]);
  var jb=[null,'Jumlah benar'], pb=[null,'% benar (dari yang dinilai)'];
  for(q=0;q<n;q++){
    var din=0, ok=0;
    rows.forEach(function(s){ var e=s.A[q]; if(e.j==null) return; din++; if(e.skor===1) ok++; });
    jb.push(din?ok:null); pb.push(din?persen(ok/din):null);
  }
  ab.push(jb); ab.push(pb);
  tambah('A Benar-Salah',lembar(ab,{x:2,min:4,max:30}));

  /* 5) B & C: skor + status tiap nomor */
  function lembarBC(kode,items,maksSkor,kolom,namaNilai){
    if(!items.length) return;
    var h=['No','Nama'];
    items.forEach(function(x,idx){ h.push(kode+x.no+((kode==='B'&&r.bb.charAt(idx)==='1')?' (Bonus)':'')); });
    var hs=h.slice(), hst=h.slice();
    hs.push('Total Skor',namaNilai); hst.push('Benar penuh','Sebagian','Salah');
    var sk=[hs], stt=[hst];
    rows.forEach(function(s){
      var L=s[kode], terisi=s['terisi'+kode];
      sk.push([s.no,s.nama].concat(L.map(function(e){return e.skor;}),[terisi?s['jml'+kode]:null,s['nilai'+kode]]));
      var penuh=0,sbg=0,sal=0;
      L.forEach(function(e){ if(e.skor==null) return; if(e.skor>=maksSkor) penuh++; else if(e.skor>0) sbg++; else sal++; });
      stt.push([s.no,s.nama].concat(L.map(function(e){return e.status;}),[terisi?penuh:null,terisi?sbg:null,terisi?sal:null]));
    });
    tambah(kode+' Skor',lembar(sk,{x:2,min:5,max:14}));
    tambah(kode+' Benar-Salah',lembar(stt,{x:2,min:7,max:16}));
  }
  lembarBC('B',r.itB,BOBOT_B,'B','Nilai B');
  lembarBC('C',r.itC,4,'C','Nilai C');

  /* 6) Detail (format panjang untuk pivot table) */
  var dt=[['Ujian','Mapel','Kelas','No Absen','Nama','Bagian','No Soal','Jawaban Siswa','Kunci','Skor','Skor Maks','Status']];
  rows.forEach(function(s){
    s.A.forEach(function(e,idx){
      dt.push([r.ujian,S.mapel,kel.nama,s.no,s.nama,'A',idx+1,e.j==null?null:(e.j==='X'?'(kosong)':e.j),e.kc==='*'?'BONUS':(e.kc==='-'?null:e.kc),e.skor,1,e.status]);
    });
    s.B.forEach(function(e,idx){
      dt.push([r.ujian,S.mapel,kel.nama,s.no,s.nama,'B',+r.itB[idx].no,null,r.itB[idx].teks,e.skor,BOBOT_B,e.status]);
    });
    s.C.forEach(function(e,idx){
      dt.push([r.ujian,S.mapel,kel.nama,s.no,s.nama,'C',+r.itC[idx].no,null,r.itC[idx].kunci,e.skor,4,e.status]);
    });
  });
  tambah('Detail',lembar(dt,{x:5,filterTo:dt.length-1,max:30}));

  /* 7) Analisis Soal */
  var an=[['Bagian','No Soal','Kunci','Jml Dinilai','Jml Skor Penuh','% Skor Penuh','% Capaian','Pilih A','Pilih B','Pilih C','Pilih D','Tidak Dijawab','Skor 0','Skor 1','Skor 2','Skor 3','Skor 4','Rata-rata Skor']];
  for(q=0;q<n;q++){
    var kk=r.a.charAt(q), cnt={A:0,B:0,C:0,D:0,X:0}, dn=0, pn=0;
    rows.forEach(function(s){
      var e=s.A[q]; if(e.j==null) return;
      dn++; if(e.status==='Benar'||e.status==='Bonus') pn++;
      if(cnt[e.j]!=null) cnt[e.j]++;
    });
    an.push(['A',q+1,kk==='*'?'BONUS':(kk==='-'?null:kk),dn,pn,dn?persen(pn/dn):null,dn?persen(pn/dn):null,cnt.A,cnt.B,cnt.C,cnt.D,cnt.X,null,null,null,null,null,null]);
  }
  function analisisBC(kode,items,maksSkor){
    items.forEach(function(x,idx){
      var dn=0, pn=0, sum=0, dist=[0,0,0,0,0];
      rows.forEach(function(s){
        var e=s[kode][idx]; if(!e||e.skor==null) return;
        dn++; sum+=e.skor; if(e.skor>=maksSkor) pn++;
        if(e.skor>=0&&e.skor<=4) dist[e.skor]++;
      });
      var d5=dist.map(function(v,sc){ return sc<=maksSkor ? v : null; });
      an.push([kode,+x.no,kode==='B'?x.teks:x.kunci,dn,pn,dn?persen(pn/dn):null,dn?persen(sum/(dn*maksSkor)):null,null,null,null,null,null].concat(d5,[dn?bulat2(sum/dn):null]));
    });
  }
  analisisBC('B',r.itB,BOBOT_B);
  analisisBC('C',r.itC,4);
  tambah('Analisis Soal',lembar(an,{filterTo:an.length-1,max:40}));
  return wb;
}

function ekspor(){
  var S={ujian:($('kkUjian')||{}).value||'', mapel:($('kkMapel')||{}).value||'', kelas:($('kkKelas')||{}).value||''};
  if(!S.ujian||!S.mapel||!S.kelas){ toast('Pilih ujian, mapel, dan kelas dulu.'); return; }
  var r;
  try{ r=bangun(S); }catch(e){ console.error(e); toast('Gagal menyusun data: '+e.message); return; }
  if(r.err){ toast(r.err); return; }
  toast('Menyiapkan file Excel…');
  muatPustaka_('xlsx').then(function(){
    try{
      var wb=susun(r);
      var nama=['Koreksi',r.ujian,S.mapel,r.kel.nama].join('_').replace(/[^\w\-]+/g,'_').replace(/_+/g,'_').slice(0,80);
      XLSX.writeFile(wb,nama+'.xlsx');
    }catch(e){ console.error(e); toast('Gagal membuat file Excel: '+e.message); }
  }).catch(function(e){ console.error(e); toast('Pustaka Excel gagal dimuat. Cek internet lalu coba lagi.'); });
}

/* ---- tombol di kartu atas halaman Koreksi Soal (di luar #kkBody, jadi tidak ikut terhapus saat render) ---- */
var kartu=sec.querySelector('.card');
if(!kartu) return;
var bar=document.createElement('div');
bar.id='kkExportBar';
bar.style.cssText='margin-top:12px;padding-top:12px;border-top:1px solid var(--garis);';
bar.innerHTML='<div class="btn-row"><button type="button" class="btn secondary" id="kkExportXlsx">📊 Ekspor Data Kelas (Excel)</button></div>'+
  '<div class="kk-info" style="margin:8px 0 0;">Satu file untuk ujian, mapel, dan kelas yang dipilih: kunci jawaban, jawaban tiap nomor Bagian A beserta benar/salah, skor &amp; status tiap nomor Bagian B dan C, ringkasan nilai, dan analisis soal.</div>';
kartu.appendChild(bar);
$('kkExportXlsx').addEventListener('click',ekspor);
})();
