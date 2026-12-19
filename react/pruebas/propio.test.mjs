import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
const { outputFiles } = buildSync({
  stdin: {
    contents:
      "export * from './src/guia.ts'; export * from './src/insertar.ts'; export * from './src/propio.ts'; export * from './src/calendario.ts';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
});
const { insertar, lugarEnOrdinario, contenido, texto, separar, partes, ordinario, diaLiturgico } =
  await import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
  );
const sabado = '2026-12-19',
  domingo = '2026-12-20';
const libro = JSON.parse(readFileSync('src/generado/libro.json', 'utf8'));
const base = ['c02', 'c03', 'c04', 'c05', 'c06'].flatMap((id) => contenido(libro.chapters[id]));
const textos = partes.map((_, i) => ({
  texto: 'Texto de ensayo ' + i,
  cita: i % 3 === 0 ? 'Cita de prueba' : '',
}));
test('Se intercalan exactamente cinco partes en el orden de celebración', () => {
  const antes = JSON.stringify(base);
  const nodos = insertar(base, textos);
  assert.deepEqual(
    nodos.filter((n) => n[1].className === 'propio-tit').map(texto),
    partes.map((x) => x[1]),
  );
  const ids = nodos.map((n) => n[1].id).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length);
  const orden = [
    'antifona-entrada',
    'c02-h1',
    'c02-h5',
    'texto-c02-h5',
    't-c02-45',
    'c03-h1',
    't-c04-17',
    'sobre-ofrendas',
    't-c04-18',
    't-c04-19',
    'l05-prefacio',
    't-c05-37',
    'antifona-comunion',
    't-c05-38',
    'c05-h5',
    't-c05-47',
    'texto-c05-h5',
    't-c05-48',
  ];
  let ultimo = -1;
  for (const id of orden) {
    assert.ok(ids.indexOf(id) > ultimo, id);
    ultimo = ids.indexOf(id);
  }
  assert.equal(JSON.stringify(base), antes);
});
test('El Ordinario se conserva si el formulario está ausente o incompleto', () => {
  assert.equal(insertar(base), base);
  assert.equal(insertar(base, textos.slice(1)), base);
  assert.throws(() => separar('Sin datos', domingo));
  assert.throws(() => separar('Adviento<br>19 de diciembre<br>Antífona de entrada', sabado));
  assert.throws(() => separar('Adviento<br>19 de diciembre<br>Antífona de entrada', domingo));
});
test('Credo y lecturas corresponden al formulario seleccionado', () => {
  for (const [dia, credo, n] of [
    [sabado, false, 3],
    [domingo, true, 4],
  ]) {
    const ficha = diaLiturgico(dia);
    assert.deepEqual(ordinario(dia, ficha), { credo, gloria: false });
    assert.equal(ficha.citas.length, n);
    assert.equal(ficha.prefacios[0], 'pf01/pf-adv2');
  }
});

test('Cada antífona y oración devuelve al punto correspondiente del Ordinario', () => {
  const ids = new Set(base.map((n) => n[1].id).filter(Boolean));
  for (const n of insertar(base, textos)) {
    if (n[1].id) assert.ok(ids.has(lugarEnOrdinario(n[1].id)), n[1].id);
  }
  assert.equal(lugarEnOrdinario('texto-c02-h5'), 'c02-h5');
  assert.equal(lugarEnOrdinario('ref-antifona-comunion'), 't-c05-38');
  assert.equal(lugarEnOrdinario('t-c04-18'), 't-c04-18');
});
