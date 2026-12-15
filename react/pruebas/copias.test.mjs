import test from 'node:test';
import assert from 'node:assert/strict';
import { rotar, diaLocal, agruparPorFecha } from '../src/historial.js';
import { escribirConjunto } from '../src/personales.js';

test('La rotación mantiene 12 días distintos, el cambio anterior, 12 manuales y tres de seguridad', () => {
  let filas = [];
  function crear(tipo, dia) {
    const nueva = { tipo, dia, id: (filas.at(-1)?.id || 0) + 1 };
    const { previa, borrar } = rotar(filas, nueva);
    filas = filas.filter((f) => !borrar.includes(f));
    if (previa) previa.tipo = 'anterior';
    filas.push(nueva);
  }
  for (let n = 1; n <= 16; n++) {
    const dia = diaLocal(new Date(2026, 11, n, 0, 1));
    crear('automatica', dia);
    crear('manual', dia);
    crear('automatica', dia);
    crear('seguridad', dia);
  }
  const autos = filas.filter((f) => f.tipo === 'automatica');
  assert.equal(autos.length, 12);
  assert.equal(autos[0].dia, '2026-12-05');
  assert.equal(new Set(autos.map((f) => f.dia)).size, 12);
  for (const [k, v] of Object.entries({ anterior: 1, seguridad: 3, manual: 12 }))
    assert.equal(filas.filter((f) => f.tipo === k).length, v);
});

test('Si falta espacio a mitad de una restauración se recuperan los valores previos', () => {
  const estado = new Map([
    ['a', '"anterior"'],
    ['b', '"previo"'],
  ]);
  const almacen = {
    getItem: (k) => estado.get(k) ?? null,
    setItem: (k, v) => {
      if (k === 'b') throw Error('sin espacio');
      estado.set(k, v);
    },
    removeItem: (k) => estado.delete(k),
  };
  assert.throws(() => escribirConjunto(almacen, { a: 'a', n: 5, b: 'mucho más largo' }));
  assert.deepEqual(
    [...estado],
    [
      ['a', '"anterior"'],
      ['b', '"previo"'],
    ],
  );
});

import { validarMisal } from '../src/copiasMisal.js';
test('Solo se restauran ajustes y destinos internos válidos, sin sustituir el leccionario', () => {
  const base = {
    ajustes: {
      theme: 'noche',
      align: 'left',
      source: 'cr',
      scale: 1.08,
      line: 1.62,
      rate: 1,
      voice: 'voz',
    },
    preparacion: { day: '2026-12-15', pf: 'pf01/pf-adv1', pe: 'pe02' },
    marcas: [{ href: 'c03/misa', label: 'Lectura', snippet: 'Texto' }],
    ultima: null,
  };
  assert.deepEqual(validarMisal({ ...base, dias: 'dato externo' }), base);
  assert.throws(() =>
    validarMisal({ ...base, marcas: [{ href: 'https://example.com', label: '', snippet: '' }] }),
  );
  assert.throws(() => validarMisal({ ...base, ajustes: { ...base.ajustes, scale: 30 } }));
  assert.throws(() =>
    validarMisal({ ...base, preparacion: { ...base.preparacion, day: '2026-02-31' } }),
  );
});

test('El calendario agrupa por día local y conserva todas las copias, incluso a la misma hora', () => {
  const antes = new Date(2026, 11, 31, 23, 59, 59).getTime();
  const despues = antes + 1000;
  const filas = [
    { id: 1, fecha: antes, tipo: 'automatica' },
    { id: 2, fecha: despues, tipo: 'manual' },
    { id: 3, fecha: despues, tipo: 'seguridad' },
    { id: 4, fecha: despues + 1000, tipo: 'automatica' },
  ];
  const dias = agruparPorFecha(filas);
  assert.deepEqual([...dias.keys()], ['2027-01-01', '2026-12-31']);
  assert.deepEqual(dias.get('2027-01-01').map((f) => f.id), [4, 3, 2]);
  assert.deepEqual(dias.get('2026-12-31'), [filas[0]]);
  assert.equal(dias.has('2027-01-02'), false);
  assert.equal(agruparPorFecha([]).size, 0);
  assert.deepEqual(filas.map((f) => f.id), [1, 2, 3, 4]);
});
