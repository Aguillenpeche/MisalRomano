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
  const png = readdirSync('dist').filter((file) => file.startsWith('arranque-')).sort();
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
    assert.equal(contenido.readUInt32BE(16), ancho * escala);
    assert.equal(contenido.readUInt32BE(20), alto * escala);
  }
});

test('El logotipo aparece antes del lector sin esperar a React, fuentes ni imágenes externas', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  const { document } = parseHTML(html);
  const logo = readFileSync('scripts/logotipo.svg', 'utf8').trim();
  assert.ok(html.includes(logo));
  assert.equal(document.querySelectorAll('#inicio > svg').length, 1);
  assert.ok(!document.querySelector('#inicio svg image, #inicio svg text, #inicio img'));
  assert.ok(html.indexOf(logo) < html.indexOf('rel="stylesheet"'));
  assert.ok(html.indexOf('rel="stylesheet"') < html.indexOf('id="root"'));
  assert.ok(document.querySelector('#root'));
  assert.ok(!document.querySelector('#root #inicio'));
  for (const link of document.querySelectorAll('link[rel=apple-touch-startup-image]'))
    assert.ok(link.getAttribute('href').endsWith('?v=logo'));
});
