// Entrada opcional para volver a añadir el lector a la pantalla de inicio.
// Comparte código, rutas de lectura y ámbito con el lector habitual.
import { readFileSync, writeFileSync } from 'node:fs';

const inicio = './iphone.html';
const html = readFileSync('dist/index.html', 'utf8')
  .replace(/<link rel="manifest"[^>]+>/, '<link rel="manifest" href="./iphone.webmanifest">')
  .replace(/<link rel="apple-touch-icon"[^>]+>/,
    '<link rel="apple-touch-icon" sizes="180x180" href="./iphone-180.png">')
  .replace(/<link rel="icon"[^>]+>/, '<link rel="icon" href="./iphone-192.png">')
  .replaceAll('.png?v=logo"', '.png?v=iphone"');

const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'));
manifest.start_url = inicio;
manifest.icons = [192, 512].map((n) => ({
  src: `iphone-${n}.png`,
  type: 'image/png',
  sizes: `${n}x${n}`,
}));
for (const acceso of manifest.shortcuts ?? [])
  acceso.url = acceso.url.replace(/^\.\/#/, inicio + '#');
writeFileSync('dist/iphone.html', html);
writeFileSync('dist/iphone.webmanifest', JSON.stringify(manifest, null, 2) + '\n');
