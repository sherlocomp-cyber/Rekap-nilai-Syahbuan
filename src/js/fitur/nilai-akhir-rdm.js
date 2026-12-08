/* =========================================================================
   NILAI AKHIR RDM = (2 x rata-rata Sumatif + 1 x SAS) / 3, dan TP tambahan.
   TP tambahan: nilai akhir terendah dari 2 kelas naik ke batas bawah, siswa
   lain naik secara linear (urutan tetap, tidak ada yang turun, maks 100).
   SAS (opsional): hanya dinaikkan untuk siswa yang masih di bawah batas bawah.
   ========================================================================= */
// Semua nilai yang ditulis ke template dijaga 0..100
const rdmSetAsli_ = rdmSet_;
rdmSet_ = function(xml, ref, val, tipe){
  if(ref.charAt(0)==='F') val = Math.max(0, Math.min(100, val));
  return rdmSetAsli_(xml, ref, val, tipe);
};

async function naBaca_(){
  const files = [...rdmEl_('naFile').files];
  if(!files.length) throw new Error('Pilih file nilai Sumatif dan SAS.');
  const kelas = {}; let mapel = null;
  for(const f of files){
    const d = await rdmBaca_(f);
    if(mapel===null) mapel = d.mapel;
    if(d.mapel!==mapel) throw new Error(`${f.name}: mapelnya berbeda dari file lain.`);
    const k = kelas[d.kelas] || (kelas[d.kelas] = {siswa: new Map(), tp: new Set()});
    d.sheets.forEach(sh=>{
      const sas = /^SAS/i.test(sh.nama), m = sh.nama.match(/^(?:SUM\s*)?(\d+)$/i);
      if((!sas && !m) || !sh.siswa.some(x=>x.nilai!==null)) return;
      const kunci = sas ? 'sas' : +m[1];
      if(!sas) k.tp.add(kunci);
      sh.siswa.forEach(x=>{
        const s = k.siswa.get(x.id) || {id: x.id, nama: x.nama, nilai: {}};
        k.siswa.set(x.id, s);
        if(x.nilai===null) return;
        if(x.nilai<0 || x.nilai>100) throw new Error(`${f.name}: nilai ${x.nama} di luar 0-100.`);
        if(s.nilai[kunci]!==undefined && s.nilai[kunci]!==x.nilai)
          throw new Error(`Kelas ${d.kelas}: ${sas ? 'SAS' : 'TP '+kunci} punya dua nilai berbeda untuk ${x.nama}. Pakai satu file saja.`);
        s.nilai[kunci] = x.nilai;
      });
    });
  }
  const nama = Object.keys(kelas).sort();
  if(nama.length>2 || new Set(nama.map(n=>parseInt(n,10))).size>1) throw new Error('Pilih file dari maksimal 2 kelas setingkat.');
  nama.forEach(n=>{
    const k = kelas[n];
    if(!k.tp.size) throw new Error(`Kelas ${n}: belum ada file nilai Sumatif.`);
    k.siswa.forEach(s=>{
      const tp = [...k.tp].map(i=>s.nilai[i]);
      s.lengkap = s.nilai.sas!==undefined && tp.every(v=>v!==undefined);
      if(!s.lengkap) return;
      s.n = tp.length; s.jml = tp.reduce((a,b)=>a+b,0); s.sas = s.nilai.sas;
      s.na = (2*s.jml/s.n + s.sas)/3;
    });
  });
  return {kelas, nama, mapel};
}

