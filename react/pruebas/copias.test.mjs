import test from 'node:test';
import assert from 'node:assert/strict';
import { rotar, diaLocal } from '../src/historial.js';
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
