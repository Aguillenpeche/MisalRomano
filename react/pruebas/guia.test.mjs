import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { resultadoLecturas } from '../src/lectura/lecturas.js';
import { validarMisal } from '../src/copiasMisal.js';

const { outputFiles } = buildSync({
  stdin: {
    contents: "export * from './src/guia.ts'; export * from './src/calendario.ts';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  write: false,
});
const { partesPlegaria, clase, texto, ordinario, diaLiturgico, catalogo, buscarPrefacios, referido } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const libro = JSON.parse(readFileSync('src/generado/libro.json', 'utf8'));

test('La confirmación de actualización distingue textos nuevos, anteriores y ausentes', () => {
  const viernes = '2026-12-18',
    domingo = '2026-12-20';
  const lecturas = [
    { tipo: 'Primera lectura', texto: ['Texto'] },
    { tipo: 'Evangelio', texto: ['Texto'] },
  ];
  const datos = { [viernes]: { lecturas, mcd: { lecturas } } };
  assert.match(resultadoLecturas(datos, datos, domingo, 'mcd'), /20\/12\/2026 aún no están disponibles/);
  assert.match(resultadoLecturas(datos, datos, viernes, 'mcd'), /18\/12\/2026 actualizadas/);
  assert.match(resultadoLecturas({}, datos, viernes, 'mcd'), /conserva/);
  assert.match(resultadoLecturas({ [viernes]: { lecturas } }, datos, viernes, 'mcd'), /Ciudad Redonda/);
  assert.match(
    resultadoLecturas({ [domingo]: { lecturas: lecturas.slice(0, 1) } }, datos, domingo, 'cr'),
    /incompletas/,
  );
  assert.doesNotMatch(
    resultadoLecturas({ [domingo]: { lecturas: [] } }, datos, domingo, 'cr'),
    /actualizadas/,
  );
});
test('La búsqueda abarca los 93 prefacios por título, subtítulo y contenido', () => {
  const lista = catalogo(libro.prefaces, libro.chapters);
  assert.equal(buscarPrefacios(lista, '').length, 93);
  assert.ok(lista.every((x) => x.parrafos.filter((n) => clase(n, 'tx')).length === 2));
  assert.equal(buscarPrefacios(lista, '  san JOSE ')[0].href, 'pf14/pf-jose');
  assert.equal(buscarPrefacios(lista, 'Adviento II')[0].href, 'pf01/pf-adv2');
  assert.equal(buscarPrefacios(lista, 'doble expectacion')[0].href, 'pf01/pf-adv2');
  assert.ok(buscarPrefacios(lista, 'justo y necesario').length > 0);
  assert.equal(buscarPrefacios(lista, 'xyznoexiste').length, 0);
});
test('Se enlazan las diez plegarias después del Santo, sin repetir el diálogo inicial ni las variantes finales', () => {
  for (const { href } of libro.prayers) {
    const { propio, cuerpo } = partesPlegaria(libro.chapters[href]);
    assert.ok(cuerpo.length > 0, href);
    assert.equal(cuerpo.filter((n) => clase(n, 'cons')).length, 2, href);
    assert.equal(cuerpo.filter((n) => clase(n, 'pueblo')).length, 4, href);
    assert.ok(clase(cuerpo.at(-1), 'pueblo'));
    assert.match(texto(cuerpo.at(-1)), /Amén/);
    assert.doesNotMatch(
      [...propio, ...cuerpo].map(texto).join(' '),
      /Santo, Santo, Santo|Levantemos el corazón|Continuar:/,
    );
  }
});
test('El calendario distingue solemnidad, fiesta, memoria, domingo y ausencia de Misa', () => {
  assert.equal(diaLiturgico('2026-12-03').rango, 'memoria obligatoria');
  assert.equal(diaLiturgico('2026-12-25').rango, 'solemnidad');
  assert.equal(diaLiturgico('2026-12-26').rango, 'fiesta');
  const o = (f) => ordinario(f, diaLiturgico(f));
  assert.deepEqual(o('2026-12-18'), { credo: false, gloria: false });
  assert.deepEqual(o('2026-12-20'), { credo: true, gloria: false });
  assert.deepEqual(o('2026-12-25'), { credo: true, gloria: true });
  assert.deepEqual(o('2026-12-26'), { credo: false, gloria: true });
  assert.deepEqual(o('2027-01-17'), { credo: true, gloria: true });
  assert.ok(diaLiturgico('2027-03-26').sinMisa);
});
test('La copia de seguridad acepta los marcadores de la guía y los de las versiones anteriores', () => {
  const fecha = '2026-12-19';
  const marcas = [
    referido(fecha, 'c03-h4'),
    'c03/' + fecha + '--c03-h1',
    'lecturas/l-' + fecha + '-2',
    'c02/c02-h3',
  ].map((href) => ({ href, label: 'Lectura', snippet: 'Texto' }));
  const datos = {
    ajustes: { theme: 'blanco', align: 'left', source: 'mcd', scale: 1, line: 1.62, rate: 1, voice: '' },
    preparacion: { day: fecha, pe: '', pf: '' },
    marcas,
    ultima: marcas[0],
  };
  assert.deepEqual(validarMisal(datos).marcas, marcas);
});
