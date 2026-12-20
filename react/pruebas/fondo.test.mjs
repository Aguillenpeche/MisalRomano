import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { colores, fondoGuardado } from '../src/fondo.ts';

test('Blanco sustituye a Azul y se mantienen Claro y Noche', () => {
  for (const id of [undefined, 'azul', 'blanco', 'desconocido'])
    assert.equal(fondoGuardado(id), 'blanco');
  assert.equal(fondoGuardado('claro'), 'claro');
  assert.equal(fondoGuardado('noche'), 'noche');
  assert.equal(fondoGuardado('auto'), 'auto');
  assert.deepEqual(colores, { blanco: '#ffffff', claro: '#faf6ef', noche: '#0e151f' });
});

test('El arranque coincide con el fondo blanco y con la escala de cada pantalla', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  const { document } = parseHTML(html);
  const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'));
  assert.ok(document.documentElement.classList.contains('blanco'));
  assert.equal(document.querySelector('meta[name=theme-color]').getAttribute('content'), colores.blanco);
  assert.equal(document.querySelector('meta[name=color-scheme]').getAttribute('content'), 'light dark');
  assert.equal(manifest.theme_color, colores.blanco);
  assert.equal(manifest.background_color, colores.blanco);
  assert.equal(document.querySelectorAll('link[rel=apple-touch-startup-image]').length, 0);
  const anterior = parseHTML(readFileSync('../index.html', 'utf8')).document;
  const links = Array.from(anterior.querySelectorAll('link[rel=apple-touch-startup-image]'));
  const png = readdirSync('dist').filter((file) => file.startsWith('arranque-blanco-')).sort();
  assert.ok(png.includes('arranque-blanco-1179x2556.png'));
  assert.ok(png.includes('arranque-blanco-828x1792.png'));
  assert.deepEqual(links.map((link) => link.getAttribute('href').split('?')[0].replace('arranque-', 'arranque-blanco-')).sort(), png);
  const vistas = new Set();
  for (const link of links) {
    const media = link.getAttribute('media');
    assert.ok(!vistas.has(media));
    vistas.add(media);
    const [w, h, escala] = media.match(/\d+/g).map(Number);
    const [ancho, alto] = media.includes('landscape') ? [h, w] : [w, h];
    const archivo = link.getAttribute('href').split('?')[0].replace('arranque-', 'arranque-blanco-');
    assert.equal(archivo, `arranque-blanco-${ancho * escala}x${alto * escala}.png`);
    const contenido = readFileSync('dist/' + archivo);
    const anterior = archivo.replace('arranque-blanco-', 'arranque-');
    assert.deepEqual(readFileSync('dist/' + anterior), contenido);
    assert.equal(contenido.readUInt32BE(16), ancho * escala);
    assert.equal(contenido.readUInt32BE(20), alto * escala);
  }
});

test('Una sola identidad centrada se mantiene durante el montaje del lector', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  const { document } = parseHTML(html);
  assert.equal(document.querySelectorAll('body > #apertura .identidad-inicial > svg').length, 1);
  assert.ok(!document.querySelector('#apertura svg image, #apertura img, #root #apertura'));
  assert.ok(html.indexOf('id="apertura"') < html.indexOf('rel="stylesheet"'));
  for (const pieza of ['800 - (performance.now()', 'prefers-color-scheme: dark', 'prefers-reduced-motion',
    'apagar-identidad 150ms', 'opacity 135ms ease-in-out 150ms', 'visibilitychange', 'Volver a intentar'])
    assert.ok(html.includes(pieza), pieza);
});

test('El fondo se elige en la cabecera y el logotipo no alterna de color durante la apertura', () => {
  for (const f of ['dist/index.html', 'dist/iphone.html']) {
    const [head, body] = readFileSync(f, 'utf8').split('</head>');
    assert.ok(head.includes('prefers-color-scheme: dark'));
    assert.ok(head.includes('html.dataset.fondoInicial = fondo'));
    assert.ok(head.includes('sin-logo-extra'));
    assert.match(body, /inicio.dataset.aspecto = html.dataset.fondoInicial/);
    assert.doesNotMatch(body, /prefers-color-scheme/);
    assert.match(body, /if \(directo \|\| document.hidden\) return terminar/);
    assert.match(body, /if \(!directo\) \{[^}]*inicio.hidden = false/);
  }
});