// Hitung TP tambahan dan/atau SAS baru; mengembalikan jumlah TP baru (k, 0 = TP dimatikan)
function naRencana_(data, bawah, atas, maksK, pakaiTP, pakaiSAS){
  const semua = data.nama.flatMap(n=> [...data.kelas[n].siswa.values()].filter(s=>s.lengkap));
  if(!semua.length) throw new Error('Belum ada siswa dengan nilai lengkap.');
  const min = Math.min(...semua.map(s=>s.na)), max = Math.max(...semua.map(s=>s.na));
  const lo = Math.max(bawah, min), hi = Math.max(atas, max, lo);
  semua.forEach(s=>{
    s.target = max>min ? lo + (s.na-min)/(max-min)*(hi-lo) : lo;
  });
  const nilaiTP = (s,t,k)=> ((s.n+k)*(3*t - s.sas)/2 - s.jml)/k;   // nilai TP agar nilai akhir = t
  const puncak = (s,k)=> (2*(s.jml+100*k)/(s.n+k) + s.sas)/3;      // nilai akhir bila TP baru 100
  // Jumlah TP = paling sedikit yang membuat semua siswa (yang mungkin) mencapai batas bawah
  const bisa = semua.filter(s=> puncak(s,maksK)>=lo);
  let k = pakaiTP ? 1 : 0;
  while(pakaiTP && k<maksK && !bisa.every(s=> Math.max(s.na, puncak(s,k))>=lo)) k++;
  // Target yang mustahil diturunkan, tanpa membalik urutan nilai akhir
  let plafon = Infinity;
  [...semua].sort((a,b)=> b.na-a.na).forEach(s=>{
    plafon = Math.min(plafon, s.target, Math.max(s.na, puncak(s,k)));
    s.target = Math.max(s.na, plafon);
  });
  semua.forEach(s=>{
    s.tpBaru = k ? Math.max(0, Math.min(100, Math.ceil(nilaiTP(s,s.target,k) - 1e-9))) : 0;
    const rata = (s.jml + k*s.tpBaru)/(s.n+k);
    s.sasBaru = s.sas;
    if(pakaiSAS && Math.round((2*rata + s.sas)/3)<bawah)
      s.sasBaru = Math.min(100, Math.max(s.sas, Math.ceil(3*bawah - 2*rata - 1e-9)));
    s.naBaru = (2*rata + s.sasBaru)/3;
  });
  return k;
}

function naTabel_(data, batas, k, sas){
  const baru = k>0 || sas;
  const f = v=> Math.round(v*10)/10;
  const tanda = v=> Math.round(v)<batas ? `<td class="bad"><strong>⚠️ ${Math.round(v)}</strong></td>` : `<td class="ok">${Math.round(v)}</td>`;
  return data.nama.map(n=>{
    const a = [...data.kelas[n].siswa.values()];
    const kurang = a.filter(s=> s.lengkap && Math.round(baru ? s.naBaru : s.na)<batas).length;
    const belum = a.filter(s=>!s.lengkap).length;
    return `<h4 style="margin:12px 0 4px;">Kelas ${escapeHtml(n)}: ${kurang} siswa di bawah ${batas}${belum ? `, ${belum} nilai belum lengkap` : ''}</h4>
      <div class="table-wrap"><table><thead><tr><th>Nama</th><th>Sumatif</th><th>SAS</th><th>Nilai Akhir</th>${k ? '<th>TP baru</th>' : ''}${sas ? '<th>SAS baru</th>' : ''}${baru ? '<th>Akhir baru</th>' : ''}</tr></thead><tbody>${a.map(s=> s.lengkap
        ? `<tr><td class="nama">${escapeHtml(s.nama)}</td><td>${f(s.jml/s.n)}</td><td>${s.sas}</td>${tanda(s.na)}${k ? `<td>${s.tpBaru}</td>` : ''}${sas ? `<td>${s.sasBaru!==s.sas ? `<strong>${s.sasBaru}</strong>` : s.sas}</td>` : ''}${baru ? tanda(s.naBaru) : ''}</tr>`
        : `<tr><td class="nama">${escapeHtml(s.nama)}</td><td class="bad" colspan="${3 + (k?1:0) + (sas?1:0) + (baru?1:0)}">⚠️ belum lengkap, tidak dihitung</td></tr>`).join('')}</tbody></table></div>`;
  }).join('');
}

