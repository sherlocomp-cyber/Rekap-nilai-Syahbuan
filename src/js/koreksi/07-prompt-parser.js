/* ---------- Prompt master + parser ---------- */
function promptMaster(){
  var kel = kelasObj();
  return [
    'Kamu adalah penyusun kunci jawaban ujian sekolah (Madrasah Ibtidaiyah).',
    'Mapel: '+(K.mapel||'-')+' | Ujian: '+(namaUjian()||'-')+' | Kelas: '+(kel?kel.nama:'-'),
    '',
    'Saya melampirkan soal ujian. Kerjakan SEMUA soal dengan teliti, tentukan jawaban yang benar, lalu keluarkan HANYA satu blok kode dengan format PERSIS di bawah ini, tanpa penjelasan, tanpa teks lain di luar blok.',
    '',
    '```',
    '#KUNCI',
    'A',
    '1 B',
    '2 D',
    '3 A',
    'B',
    '1 | kunci isian singkat',
    '2 | kunci isian singkat',
    'C',
    '1 | KUNCI: jawaban ideal singkat | 4: sempurna, memuat semua poin kunci | 3: kurang sedikit (satu poin kurang/keliru) | 2: separuh benar | 1: hanya sedikit benar | 0: kosong atau salah',
    '#AKHIR',
    '```',
    '',
    'ATURAN:',
    '1. Bagian A = pilihan ganda. Satu baris per nomor: "nomor spasi huruf" (huruf besar A/B/C/D saja).',
    '2. Jika sebuah soal PG ambigu, tidak punya jawaban benar, atau ada dua jawaban benar, tulis BONUS sebagai jawabannya (contoh: "7 BONUS").',
    '3. Bagian B = isian. Satu baris per nomor: "nomor | kunci" (kunci singkat, tanpa baris baru).',
    '4. Bagian C = uraian/esai. Satu baris per nomor, TETAP SATU BARIS, dengan format: "nomor | KUNCI: jawaban ideal | 4: ... | 3: ... | 2: ... | 1: ... | 0: ...". Nilai maksimal tiap soal = 4. Skor 4 = jawaban sempurna, 3 = kurang sedikit, 2 = separuh benar, 1 = sedikit benar, 0 = kosong/salah. Tulis kriteria SPESIFIK sesuai soal (poin apa yang harus ada untuk tiap skor), bukan kalimat umum. Gunakan tanda "|" hanya sebagai pemisah di format ini.',
    '5. Nomor mengikuti nomor soal di lembar soal. Jika suatu bagian tidak ada, tulis huruf bagiannya lalu satu baris "-".',
    '6. Jika ragu pada suatu jawaban PG, tetap pilih yang paling mungkin; jangan menulis tanda tanya.',
    '7. Jangan menambah judul, komentar, atau penjelasan apa pun di luar blok.'
  ].join('\n');
}
function namaUjian(){
  try{ var u=DB.ujianList.find(function(x){return x.id===K.ujian;}); return u?u.nama:''; }catch(e){ return ''; }
}
/* Mengembalikan {n,a,b,c,jmlA,jmlB,jmlC} atau null kalau tak ada bagian A */
function parseKunci(teks){
  var t=String(teks||'').replace(/\r/g,'').replace(/```[a-z]*/gi,'');
  var m=t.match(/#KUNCI([\s\S]*?)(?:#AKHIR|$)/i);
  if(m) t=m[1];
  var bagian=null, A={}, B={}, C={}, lines=t.split('\n');
  lines.forEach(function(raw){
    var ln=raw.trim(); if(!ln) return;
    var h=ln.match(/^(?:bagian\s*)?([ABC])\s*[:.)\]]?\s*$/i);
    if(h){ bagian=h[1].toUpperCase(); return; }
    if(!bagian) return;
    var r=ln.match(/^(\d{1,3})\s*[.)=:|\-]?\s*(.*)$/);
    if(!r) return;
    var no=parseInt(r[1],10), isi=r[2].replace(/^\|\s*/,'').trim();
    if(!no || no>100 || !isi || isi==='-') return;
    if(bagian==='A'){
      if(/^(bonus|semua)/i.test(isi)) A[no]='*';
      else { var l=isi.match(/^\W*([A-Da-d])(?![A-Za-z])/); if(l) A[no]=l[1].toUpperCase(); }
    } else if(bagian==='B'){ B[no]=isi; }
    else { C[no]=isi; }
  });
  var nomorA=Object.keys(A).map(Number);
  if(!nomorA.length) return null;
  var n=Math.max.apply(null,nomorA), a='';
  for(var i=1;i<=n;i++) a+=(A[i]||'-');
  function gabung(o){ return Object.keys(o).map(Number).sort(function(x,y){return x-y;}).map(function(k){return k+' | '+o[k];}).join('\n'); }
  return {n:n,a:a,b:gabung(B),c:gabung(C),jmlA:nomorA.length,jmlB:Object.keys(B).length,jmlC:Object.keys(C).length};
}

/* ---------- Clipboard ---------- */
function salin(teks){
  function cadangan(){
    var ta=document.createElement('textarea'); ta.value=teks; ta.style.cssText='position:fixed;left:-9999px;top:0;';
    document.body.appendChild(ta); ta.focus(); ta.select();
    var ok=false; try{ ok=document.execCommand('copy'); }catch(e){}
    ta.remove(); return ok;
  }
  if(navigator.clipboard && navigator.clipboard.writeText){
    return navigator.clipboard.writeText(teks).then(function(){return true;}, function(){return cadangan();});
  }
  return Promise.resolve(cadangan());
}

