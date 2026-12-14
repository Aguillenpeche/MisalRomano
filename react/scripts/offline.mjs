// Todos los recursos de Vite cambian de nombre con su contenido. Versionar
// también la portada, el manifiesto y los iconos que conservan la misma URL.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const all = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile())
  .map((x) => (x.parentPath + '/' + x.name).replaceAll('\\', '/').replace(/^dist\//, ''))
  .filter((name) => name !== 'sw.js' && !name.startsWith('arranque-'))
  .sort();
const sw = readFileSync('scripts/sw.js', 'utf8');
const sha = createHash('sha256').update(sw);
for (const file of all) sha.update(file).update(readFileSync('dist/' + file));
writeFileSync(
  'dist/sw.js',
  sw
    .replace('__HASH__', sha.digest('hex').slice(0, 16))
    .replace('__FILES__', JSON.stringify(all.map((f) => (f === 'index.html' ? './' : f)))),
);
