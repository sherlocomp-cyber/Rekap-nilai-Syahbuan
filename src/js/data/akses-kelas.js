function keyOf(mapel, kelas){ return mapel + '||' + kelas; }
function getKelasObj(kelasId){ return DB.kelasList.find(k => k.id === kelasId); }
function getSiswaList(kelasId){ const k = getKelasObj(kelasId); return k ? k.siswa : []; }

/* ---- Kelompok kelas paralel (mis. "3" mencakup 3A & 3B) ---- */
function getKelompokList(){
  const map = {};
  DB.kelasList.forEach(k=>{
    const g = k.kelompok || k.nama;
    if(!map[g]) map[g] = [];
    map[g].push(k.nama);
  });
  return Object.keys(map).map(g=>({id:g, label: 'Kelas '+g+' ('+map[g].join(' + ')+')'}));
}
function kelompokLabel(kelompokId){
  const found = getKelompokList().find(g=>g.id===kelompokId);
  return found ? found.label : ('Kelas '+kelompokId);
}
function fillKelompokSelect(sel, withEmptyLabel){
  const cur = sel.value;
  const list = getKelompokList();
  sel.innerHTML = (withEmptyLabel? `<option value="">${withEmptyLabel}</option>`:'') +
    list.map(g=>`<option value="${escapeHtml(g.id)}">${escapeHtml(g.label)}</option>`).join('');
  if(cur && [...sel.options].some(o=>o.value===cur)) sel.value = cur;
}