test('El borde de iOS se mantiene fuera de React sin mover la barra ni interceptar toques', () => {
  for (const archivo of ['dist/index.html', 'dist/iphone.html']) {
    const { document } = parseHTML(readFileSync(archivo, 'utf8'));
    const borde = document.querySelector('body > #color-estado[aria-hidden="true"]');
    assert.ok(borde);
    assert.equal(borde.textContent, '');
    assert.equal(borde.nextElementSibling, document.getElementById('root'));
    const estilo = [...document.querySelectorAll('head style')]
      .find((el) => el.textContent.includes('#color-estado'))?.textContent ?? '';
    assert.match(estilo, /display-mode:\s*standalone/);
    assert.match(estilo, /position:\s*fixed/);
    assert.match(estilo, /pointer-events:\s*none/);
    assert.match(estilo, /background-clip:\s*text/);
    assert.doesNotMatch(estilo, /--(?:top|bar-inset|bar-height)\s*:|(?:margin|padding)[\w-]*\s*:/);
  }
});

test('Las entradas nuevas conservan los iconos y las imágenes de instalaciones anteriores', () => {
  const entrada = (path) => parseHTML(readFileSync(path, 'utf8')).document;
  const recoger = (doc) => new Map(Array.from(doc.querySelectorAll('link[rel=apple-touch-startup-image]'),
    (el) => [el.getAttribute('media'), el.getAttribute('href').split('?')[0]]));
  const raiz = entrada('../index.html');
  const habitual = entrada('dist/index.html');
  const iphone = entrada('dist/iphone.html');
  const antiguas = recoger(raiz);
  const imagenes = recoger(habitual);
  assert.deepEqual(recoger(iphone), imagenes);
  assert.equal(imagenes.size, 0);
  assert.ok(antiguas.size > 0);
  assert.equal(raiz.querySelector('[name=theme-color]').getAttribute('content'), '#ffffff');
  for (const anterior of antiguas.values()) {
    const archivo = anterior.replace('arranque-', 'arranque-blanco-');
    assert.equal(anterior, archivo.replace('arranque-blanco-', 'arranque-'));
    assert.deepEqual(readFileSync('../' + anterior), readFileSync('dist/' + archivo));
  }
  assert.equal(iphone.querySelector('[rel=apple-touch-icon]').getAttribute('href'), './vino-180.png');
  assert.equal(iphone.querySelector('[rel=manifest]').getAttribute('href'), './iphone.webmanifest');
  const man = JSON.parse(readFileSync('dist/iphone.webmanifest', 'utf8'));
  assert.equal(man.start_url, './iphone.html');
  assert.equal(man.scope, './');
  assert.equal(man.id, './');
  assert.equal(man.background_color, '#ffffff');
  assert.equal(man.theme_color, '#ffffff');
  for (const {src, sizes} of [...man.icons, {src: 'vino-180.png', sizes: '180x180'}]) {
    const png = readFileSync('dist/' + src);
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes);
  }
  assert.equal(iphone.querySelector('script[src]').getAttribute('src'),
    habitual.querySelector('script[src]').getAttribute('src'));
});