async function naProses_(terapkan){
  const hasil = rdmEl_('naHasil');
  hasil.textContent = 'Memproses…';
  const angka = (id, a, b)=>{
    const v = Number(rdmEl_(id).value);
    if(rdmEl_(id).value==='' || !(v>=a && v<=b)) throw new Error(`Isian "${rdmEl_(id).dataset.label}" harus ${a} sampai ${b}.`);
    return v;
  };
  const data = await naBaca_(), kkm = angka('naKKM',0,100);
  if(!terapkan){ hasil.innerHTML = naTabel_(data, kkm, 0, false); return; }
  const pakaiTP = rdmEl_('naPakaiTP').checked, pakaiSAS = rdmEl_('naPakaiSAS').checked;
  if(!pakaiTP && !pakaiSAS) throw new Error('Hidupkan TP tambahan atau ubah SAS terlebih dahulu.');
  const bawah = angka('naBawah',0,100), atas = pakaiTP ? angka('naAtas',bawah,100) : bawah;
  const k = naRencana_(data, bawah, atas, pakaiTP ? Math.round(angka('naMaks',1,10)) : 0, pakaiTP, pakaiSAS);
  const tpl = {};
  for(const f of (k ? rdmEl_('naTpl').files : [])){ const d = await rdmBaca_(f); if(d.mapel===data.mapel) tpl[d.kelas] = {d, f}; }
  const materi = rdmEl_('naMateri').value.trim();
  const siap = [];
  // Siapkan semua kelas dulu, baru unduh, supaya tidak ada hasil setengah jadi
  for(const n of (k ? data.nama : [])){
    if(!tpl[n]) throw new Error(`Template Sumatif kosong untuk kelas ${n} belum dipilih (mapel harus sama).`);
    const {d, f} = tpl[n], w = rdmPenulis_(d), mulai = Math.max(...data.kelas[n].tp) + 1;
    for(let no=mulai; no<mulai+k; no++){
      const sh = d.sheets.find(s=> new RegExp('^SUM\\s*'+no+'$','i').test(s.nama));
      if(!sh) throw new Error(`Template kelas ${n} tidak punya sheet SUM ${no}.`);
      if(sh.siswa.some(x=>x.nilai!==null)) throw new Error(`Sheet SUM ${no} kelas ${n} sudah terisi. Sertakan nilainya di "File nilai" atau pakai template kosong.`);
      let xml = rdmSet_(rdmSet_(sh.xml, 'B2', no), 'B5', kkm);
      if(materi) xml = rdmSet_(xml, 'B3', w.teks(materi), 's');
      sh.siswa.forEach(x=>{ const s = data.kelas[n].siswa.get(x.id); if(s && s.lengkap) xml = rdmSet_(xml, 'F'+x.baris, s.tpBaru); });
      d.zip.file(sh.path, xml, {createFolders:false});
    }
    siap.push({w, nama: f.name});
  }
  // SAS: hanya kelas yang ada perubahannya; semua nilai SAS ditulis agar tidak ada yang kosong
  const ubah = data.nama.filter(n=> [...data.kelas[n].siswa.values()].some(s=> s.lengkap && s.sasBaru!==s.sas));
  const tplSas = {};
  for(const f of (ubah.length ? rdmEl_('naTplSas').files : [])){ const d = await rdmBaca_(f); if(d.mapel===data.mapel) tplSas[d.kelas] = {d, f}; }
  for(const n of ubah){
    const t = tplSas[n], sh = t && t.d.sheets.find(s=> /^SAS/i.test(s.nama));
    if(!sh) throw new Error(`Template SAS untuk kelas ${n} belum dipilih (mapel harus sama).`);
    let xml = sh.xml;
    sh.siswa.forEach(x=>{
      const s = data.kelas[n].siswa.get(x.id);
      const v = s && (s.lengkap ? s.sasBaru : s.nilai.sas);
      if(v!==undefined) xml = rdmSet_(xml, 'F'+x.baris, v);
    });
    t.d.zip.file(sh.path, xml, {createFolders:false});
    siap.push({w: rdmPenulis_(t.d), nama: t.f.name});
  }
  for(const s of siap){ await s.w.unduh(s.nama); await new Promise(r=>setTimeout(r,800)); }
  hasil.innerHTML = `<div class="ok"><strong>${k} TP tambahan, SAS ${ubah.length ? 'diubah' : 'tidak diubah'}, ${siap.length} file terunduh.</strong></div>` + naTabel_(data, kkm, k, pakaiSAS);
}

