/* ---------- Kerangka halaman ---------- */
var sec=document.createElement('section'); sec.className='page'; sec.id='page-koreksi';
sec.innerHTML=
'<div class="card"><h2>Koreksi Soal</h2>'+
'<div class="sub">Pilih ujian, mapel, kelas, lalu siswa. <b>Bagian A</b> diketik cepat dengan keyboard <b>Q=A, W=B, E=C, R=D</b> atau tombol besar. <b>Bagian B</b> (tiap soal 0, 1, atau 2 poin; keyboard <b>0/1/2</b>) &amp; <b>C</b> (skor 0-4) dinilai di tab masing-masing, kunci tampil di tiap soal. Nilai akhir muncul di atas bila A, B, C sudah terisi semua.</div>'+
'<div class="row">'+
'<div class="field"><label>Ujian</label><select id="kkUjian" class="sel-ujian"></select></div>'+
'<div class="field"><label>Mata Pelajaran</label><select id="kkMapel"></select></div>'+
'<div class="field"><label>Kelas</label><select id="kkKelas"></select></div>'+
'</div></div>'+
'<div id="kkBody"></div>';
var main=document.querySelector('main');
(main||document.body).appendChild(sec);
if(PAGES.indexOf('koreksi')<0) PAGES.push('koreksi');
if(typeof DASH_TILE_INFO!=='undefined') DASH_TILE_INFO.koreksi={ic:'✅',label:'Koreksi Soal'};

/* menu: sidebar, lembar "Semua Menu", beranda */
(function(){
  var ikon='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>';
  var sb=document.querySelector('.sidebar-nav button[data-page="harian"]');
  if(sb){ var b=document.createElement('button'); b.setAttribute('data-page','koreksi');
    b.innerHTML='<span class="nav-icon" aria-hidden="true">'+ikon+'</span><span>Koreksi Soal</span>'; b.title='Koreksi Soal'; b.setAttribute('aria-label','Koreksi Soal'); sb.after(b); }
  var sh=document.querySelector('#moreSheet button[data-page="harian"]');
  if(sh){ var b2=document.createElement('button'); b2.setAttribute('data-page','koreksi'); b2.setAttribute('popovertarget','moreSheet');
    b2.innerHTML='<span>'+ikon+'</span>Koreksi Soal'; sh.after(b2); }
  var dt=document.querySelector('.dash-tile[data-page="harian"]');
  if(dt){ var b3=document.createElement('button'); b3.className='dash-tile'; b3.setAttribute('data-page','koreksi'); b3.setAttribute('aria-label','Buka Koreksi Soal');
    b3.innerHTML='<span class="dash-tile-ic">'+ikon+'</span><span class="dash-tile-label">Koreksi Soal</span><span class="dash-tile-badge" id="tileBadge-koreksi"></span>'; dt.after(b3); }
})();

