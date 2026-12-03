/* =========================================================================
   EXPORT EXCEL & PDF (generik, berdasar tabel HTML yang sedang tampil)
   ========================================================================= */
function tableToAOA(tableId, forPDF){
  const table = document.getElementById(tableId);
  if(!table) return [];
  const rows = [];
  table.querySelectorAll('tr').forEach(tr=>{
    const row = [];
    tr.querySelectorAll('th,td').forEach(cell=>{
      let select = cell.querySelector('select');
      let text;
      if(select){
        text = select.options[select.selectedIndex] ? select.options[select.selectedIndex].text : '';
      } else {
        text = cell.textContent.trim();
      }
      // Simbol ✓ / ✗ dan emoji (🏆✅⚠️🔄 dll) tidak didukung font standar jsPDF
      // (tampil sebagai karakter acak/garbled), jadi untuk ekspor PDF diganti
      // teks biasa / dibuang. Tampilan di layar & Excel tetap pakai simbol asli.
      if(forPDF){
        if(text === '✓') text = 'Ya';
        else if(text === '✗') text = 'Tidak';
        // buang emoji & simbol unicode lain yang tidak didukung font jsPDF,
        // sisakan teksnya saja (mis. "🏆 Melampaui Target" -> "Melampaui Target")
        text = text.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u200D]/gu, '').trim();
      }
      row.push(text);
    });
    rows.push(row);
  });
  return rows;
}
function exportTableToExcel(tableId, filename){
  showToast('Menyiapkan file Excel…');
  muatPustaka_('xlsx').then(()=>{
    try{ exportTableToExcelInner_(tableId, filename); }
    catch(e){ logWarn_('Ekspor Excel gagal:', e); showToast('Gagal membuat file Excel.'); }
  }).catch(e=>{ logWarn_('Pustaka Excel gagal dimuat:', e); showToast('Pustaka Excel gagal dimuat. Cek internet lalu coba lagi.'); });
}
function exportTableToExcelInner_(tableId, filename){
  const aoa = tableToAOA(tableId);
  if(aoa.length===0){ showToast('Tidak ada data untuk diekspor.'); return; }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  // Lebar kolom otomatis mengikuti isi terpanjang tiap kolom
  const colWidths = aoa[0].map((_, colIdx)=>{
    let max = 8;
    aoa.forEach(row=>{ if(row[colIdx]) max = Math.max(max, String(row[colIdx]).length); });
    return { wch: Math.min(max + 2, 40) };
  });
  ws['!cols'] = colWidths;
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };
  ws['!rows'] = [{ hpt: 20 }];
  const wb = XLSX.utils.book_new();
  wb.Views = [{RTL:false}];
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  if(wb.Sheets['Data']['!ref']){
    wb.Sheets['Data']['!autofilter'] = { ref: wb.Sheets['Data']['!ref'] };
  }
  XLSX.writeFile(wb, filename+'.xlsx');
}

