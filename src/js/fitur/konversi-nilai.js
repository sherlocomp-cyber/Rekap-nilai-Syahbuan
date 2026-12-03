/* =========================================================================
   KONVERSI NILAI TUGAS -> SKALA 100
   ========================================================================= */
function convertNilai(tugas, raw){
  if(raw===null || raw===undefined || raw==='') return null;
  if(tugas.jenis==='skala'){
    const n = Number(raw);
    if(isNaN(n)) return null;
    return Math.round((n/tugas.skalaMax)*10000)/100;
  }
  if(tugas.jenis==='checklist'){
    if(raw==='ya') return tugas.checklistNilai;
    if(raw==='tidak') return (tugas.checklistNilaiTidak!==undefined && tugas.checklistNilaiTidak!==null) ? tugas.checklistNilaiTidak : 0;
    return null;
  }
  if(tugas.jenis==='predikat'){
    const idx = PREDIKAT_LEVELS.indexOf(raw);
    if(idx<0) return null;
    const step = (tugas.predikatAtas - tugas.predikatBawah) / (PREDIKAT_LEVELS.length-1);
    return Math.round((tugas.predikatAtas - idx*step)*100)/100;
  }
  if(tugas.jenis==='angka' || tugas.jenis==='skorsoal'){
    const n = Number(String(raw).replace(',','.'));
    if(isNaN(n)) return null;
    const maks = tugas.jenis==='angka' ? (Number(tugas.nilaiMaks)||100) : (Number(tugas.jumlahSoal)||1);
    return Math.round((Math.min(Math.max(n,0),maks)/maks)*10000)/100;
  }
  if(isPilihan_(tugas.jenis)){
    const o = pilihanOpts_(tugas).find(x=>x.l===raw);
    return o ? o.n : null;
  }
  return null;
}

// Tugas kelompok + nilai individu berbeda:
// nilai akhir siswa = (nilai kelompok + nilai individu) / 2.
// Nilai individu tetap disimpan di nilaiHarian[tugas][nama] (t.ind[nama] = penanda),
// nilai kelompoknya disimpan di t.indG[nama] agar tidak hilang.
function kelRawUntuk_(t, nama){
  const rec = DB.nilaiHarian[t.id] || {};
  if(t.indG && t.indG[nama]!==undefined) return t.indG[nama];
  if(!hnLindung_(t, nama)) return rec[nama];
  const kk = t.kelompokSiswa || {};
  for(const kid in kk){
    const d = kk[kid]; if(!d || !d.anggota) continue;
    const list = getSiswaList(kid), sw = list.find(x=>x.nama===nama); if(!sw) continue;
    const no = d.anggota[siswaKey_(sw)]; if(!no) continue;
    const o = list.find(x=> x.nama!==nama && d.anggota[siswaKey_(x)]===no && !hnLindung_(t, x.nama));
    return o ? rec[o.nama] : null;
  }
  return null;
}
function nilaiAkhirDari_(t, nama, rawInd){
  const sc = convertNilai(t, rawInd);
  if(sc===null) return null;
  const g = convertNilai(t, kelRawUntuk_(t, nama));
  return g===null ? sc : Math.round((g+sc)/2*100)/100;
}
function nilaiAkhir_(t, nama){
  const raw = (DB.nilaiHarian[t.id]||{})[nama];
  return (t.ind && t.ind[nama]) ? nilaiAkhirDari_(t, nama, raw) : convertNilai(t, raw);
}

