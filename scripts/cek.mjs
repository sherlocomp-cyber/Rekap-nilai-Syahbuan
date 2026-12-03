// Pemeriksaan cepat sebelum commit:  npm run cek
//  1) setiap berkas di src/ disertakan tepat 1x oleh src/index.html
//  2) hasil rakitan bisa disusun dan sintaks semua <script> valid
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SRC, daftarInclude, rakit } from './rakit.mjs';

const gagal = [];
const include = daftarInclude();
const berkas = fs.readdirSync(SRC, { recursive: true })
  .map(f => f.split(path.sep).join('/'))
  .filter(f => f !== 'index.html' && fs.statSync(path.join(SRC, f)).isFile());
for (const f of berkas) {
  const n = include.filter(i => i === f).length;
  if (n !== 1) gagal.push('src/' + f + ' disertakan ' + n + 'x di src/index.html (harus 1x)');
}

try {
  const html = rakit();
  if (/^<!-- @include/m.test(html)) gagal.push('Masih ada baris @include yang belum dirakit');
  // Setiap blok <script> di kerangka diperiksa utuh (beberapa berkas bisa tergabung dalam satu blok).
  const kerangka = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  for (const [, isi] of kerangka.matchAll(/^<script(?: id="[^"]*")?>\n([\s\S]*?)^<\/script>$/gm)) {
    const files = [...isi.matchAll(/@include (\S+)/g)].map(m => m[1]);
    // Periksa bertahap agar pesan galat menunjuk berkas asalnya.
    const gabung = files.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('');
    try {
      new vm.Script(gabung);
    } catch (e) {
      let awal = 0;
      const baris = Number((e.stack.match(/evalmachine[^:]*:(\d+)/) || [])[1]);
      let lokasi = files.join(', ');
      for (const f of files) {
        const n = fs.readFileSync(path.join(SRC, f), 'utf8').split('\n').length - 1;
        if (baris > awal && baris <= awal + n) { lokasi = 'src/' + f + ':' + (baris - awal); break; }
        awal += n;
      }
      gagal.push('Sintaks salah di ' + lokasi + ' → ' + e.message);
    }
  }
} catch (e) {
  gagal.push(e.message);
}

if (gagal.length) {
  console.error('✘ ' + gagal.join('\n✘ '));
  process.exit(1);
}
console.log('✔ ' + berkas.length + ' berkas di src/ lengkap dan sintaks JavaScript valid');
