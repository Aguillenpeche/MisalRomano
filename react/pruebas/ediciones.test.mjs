import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { createHash } from 'node:crypto';

const { outputFiles } = buildSync({
  stdin: {
    contents: "export * from './src/calendario.ts'; export * from './src/ediciones.ts'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  write: false,
});
const modulo = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
const { calendarioRemoto, diaLiturgico, adviento } = await import(modulo);
const base = { inicio: 2026, hasta: '2027-12-31', sha256: '0'.repeat(64) };

test('Falta de red, edición siguiente, recarga, acción manual y rechazo de índices antiguos', async () => {
  const antes = global.fetch;
  try {
    let copia = null,
      consultas = 0;
    const guardar = (datos) => {
      copia = structuredClone(datos);
      return true;
    };
    const consulta = calendarioRemoto(null, guardar);
    assert.equal(consulta.estado().hasta, '2027-12-31');
    assert.equal(consulta.estado().comprobado, '');
    const fecha = '2028-02-29';
    assert.equal(diaLiturgico(fecha).fuente, 'calculo');
    const dias = {};
    for (let d = adviento(2027); d < adviento(2028); d += 86400000) {
      dias[new Date(d).toISOString().slice(0, 10)] = { c: 'verde' };
    }
    const raw = JSON.stringify(dias);
    const ed = {
      inicio: 2027,
      hasta: Object.keys(dias).at(-1),
      sha256: createHash('sha256').update(raw).digest('hex'),
    };
    let indice = { version: 1, ediciones: [base, ed] };
    const iniciar = (manual = true) => consulta('2027-11-28', manual, new AbortController().signal);
    global.fetch = async () => {
      throw Error('Sin red');
    };
    assert.match(await iniciar(), /conserva/);
    assert.equal(consulta.estado().fallo, true);
    assert.equal(consulta.estado().comprobado, '');
    let cuerpo = raw + ' ';
    global.fetch = async (url) => {
      if (url.endsWith('indice.json')) {
        consultas++;
        return Response.json(indice);
      }
      assert.ok(url.endsWith('/2027.json'));
      return new Response(cuerpo);
    };
    assert.match(await iniciar(), /conserva/);
    assert.equal(copia, null);
    cuerpo = raw;
    assert.equal(await iniciar(false), 'Calendario actualizado.');
    assert.equal(consulta.estado().hasta, ed.hasta);
    assert.equal(consulta.estado().comprobado, '2027-11-28');
    assert.match(consulta.estado().hora, /^\d\d:\d\d$/);
    assert.equal(consulta.estado().fallo, false);
    assert.equal(diaLiturgico(fecha).fuente, 'cee');
    assert.equal(diaLiturgico('2027-11-27').fuente, 'cee');
    assert.equal(diaLiturgico('2027-11-28').color, 'verde');
    assert.equal(await iniciar(false), '');
    assert.equal(consultas, 2);
    assert.equal(await iniciar(), 'Calendario al día.');
    assert.equal(consultas, 3);
    const otro = await import(modulo + '#recarga');
    const recarga = otro.calendarioRemoto(copia, guardar);
    assert.deepEqual(recarga.estado(), consulta.estado());
    assert.equal(otro.diaLiturgico(fecha).fuente, 'cee');
    indice = { version: 1, ediciones: [base] };
    assert.match(await iniciar(), /conserva/);
    delete dias[fecha];
    cuerpo = JSON.stringify(dias);
    indice.ediciones.push({ ...ed, sha256: createHash('sha256').update(cuerpo).digest('hex') });
    assert.match(await iniciar(), /conserva/);
    assert.equal(consulta.estado().hasta, ed.hasta);
    assert.equal(consulta.estado().fallo, true);
    assert.equal(consulta.estado().hora, recarga.estado().hora);
    assert.ok(copia.nuevas[0].dias[fecha]);
    assert.deepEqual(diaLiturgico('2027-01-11').citas, ['Heb 1, 1-6', 'Sal 96', 'Mc 1, 14-20']);
  } finally {
    global.fetch = antes;
  }
});

test('Una edición anterior conserva la fecha de comprobación sin inventar una hora', async () => {
  const { calendarioRemoto } = await import(modulo + '#anterior');
  const anterior = calendarioRemoto({ comprobado: '2026-12-19', nuevas: [] }, () => true);
  assert.equal(anterior.estado().comprobado, '2026-12-19');
  assert.equal(anterior.estado().hora, '');
  assert.equal(anterior.estado().hasta, '2027-12-31');
  const rota = calendarioRemoto({ comprobado: '2026-02-30', nuevas: [] }, () => true);
  assert.equal(rota.estado().comprobado, '');
  assert.equal(rota.estado().hora, '');
});
