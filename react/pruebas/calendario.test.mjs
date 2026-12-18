import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Se compila el calendario a un módulo temporal para probarlo con fechas conocidas.
const salida = buildSync({
  entryPoints: [new URL('../src/calendario.ts', import.meta.url).pathname],
  bundle: true,
  format: 'esm',
  write: false,
});
const archivo = join(mkdtempSync(join(tmpdir(), 'calendario-')), 'calendario.mjs');
writeFileSync(archivo, salida.outputFiles[0].text);
const { diaLiturgico, pascua, calcular } = await import(pathToFileURL(archivo).href);

const dia = (f) => diaLiturgico(f);

test('la fecha de Pascua coincide con las conocidas', () => {
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  assert.equal(iso(pascua(2024)), '2024-03-31');
  assert.equal(iso(pascua(2025)), '2025-04-20');
  assert.equal(iso(pascua(2026)), '2026-04-05');
  assert.equal(iso(pascua(2027)), '2027-03-28');
});

test('Adviento: ferias privilegiadas desde el 17 de diciembre y el prefacio que toca', () => {
  assert.equal(dia('2026-11-29').titulo, 'Domingo I de Adviento');
  assert.equal(dia('2026-12-13').color, 'morado o rosa');
  assert.equal(dia('2026-12-16').prefacios[0], 'pf01/pf-adv1');
  assert.equal(dia('2026-12-18').titulo, 'Viernes de la semana III de Adviento');
  assert.equal(dia('2026-12-18').prefacios[0], 'pf01/pf-adv2');
});

test('Inmaculada en domingo de Adviento pasa al lunes', () => {
  assert.equal(dia('2026-12-08').titulo, 'Inmaculada Concepción de la bienaventurada Virgen María');
  assert.equal(dia('2024-12-08').titulo, 'Domingo II de Adviento');
  assert.match(dia('2024-12-09').titulo, /^Inmaculada.*trasladada/);
});

test('Navidad, Sagrada Familia, Epifanía y Bautismo', () => {
  assert.equal(dia('2026-12-27').titulo, 'La Sagrada Familia de Jesús, María y José');
  assert.equal(dia('2027-01-06').titulo, 'Epifanía del Señor');
  assert.equal(dia('2027-01-10').titulo, 'Bautismo del Señor');
  assert.equal(dia('2027-01-17').titulo, 'Domingo II del tiempo ordinario');
});

test('Cuaresma, Semana Santa y Pascua', () => {
  assert.equal(dia('2026-02-18').titulo, 'Miércoles de Ceniza');
  assert.equal(dia('2026-03-29').prefacios[0], 'pf04/pf-ramos');
  assert.equal(dia('2026-04-03').sinMisa, true);
  assert.equal(dia('2026-05-17').titulo, 'La Ascensión del Señor');
  assert.equal(dia('2026-05-24').color, 'rojo');
  assert.equal(dia('2026-06-07').titulo, 'El Santísimo Cuerpo y Sangre de Cristo');
});

test('San José y la Anunciación cuando caen en Semana Santa', () => {
  assert.match(dia('2008-03-15').titulo, /^San José.*anticipada/);
  assert.equal(dia('2008-03-19').titulo, 'Miércoles Santo');
  assert.match(dia('2013-04-08').titulo, /^Anunciación.*trasladada/);
  assert.match(dia('2024-04-08').titulo, /^Anunciación.*trasladada/);
});

test('calendario propio de España y tiempo ordinario', () => {
  assert.equal(dia('2026-07-25').prefacios[0], 'pf15/pf-santiago');
  assert.equal(dia('2026-10-12').prefacios[0], 'pf13/pf-pilar');
  assert.equal(dia('2026-11-22').titulo, 'Nuestro Señor Jesucristo, Rey del Universo');
  assert.equal(dia('2026-11-23').titulo, 'Lunes de la semana XXXIV del tiempo ordinario');
});

test('para 2026-2027 manda el calendario de la Conferencia Episcopal Española', () => {
  assert.equal(dia('2026-12-03').titulo, 'San Francisco Javier, presbítero');
  assert.equal(dia('2026-12-03').color, 'blanco');
  assert.equal(dia('2026-12-08').color, 'blanco o azul');
  assert.equal(dia('2026-12-04').opciones[0].r, 'memoria libre');
  assert.deepEqual(dia('2026-12-01').citas, ['Is 11, 1-10', 'Sal 71', 'Lc 10, 21-24']);
  assert.equal(dia('2027-04-26').titulo, 'San Isidoro, obispo y doctor de la Iglesia');
  assert.equal(dia('2027-10-15').prefacios[0], 'pf14/pf-virg');
  assert.equal(dia('2028-12-03').fuente, 'calculo');
});

test('el cálculo coincide con el calendario oficial en domingos, solemnidades y colores del tiempo', () => {
  const oficial = JSON.parse(readFileSync(new URL('../src/generado/calendario-cee.json', import.meta.url)));
  for (const [f, o] of Object.entries(oficial)) {
    if (f > '2027-11-27') continue;
    const c = calcular(f);
    if (!o.t && o.c && !o.c.includes(' o ')) assert.equal(c.color, o.c, f);
  }
});
