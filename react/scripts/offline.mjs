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
writeFileSync(dir + '/index.html', ensayo);

// Una actualización aceptada dentro del antiguo lector recarga solo ese marco.
// Volver a la página principal de la misma instalación, incluso sin red.
writeFileSync(dir + '/lector.html', `<!doctype html><html lang="es"><meta charset="utf-8">
<title>Misal prueba</title><body><div id="root"></div><script>
if (window.frameElement && new URL('./', parent.location.href).href === new URL('./', location.href).href) {
  parent.location.reload();
} else {
  location.replace('./' + location.search + location.hash);
}
</script></body></html>\n`);
// Compatibilidad con una portada anterior que aún solicite este archivo.
writeFileSync(dir + '/vertical.js', `{
  const pagina = document.getElementById('pagina');
  if (pagina) pagina.replaceWith(document.importNode(pagina.content, true));
}\n`);
prepararServicio(dir);

// Quienes vuelvan al enlace de Safari también deben recibir el manifiesto nuevo.
writeFileSync('dist/' + enlaceAnterior, `<!doctype html><html lang="es"><head>
<meta charset="utf-8"><meta name="robots" content="noindex,nofollow">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><title>Misal prueba</title>
<link rel="manifest" href="./${prueba}/manifest.webmanifest">
<script>location.replace('./${prueba}/'+location.hash)</script>
</head><body><a href="./${prueba}/">Abrir Misal prueba</a></body></html>\n`);

// La prueba Esencial queda fuera de ambas cachés y nunca bloquea la edición habitual.
const esencial = 'dist/pruebas/esencial';
try {
  const { compilar } = await import('../esencial/compilar.mjs');
  await compilar(esencial, prepararServicio);
} catch (error) {
  const { rmSync } = await import('node:fs');
  rmSync(esencial, { recursive:true, force:true });
  console.warn('::warning::No se ha podido generar Misal Esencial', error);
  if (process.env.COMPROBAR_ESENCIAL) throw error;
}

// Esta ruta se construye al final y queda fuera de las tres instalaciones existentes.
try {
  const { compilarLiturgia } = await import('../liturgia/compilar.mjs');
  await compilarLiturgia(prepararServicio);
} catch (error) {
  console.warn('::warning::No se ha podido generar Misal Liturgia', error);
  if (process.env.COMPROBAR_LITURGIA) throw error;
}