(function(){
  const angka = (id, label, v)=> `<div class="field"><label>${label}</label><input type="number" id="${id}" data-label="${label}" value="${v}"></div>`;
  const file = (id, label)=> `<div class="field"><label>${label}</label><input type="file" id="${id}" accept=".xlsx" multiple></div>`;
  const kartu = document.createElement('div');
  kartu.className = 'card';
  kartu.innerHTML = `<h3>Nilai Akhir (Sumatif 2 : SAS 1)</h3>
    <small class="hint">Pilih sekaligus file nilai Sumatif dan SAS (hasil ekspor atau template terisi) dari kedua kelas.</small>
    ${file('naFile','File nilai')}
    <div class="row">${angka('naKKM','Tandai di bawah',70)}</div>
    <button type="button" class="btn secondary" id="naHitung">Hitung nilai akhir</button>
    <h4 style="margin:14px 0 4px;">Fitur tambahan</h4>
    <label style="display:block;padding:6px 0;"><input type="checkbox" id="naPakaiTP" checked> TP tambahan otomatis</label>
    <label style="display:block;padding:6px 0;"><input type="checkbox" id="naPakaiSAS"> Ubah SAS bila masih di bawah batas bawah</label>
    <div class="row">${angka('naBawah','Batas bawah',70)}</div>
    <div id="naBagTP"><div class="row">${angka('naAtas','Batas atas',98)}${angka('naMaks','Maksimal TP baru',5)}</div>
      ${file('naTpl','Template Sumatif kosong (tiap kelas)')}
      <div class="field"><label>Materi TP tambahan</label><textarea id="naMateri" rows="2" maxlength="300"></textarea></div></div>
    <div id="naBagSAS">${file('naTplSas','Template SAS (tiap kelas)')}</div>
    <button type="button" class="btn" id="naBuat">Terapkan & unduh</button>
    <div id="naHasil" style="margin-top:10px;"></div>`;
  rdmEl_('rdmLaporan').parentNode.insertBefore(kartu, rdmEl_('rdmLaporan'));
  // Pilihan hidup/mati diingat di perangkat
  const bagian = [['naPakaiTP','naBagTP'],['naPakaiSAS','naBagSAS']];
  bagian.forEach(([id,bag])=>{
    const cek = rdmEl_(id), simpan = lsGet_(id);
    if(simpan!==null && simpan!==undefined) cek.checked = simpan==='1';
    const tampil = ()=>{ rdmEl_(bag).style.display = cek.checked ? '' : 'none'; };
    cek.addEventListener('change', ()=>{ lsSet_(id, cek.checked ? '1' : '0'); rdmEl_('naHasil').innerHTML = ''; tampil(); });
    tampil();
  });
  [['naHitung',false],['naBuat',true]].forEach(([id,buat])=> rdmEl_(id).addEventListener('click', async e=>{
    e.target.disabled = true;
    try{ await naProses_(buat); }
    catch(err){ logWarn_('Nilai akhir RDM gagal:', err); rdmEl_('naHasil').innerHTML = `<div class="bad">${escapeHtml(err.message||'Gagal memproses file.')}</div>`; }
    finally{ e.target.disabled = false; }
  }));
})();
