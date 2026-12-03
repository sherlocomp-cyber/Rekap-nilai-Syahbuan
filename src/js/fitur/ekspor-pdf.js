const LOGO_SEKOLAH_RATIO = 1; // logo baru berbentuk persegi, tinggi/lebar = 1

function exportTableToPDF(tableId, filename, title){
  showToast('Menyiapkan file PDF…');
  muatPustaka_('pdf').then(()=>{
    try{ exportTableToPDFInner_(tableId, filename, title); }
    catch(e){ logWarn_('Ekspor PDF gagal:', e); showToast('Gagal membuat file PDF.'); }
  }).catch(e=>{ logWarn_('Pustaka PDF gagal dimuat:', e); showToast('Pustaka PDF gagal dimuat. Cek internet lalu coba lagi.'); });
}
function exportTableToPDFInner_(tableId, filename, title){
  const aoa = tableToAOA(tableId, true);
  if(aoa.length===0){ showToast('Tidak ada data untuk diekspor.'); return; }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 34;

  // ---- Kop / header halaman: logo di tengah-atas, semua teks rata tengah ----
  const headerCatatanLines = (DB.headerCatatanPdf || '').split('\n').map(s=>s.trim()).filter(Boolean);
  const logoW = 34, logoH = logoW * LOGO_SEKOLAH_RATIO, logoY = 8;
  const logoX = (pageWidth - logoW) / 2;
  try{ doc.addImage(LOGO_SEKOLAH_B64, 'PNG', logoX, logoY, logoW, logoH); }catch(e){}

  let y = logoY + logoH + 14;
  if(DB.namaSekolah){
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(45, 77, 59);
    doc.text(DB.namaSekolah, pageWidth / 2, y, { align: 'center' });
    y += 14;
  }
  if(headerCatatanLines.length){
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(91, 103, 115);
    headerCatatanLines.forEach(line=>{
      doc.text(line, pageWidth / 2, y, { align: 'center' });
      y += 11;
    });
    y += 2;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(31, 42, 36);
  doc.text(title || filename, pageWidth / 2, y, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(91, 103, 115);
  const now = new Date();
  const tanggalCetak = now.toLocaleDateString('id-ID', {day:'2-digit', month:'long', year:'numeric'}) +
    ' • ' + now.toLocaleTimeString('id-ID', {hour:'2-digit', minute:'2-digit'});
  doc.text('Dicetak: ' + tanggalCetak, pageWidth - marginX, 20, { align: 'right' });

  // garis pemisah tipis di bawah kop
  const garisY = y + 8;
  doc.setDrawColor(63, 107, 82);
  doc.setLineWidth(1.2);
  doc.line(marginX, garisY, pageWidth - marginX, garisY);

  // ---- Catatan kaki kustom (opsional), disiapkan sebelum tabel supaya bisa
  //      menghitung margin bawah yang cukup dan dipakai lagi di didDrawPage ----
  const footerCatatanLines = (DB.footerCatatanPdf || '').split('\n').map(s=>s.trim()).filter(Boolean);
  const footerExtra = footerCatatanLines.length ? (footerCatatanLines.length * 10 + 6) : 0;

  // ---- Tabel ----
  doc.autoTable({
    head: [aoa[0]],
    body: aoa.slice(1),
    startY: garisY + 12,
    margin: { left: marginX, right: marginX, bottom: 34 + footerExtra },
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 4,
      lineColor: [217, 224, 220],
      lineWidth: 0.5,
      valign: 'middle',
      textColor: [31, 42, 36],
      overflow: 'linebreak'
    },
    headStyles: {
      fillColor: [63, 107, 82],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
      lineColor: [45, 77, 59]
    },
    alternateRowStyles: { fillColor: [242, 246, 244] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 24 },
      1: { halign: 'left', cellWidth: 118, fontStyle: 'bold' }
    },
    didParseCell: function(data){
      if(data.section !== 'body') return;
      const raw = String(data.cell.raw == null ? '' : data.cell.raw).trim();
      if(raw === 'Ya'){
        data.cell.styles.textColor = [31, 122, 61];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.halign = 'center';
      } else if(raw === 'Tidak'){
        data.cell.styles.textColor = [192, 57, 43];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.halign = 'center';
      } else if(data.column.index > 1){
        const num = Number(raw.replace(',', '.'));
        if(raw !== '' && raw !== '-' && !isNaN(num)){
          data.cell.styles.halign = 'center';
          if(num < 70){
            data.cell.styles.textColor = [192, 57, 43];
            data.cell.styles.fontStyle = 'bold';
          } else if(num >= 90){
            data.cell.styles.textColor = [31, 122, 61];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    },
    didDrawPage: function(){
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(150, 150, 150);
      doc.text('Sherlocomp', marginX, pageHeight - 14);
      if(footerCatatanLines.length){
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(80, 92, 86);
        let fy = pageHeight - 14 - (footerCatatanLines.length * 10);
        footerCatatanLines.forEach(line=>{
          doc.text(line, pageWidth / 2, fy, { align: 'center' });
          fy += 10;
        });
      }
    }
  });

  const totalPages = doc.internal.getNumberOfPages();
  for(let i = 1; i <= totalPages; i++){
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(150, 150, 150);
    doc.text('Halaman ' + i + ' dari ' + totalPages, pageWidth - marginX, pageHeight - 14, { align: 'right' });
  }

  doc.save(filename + '.pdf');
}

