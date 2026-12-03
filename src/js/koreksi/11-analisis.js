/* ---------- Analisis soal ---------- */
function analisisSoal(kd){
  var list=siswaList(), baris=[];
  function tambahA(i){
    var kc=kd.a.charAt(i); if(kc==='-') return;
    var terisi=0, benar=0, salah={};
    list.forEach(function(s){
      var j=jawabSiswa(s.id,kd.n).charAt(i); if(j==='-') return;
      terisi++;
      if(kc==='*'||j===kc) benar++; else salah[j]=(salah[j]||0)+1;
    });
    if(!terisi) return;
    var top='', tm=0;
    Object.keys(salah).forEach(function(k){ if(salah[k]>tm){ tm=salah[k]; top=k; } });
    baris.push({bag:'A', no:String(i+1), n:terisi, pct:Math.round(benar/terisi*100), cat:(top && kc!=='*') ? (top==='X' ? ('paling banyak tidak dijawab ('+tm+' siswa)') : ('salah terbanyak memilih '+top+' ('+tm+' siswa)')) : ''});
  }
  for(var i=0;i<kd.n;i++) tambahA(i);
  [['B',itemsB(kd),BOBOT_B],['C',itemsC(kd),4]].forEach(function(g){
    g[1].forEach(function(x,idx){
      var t=0, sum=0;
      list.forEach(function(s){
        var ch=skorStr(g[0],s.id,g[1].length).charAt(idx); if(ch==='-') return;
        t++; sum+=parseInt(ch,10)||0;
      });
      if(t) baris.push({bag:g[0], no:x.no, n:t, pct:Math.round(sum/(t*g[2])*100), cat:''});
    });
  });
  if(!baris.length) return '';
  var sulit=baris.slice().sort(function(a,b){ return a.pct-b.pct; }).slice(0,5).filter(function(x){ return x.pct<100; });
  var h='<div class="card kk-anal"><h3 style="margin:0 0 6px;">Analisis Soal</h3>';
  h+=sulit.length
    ? '<div class="kk-sulit">Soal tersulit: '+sulit.map(function(x){ return '<b>'+x.bag+x.no+'</b> ('+x.pct+'%)'; }).join(', ')+'. Di bawah 50% layak dibahas ulang.</div>'
    : '<div class="kk-sulit">Semua soal dijawab benar oleh semua siswa yang sudah dinilai.</div>';
  h+='<details><summary style="cursor:pointer;font-weight:700;margin-bottom:6px;">Lihat semua soal</summary><div class="table-wrap"><table><thead><tr><th>Soal</th><th>Dinilai</th><th>Tuntas</th><th></th></tr></thead><tbody>'+
    baris.map(function(x){
      return '<tr><td><b>'+x.bag+x.no+'</b></td><td>'+x.n+'</td><td>'+x.pct+'%</td><td><span class="kk-bar'+(x.pct<50?' bad':'')+'" style="width:'+Math.max(2,Math.round(x.pct*0.9))+'px"></span> <small>'+esc(x.cat)+'</small></td></tr>';
    }).join('')+'</tbody></table></div></details>';
  h+='<div class="kk-info" style="margin:8px 0 0;">Bagian A: persen siswa yang menjawab benar. Bagian B/C: rata-rata skor dibanding skor maksimal soal itu.</div></div>';
  return h;
}
