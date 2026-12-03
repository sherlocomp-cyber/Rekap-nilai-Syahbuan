// Merakit src/index.html (kerangka) menjadi satu berkas HTML utuh.
// Tiap baris `<!-- @include path -->` diganti isi src/path apa adanya.
// Dipakai oleh prepare.mjs (APK), build-pages.mjs (Pages) dan cek.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const INCLUDE = /^<!-- @include (\S+) -->\n/gm;

export function daftarInclude() {
  const kerangka = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  return [...kerangka.matchAll(INCLUDE)].map(m => m[1]);
}

export function rakit() {
  const kerangka = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  return kerangka.replace(INCLUDE, (_, file) => {
    const isi = fs.readFileSync(path.join(SRC, file), 'utf8');
    if (!isi.endsWith('\n')) throw new Error('src/' + file + ' harus diakhiri baris baru');
    if (file.endsWith('.js') && /<\/script/i.test(isi))
      throw new Error('src/' + file + ' tidak boleh memuat "</script"');
    return isi;
  });
}
