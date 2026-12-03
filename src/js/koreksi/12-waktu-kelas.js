/* ---------- Waktu koreksi per bagian & perkiraan satu kelas ----------
   Rata-rata per siswa tiap bagian = total waktu siswa yang bagiannya SUDAH selesai dan terukur / jumlah siswa itu.
   Perkiraan satu kelas = rata-rata x jumlah siswa kelas. Sisa waktu = untuk siswa yang bagiannya belum selesai
   (siswa yang sudah sebagian dikurangi waktu yang sudah terpakai).
   Bagian yang belum punya data waktu sama sekali memakai asumsi awal (detik per soal) di DTK_SOAL, ditandai "asumsi". */
var DTK_SOAL = { A:4, B:8, C:30 };
function ringkasWaktu(kd){
  var list=siswaList(), N=list.length, out={N:N, bag:{}, total:0, sisa:0, asumsi:false};
  ['A','B','C'].forEach(function(bg){
    var n=nBag(kd,bg);
    if(!n){ out.bag[bg]={ada:false}; return; }
    var tot=0, jml=0, belum=0;
    list.forEach(function(s){
      var done=selesaiBag(kd,s.id,bg), dt=detikWaktu(s.id,done,bg);
      if(done){ if(dt!=null){ tot+=dt; jml++; } } else belum++;
    });
    /* stopwatch baru jalan setelah soal pertama diisi, jadi yang terukur n-1 soal: dikalikan n/(n-1) agar adil */
    var rata=jml?(tot/jml)*(n>1?n/(n-1):1):n*DTK_SOAL[bg], asumsi=!jml, sisa=0;
    list.forEach(function(s){
      if(selesaiBag(kd,s.id,bg)) return;
      var dt=detikWaktu(s.id,false,bg);
      sisa+=Math.max(0, rata-(dt||0));
    });
    if(asumsi) out.asumsi=true;
    out.bag[bg]={ada:true, n:n, jml:jml, tot:tot, rata:rata, asumsi:asumsi, belum:belum, kelas:rata*N, sisa:sisa};
    out.total+=rata*N; out.sisa+=sisa;
  });
  return out;
}
function kartuWaktu(kd){
  var w=ringkasWaktu(kd); if(!w.N) return '';
  var baris=['A','B','C'].map(function(bg){
    var o=w.bag[bg];
    if(!o.ada) return '<tr><td>Bagian '+bg+'</td><td colspan="5"><small>kunci belum ada</small></td></tr>';
    return '<tr><td>Bagian '+bg+'</td><td>'+o.n+'</td><td>'+(o.jml?o.jml+' siswa':'–')+'</td>'+
      '<td><b>'+fmtWaktu(o.rata)+'</b>'+(o.asumsi?' <small>(asumsi)</small>':'')+'</td>'+
      '<td>'+fmtLama(o.kelas)+'</td><td>'+(o.belum?fmtLama(o.sisa)+' <small>('+o.belum+' siswa)</small>':'✓ selesai')+'</td></tr>';
  }).join('');
  return '<div class="card kk-hasil"><h3 style="margin:0 0 6px;">Waktu Koreksi &amp; Perkiraan Satu Kelas</h3>'+
    '<div class="table-wrap"><table><thead><tr><th>Bagian</th><th>Soal</th><th>Terukur</th><th>Rata-rata / siswa</th><th>Perkiraan '+w.N+' siswa</th><th>Sisa waktu</th></tr></thead><tbody>'+baris+
    '<tr><td><b>Total</b></td><td></td><td></td><td><b>'+fmtWaktu(w.total/w.N)+'</b></td><td><b>'+fmtLama(w.total)+'</b></td><td><b>'+(w.sisa>0?fmtLama(w.sisa):'✓ selesai')+'</b></td></tr></tbody></table></div>'+
    '<div class="kk-info" style="margin:8px 0 0;">Waktu mulai terhitung saat soal pertama tiap bagian diisi; jeda lebih dari '+IDLE_MAX+' dtk dihitung '+IDLE_MAX+' dtk. Rata-rata sudah ditambah koreksi untuk soal pertama yang tidak terukur (× soal/(soal−1)), jadi sedikit lebih besar dari angka di tabel bawah. Perkiraan = rata-rata per siswa × '+w.N+' siswa'+
    (w.asumsi?'. Bagian bertanda <b>asumsi</b> belum punya data, dipakai '+DTK_SOAL.A+' dtk/soal (A), '+DTK_SOAL.B+' dtk/soal (B), '+DTK_SOAL.C+' dtk/soal (C); akan diganti data nyata setelah ada siswa yang selesai.':'')+'</div></div>';
}
function tabelHasil(){
  var kd=getKunci(false), el=$('kkHasil'); if(!el||!kd) return;
  var rows=siswaTerurut().map(function(x){
    var s=x.s;
    var r=hitung(kd,jawabSiswa(s.id,kd.n)), rb=ringkasBC('B',kd,s.id), rc=ringkasBC('C',kd,s.id), ak=nilaiAkhirSiswa(kd,s.id);
    function wk(bg){
      if(!nBag(kd,bg)) return '–';
      var done=selesaiBag(kd,s.id,bg), dt=detikWaktu(s.id,done,bg);
      return dt==null?'–':fmtWaktu(dt)+(done?'':' …');
    }
    return '<tr><td>'+x.absen+'</td><td>'+(x.ke||'–')+'</td><td>'+esc(s.nama)+'</td><td>'+(r.terisi?r.benar+' / '+kd.n:'–')+'</td><td>'+(r.terisi?nilaiA(r.benar,kd.n):'–')+'</td><td>'+(rb.terisi?rb.nilai:'–')+'</td><td>'+(rc.terisi?rc.nilai:'–')+'</td><td><b>'+(ak?ak.akhir:'–')+'</b></td><td>'+wk('A')+'</td><td>'+wk('B')+'</td><td>'+wk('C')+'</td></tr>';
  }).join('');
  el.innerHTML=kartuWaktu(kd)+'<div class="card kk-hasil"><h3 style="margin:0 0 6px;">Hasil Koreksi</h3><div class="table-wrap"><table><thead><tr><th>No</th><th>Urutan Koreksi</th><th>Nama</th><th>Benar A</th><th>Nilai A</th><th>Nilai B</th><th>Nilai C</th><th>Nilai Akhir</th><th>Waktu A</th><th>Waktu B</th><th>Waktu C</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<div class="btn-row" style="margin-top:10px;"><button class="btn" id="kkKirim">Terapkan Nilai A, B &amp; C ke menu Nilai UTS/STS</button></div>'+
    '<div class="kk-info">Hanya bagian yang sudah ada isinya yang dikirim. Nilai dibulatkan ke bilangan bulat karena pilihan di tabel UTS/STS berupa angka bulat. Nilai Akhir = total A+B+C ÷ (maks × 3) × 100, sama seperti di menu UTS/STS (katrol dihitung di sana).</div></div>'+
    analisisSoal(kd);
}
function segarkan(){ daftarSiswa(); panelKoreksi(); tabelHasil(); }