test('El Misal habitual, el de iPhone y la prueba muestran toda la cabecera a la vez', () => {
  const ensayo = readFileSync('dist/misal-prueba/index.html', 'utf8');
  const normal = readFileSync('dist/index.html', 'utf8');
  assert.ok(ensayo.includes('apagar-identidad 150ms'));
  assert.ok(ensayo.includes('opacity 135ms ease-in-out 150ms'));
  assert.doesNotMatch(ensayo, /#barra \.marca|html\.dataset\.(abriendo|mostrando)|opacity 190ms/);
  assert.ok(ensayo.includes('prefers-reduced-motion'));
  assert.ok(ensayo.includes('sin-logo-extra'));
  for (const html of [normal, readFileSync('dist/iphone.html', 'utf8')]) {
    assert.ok(html.includes('opacity 135ms ease-in-out 150ms'));
    assert.doesNotMatch(html, /html\[data-(abriendo|mostrando)\]|opacity 190ms/);
  }
  assert.doesNotMatch(readFileSync('dist/sw.js', 'utf8'), /prueba-arranque|misal-prueba/);
});

test('El icono de prueba abre su propia portada y conserva las lecturas del Misal', () => {
  const raiz = new URL('https://aguillenpeche.github.io/MisalRomano/react/');
  const base = new URL('misal-prueba/', raiz);
  const dir = 'dist/misal-prueba/';
  const leer = (nombre) => readFileSync(dir + nombre, 'utf8');
  const { document } = parseHTML(leer('index.html'));
  const url = new URL(document.querySelector('link[rel=manifest]').getAttribute('href'), base);
  assert.equal(url.href, base.href + 'manifest.webmanifest');
  const m = JSON.parse(leer('manifest.webmanifest'));
  const inicio = new URL(m.start_url, url);
  assert.equal(inicio.href, base.href);
  assert.equal(new URL(m.id, inicio.origin).href, inicio.href);
  assert.equal(new URL(m.scope, url).href, base.href);
  assert.equal(m.display, 'standalone');
  assert.equal(m.short_name, 'Misal prueba');
  assert.equal(document.querySelector('meta[name=apple-mobile-web-app-title]').content, m.short_name);
  for (const acceso of m.shortcuts) assert.equal(new URL(acceso.url, url).pathname, base.pathname);
  const worker = leer('sw.js');
  const ficheros = JSON.parse(worker.match(/const files = (\[.*?\]);/)[1]);
  for (const f of ficheros) {
    assert.ok(new URL(f, base).href.startsWith(base.href));
    assert.ok(readFileSync(dir + (f === './' ? 'index.html' : f)).length > 0);
  }
  for (const f of ['./', 'manifest.webmanifest', ...m.icons.map(i => i.src)]) assert.ok(ficheros.includes(f), f);
  for (const n of document.querySelectorAll('script[src], link[rel=stylesheet], link[rel=apple-touch-icon]')) {
    const recurso = n.getAttribute('src') || n.getAttribute('href');
    assert.ok(ficheros.includes(recurso.replace(/^\.\//, '')), recurso);
  }
  const js = document.querySelector('script[type=module][src]').getAttribute('src');
  assert.ok(leer(js).includes('../../lecturas.json'));
  assert.equal(new URL('../../lecturas.json', inicio).pathname, '/MisalRomano/lecturas.json');
  assert.match(readFileSync('dist/prueba-arranque.html', 'utf8'), /location\.replace\('\.\/misal-prueba\//);
});

test('El Misal, el acceso de iPhone y la prueba conservan las medidas del teléfono al girar', () => {
  const leer = (nombre) => readFileSync('dist/misal-prueba/' + nombre, 'utf8');
  const html = leer('index.html');
  assert.match(html, /id="root"/);
  assert.doesNotMatch(html, /<template id="pagina"|src="\.\/vertical\.js"|orientation\.lock|rotate\(/);
  const telefono = readFileSync('scripts/telefono.html', 'utf8');
  for (const ruta of ['index.html', 'iphone.html', 'misal-prueba/index.html']) {
    const pagina = readFileSync('dist/' + ruta, 'utf8');
    assert.equal(pagina.split(telefono).length, 2, ruta);
    assert.ok(pagina.indexOf(telefono) > pagina.lastIndexOf('rel="stylesheet"'), ruta);
    assert.doesNotMatch(pagina, /<template id="pagina"|src="\.\/vertical\.js"|orientation\.lock|rotate\(/);
  }
  const calcular = new Function('screen', 'navigator', 'document',
    parseHTML(html).document.getElementById('medida-telefono').textContent);
  function medidas(userAgent, width, height, maxTouchPoints = 0) {
    const variables = {};
    calcular({width, height}, {userAgent, maxTouchPoints}, {documentElement: {
      dataset: {}, toggleAttribute() {},
      style: {setProperty: (nombre, valor) => { variables[nombre] = valor; }},
    }});
    return variables;
  }
  for (const ua of ['iPhone', 'Android Mobile']) {
    assert.equal(medidas(ua, 393, 852)['--telefono'], '393px');
    assert.deepEqual(medidas(ua, 393, 852), medidas(ua, 852, 393));
  }
  for (const ua of ['iPad', 'Android Tablet', 'Windows'])
    assert.deepEqual(medidas(ua, 393, 852), {});
  assert.deepEqual(medidas('Android Mobile', 800, 1280), {});
  assert.equal(medidas('Macintosh Mobile', 852, 393)['--telefono'], '393px');
  assert.deepEqual(medidas('Macintosh Mobile', 820, 1180, 5), {});
  assert.deepEqual(medidas('iPad', 393, 852, 5), {});
  assert.match(leer('lector.html'), /parent\.location\.reload\(\)/);
  assert.doesNotMatch(leer('vertical.js'), /iframe|rotate|\.lock\(/);
});
