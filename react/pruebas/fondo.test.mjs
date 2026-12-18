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
  assert.equal(document.querySelector('meta[name=color-scheme]').getAttribute('content'), 'light');
  assert.equal(manifest.theme_color, colores.blanco);
  assert.equal(manifest.background_color, colores.blanco);
  const links = Array.from(document.querySelectorAll('link[rel=apple-touch-startup-image]'));
  const png = readdirSync('dist').filter((file) => file.startsWith('arranque-blanco-')).sort();
  assert.ok(png.includes('arranque-blanco-1179x2556.png'));
  assert.ok(png.includes('arranque-blanco-828x1792.png'));
  assert.deepEqual(links.map((link) => link.getAttribute('href').split('?')[0]).sort(), png);
  const vistas = new Set();
  for (const link of links) {
    const media = link.getAttribute('media');
    assert.ok(!vistas.has(media));
    vistas.add(media);
    const [w, h, escala] = media.match(/\d+/g).map(Number);
    const [ancho, alto] = media.includes('landscape') ? [h, w] : [w, h];
    const archivo = link.getAttribute('href').split('?')[0];
    assert.equal(archivo, `arranque-blanco-${ancho * escala}x${alto * escala}.png`);
    const contenido = readFileSync('dist/' + archivo);
    const anterior = archivo.replace('arranque-blanco-', 'arranque-');
    assert.deepEqual(readFileSync('dist/' + anterior), contenido);
    assert.equal(contenido.readUInt32BE(16), ancho * escala);
    assert.equal(contenido.readUInt32BE(20), alto * escala);
  }
});

test('El logotipo aparece antes del lector sin esperar a React, fuentes ni imágenes externas', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  const { document } = parseHTML(html);
  const logo = readFileSync('scripts/logotipo.svg', 'utf8').trim();
  assert.ok(html.includes(logo));
  assert.equal(document.querySelectorAll('#marca-inicial > svg').length, 1);
  assert.ok(!document.querySelector('#marca-inicial svg image, #marca-inicial svg text, #marca-inicial img'));
  assert.ok(html.indexOf(logo) < html.indexOf('rel="stylesheet"'));
  // Al montar React desaparece el logotipo. No debe superponerse al lector.
  assert.ok(document.querySelector('#root > #marca-inicial'));
  assert.equal(document.querySelectorAll('#marca-inicial').length, 1);
  assert.ok(!document.querySelector('[inert], #inicio'));
  assert.doesNotMatch(html, /dataset\.desde|retirarInicio/);
  for (const link of document.querySelectorAll('link[rel=apple-touch-startup-image]'))
    assert.ok(link.getAttribute('href').endsWith('?v=logo'));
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

test('Las imágenes de la raíz y de ambas entradas de React coinciden en cada resolución', () => {
  const entrada = (path) => parseHTML(readFileSync(path, 'utf8')).document;
  const recoger = (doc) => new Map(Array.from(doc.querySelectorAll('link[rel=apple-touch-startup-image]'),
    (el) => [el.getAttribute('media'), el.getAttribute('href').split('?')[0]]));
  const raiz = entrada('../index.html');
  const habitual = entrada('dist/index.html');
  const iphone = entrada('dist/iphone.html');
  const antiguas = recoger(raiz);
  const imagenes = recoger(habitual);
  assert.deepEqual(recoger(iphone), imagenes);
  assert.equal(antiguas.size, imagenes.size);
  assert.equal(raiz.querySelector('[name=theme-color]').getAttribute('content'), '#ffffff');
  for (const [media, archivo] of imagenes) {
    const anterior = antiguas.get(media);
    assert.equal(anterior, archivo.replace('arranque-blanco-', 'arranque-'));
    assert.deepEqual(readFileSync('../' + anterior), readFileSync('dist/' + archivo));
  }
  assert.equal(iphone.querySelector('[rel=apple-touch-icon]').getAttribute('href'), './iphone-180.png');
  assert.equal(iphone.querySelector('[rel=manifest]').getAttribute('href'), './iphone.webmanifest');
  const man = JSON.parse(readFileSync('dist/iphone.webmanifest', 'utf8'));
  assert.equal(man.start_url, './iphone.html');
  assert.equal(man.scope, './');
  assert.equal(man.id, './');
  assert.equal(man.background_color, '#ffffff');
  assert.equal(man.theme_color, '#ffffff');
  for (const {src, sizes} of [...man.icons, {src: 'iphone-180.png', sizes: '180x180'}]) {
    const png = readFileSync('dist/' + src);
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes);
  }
  assert.equal(iphone.querySelector('script[src]').getAttribute('src'),
    habitual.querySelector('script[src]').getAttribute('src'));
});
