// Cada instalación tiene su propio ámbito y su propia lista de archivos.
import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import { build } from 'vite';
import './iphone.mjs';

const prueba = 'misal-prueba';
const enlaceAnterior = 'prueba-arranque.html';
const sw = readFileSync('scripts/sw.js', 'utf8');

function prepararServicio(dir, portadas = []) {
  const archivos = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((x) => x.isFile())
    .map((x) => relative(dir, x.parentPath + '/' + x.name).replaceAll('\\', '/'))
    .filter((nombre) =>
      nombre !== 'sw.js' && !nombre.startsWith('arranque-') &&
      nombre !== enlaceAnterior && !nombre.startsWith(prueba + '/'))
    .sort();
  const sha = createHash('sha256').update(sw);
  for (const f of [...archivos, ...portadas.sort()]) sha.update(f).update(readFileSync(dir + '/' + f));
  const rutas = archivos.map((f) => f === 'index.html' ? './' : f);
  writeFileSync(dir + '/sw.js', sw
    .replace('__HASH__', sha.digest('hex').slice(0, 16))
    .replace('__FILES__', JSON.stringify(rutas)));
}

// Conservar los nombres antiguos de las portadas y la versión de la app habitual.
const portadas = readdirSync('dist').filter((file) => /^arranque-blanco-\d+x\d+\.png$/.test(file));
for (const file of portadas)
  copyFileSync('dist/' + file, 'dist/' + file.replace('arranque-blanco-', 'arranque-'));
prepararServicio('dist', portadas);

// Probar desde el icono debe abrir la misma carpeta que desde Safari. Usar un
// directorio propio también separa la caché, la sesión de lectura y los ajustes.
const dir = 'dist/' + prueba;
await build({
  define: { 'import.meta.env.VITE_LECTURAS_URL': JSON.stringify('../../lecturas.json') },
  build: { outDir: dir, emptyOutDir: true, copyPublicDir: false },
});
for (const file of readdirSync('public').filter(f => /^(?:vino-|icon-).*\.png$|^licencias\.txt$/.test(f)))
  copyFileSync('public/' + file, dir + '/' + file);

const nombre = 'Misal prueba';
const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'));
Object.assign(manifest, {
  name: nombre, short_name: nombre, id: '/MisalRomano/react/' + prueba + '/',
  scope: './', start_url: './', display: 'standalone',
});
writeFileSync(dir + '/manifest.webmanifest', JSON.stringify(manifest, null, 2) + '\n');

// Las dos instalaciones ya comparten la misma plantilla de arranque.
const ensayo = readFileSync(dir + '/index.html', 'utf8')
  .replace('<head>', '<head>\n    <meta name="robots" content="noindex,nofollow" />')
  .replace('<title>La Santa Misa</title>', '<title>' + nombre + '</title>')
  .replace('name="apple-mobile-web-app-title" content="Misal"', 'name="apple-mobile-web-app-title" content="' + nombre + '"');
// Solo la instalación de prueba contiene el ajuste de giro. El lector conserva
// su ruta de datos, el servicio local y sus propias medidas de desplazamiento.
const modulo = ensayo.match(/<script type="module"[^>]* src="([^"]+)"[^>]*><\/script>/);
if (!modulo) throw Error('Falta el módulo del Misal de prueba');
const portada = ensayo
  .replace(modulo[0], '<link rel="modulepreload" crossorigin href="' + modulo[1] + '">')
  .replace('<body class="home">', '<body class="home"><template id="pagina">')
  .replace('</body>', modulo[0] + '</template><script src="./vertical.js"></script></body>');
writeFileSync(dir + '/lector.html', ensayo);
copyFileSync('scripts/vertical.js', dir + '/vertical.js');
writeFileSync(dir + '/index.html', portada);
prepararServicio(dir);

// Quienes vuelvan al enlace de Safari también deben recibir el manifiesto nuevo.
writeFileSync('dist/' + enlaceAnterior, `<!doctype html><html lang="es"><head>
<meta charset="utf-8"><meta name="robots" content="noindex,nofollow">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><title>Misal prueba</title>
<link rel="manifest" href="./${prueba}/manifest.webmanifest">
<script>location.replace('./${prueba}/'+location.hash)</script>
</head><body><a href="./${prueba}/">Abrir Misal prueba</a></body></html>\n`);
