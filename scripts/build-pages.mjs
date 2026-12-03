// Menyiapkan folder site/ untuk GitHub Pages: hasil rakitan src/.
// Pakai:  node scripts/build-pages.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rakit } from './rakit.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'site');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, 'index.html');
fs.writeFileSync(file, rakit());
console.log('Selesai → site/index.html (' + Math.round(fs.statSync(file).size / 1024) + ' KB)');
