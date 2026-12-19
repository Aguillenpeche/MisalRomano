import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
const { outputFiles } = buildSync({
  stdin: { contents: "export * from './src/ciclos.ts'", resolveDir: process.cwd() },
  bundle: true,
  format: 'esm',
  write: false,
});
const { obras, obraDe, cicloDe, propioDe, formularios, varianteDe, validarBytes } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
test('El cambio de ciclo se produce el primer domingo de Adviento', () => {
  for (const [dia, c] of Object.entries({
    '2025-11-29': 'C',
    '2025-11-30': 'A',
    '2026-11-28': 'A',
    '2026-11-29': 'B',
    '2027-11-27': 'B',
    '2027-11-28': 'C',
  }))
    assert.equal(cicloDe(dia), c, dia);
});
test('68 documentos por ciclo y seis del santoral, sin duplicados', () => {
  const pdf = new Set(),
    huellas = new Set();
  for (const ciclo of ['A', 'B', 'C', 'IV']) {
    const filas = obras.filter((o) => o.lecturas[ciclo]);
    assert.equal(filas.length, ciclo === 'IV' ? 6 : 68);
    for (const o of filas) {
      const d = o.lecturas[ciclo];
      assert.ok(formularios[o.n]);
      assert.match(d.pdf, /^[a-z0-9]+\.pdf$/);
      assert.match(d.sha, /^[0-9a-f]{64}$/);
      assert.equal(d.pag.length % 2, 0);
      assert.ok(d.citas.length && d.pag.length);
      pdf.add(d.pdf);
      huellas.add(d.sha);
    }
  }
  assert.equal(pdf.size, 210);
  assert.equal(huellas.size, 210);
});
test('Se empareja la celebración con la fecha de España, incluidos traslados', () => {
  for (const [dia, id] of Object.entries({
    '2026-12-20': 'a4',
    '2026-12-25': 'ndia',
    '2026-12-27': 'familia',
    '2027-01-03': 'n2',
    '2027-01-06': 'epifania',
    '2027-01-10': 'bautismo',
    '2027-01-17': 'o2',
    '2027-03-19': 'sanjose',
    '2027-03-21': 'ssdr',
    '2027-03-25': 'ssjs',
    '2027-03-26': 'ssvs',
    '2027-03-27': 'ssvp',
    '2027-03-28': 'p1',
    '2027-04-05': 'anunciacion',
    '2027-05-09': 'ascension',
    '2027-05-16': 'pentecostes',
    '2027-05-23': 'trinitas',
    '2027-05-30': 'corpus',
    '2027-06-04': 'corjesu',
    '2027-07-25': 'santiago',
    '2027-11-21': 'o34',
    '2027-11-28': 'a1',
  }))
    assert.equal(obraDe(dia)?.id, id, dia);
  assert.equal(propioDe('2026-12-19'), 23);
  assert.equal(obraDe('2026-12-19'), undefined);
  assert.equal(obraDe('2025-09-14'), undefined);
});
test('El III Domingo de Pascua cambia la comunión. En Cuaresma manda el Evangelio elegido', () => {
  for (const [dia, variante] of [
    ['2026-04-19', 0],
    ['2027-04-11', 1],
    ['2025-05-04', 2],
  ]) {
    assert.equal(propioDe(dia), 110);
    assert.equal(varianteDe(110, cicloDe(dia)), variante);
  }
  assert.equal(varianteDe(66, 'B', 'Jn 4, 5-42'), 0);
  assert.equal(varianteDe(73, 'C', 'Lc 15, 1-3. 11-32'), 1);
  assert.equal(varianteDe(73, 'B', 'Jn 3, 14-21'), 2);
  assert.equal(varianteDe(80, 'B', 'Jn 11, 1-45'), 0);
  assert.equal(varianteDe(81, 'C', 'Jn 8, 12-20'), 1);
});
test('Se rechaza un documento modificado', async () => {
  await assert.rejects(validarBytes(new Uint8Array(4), obras[0].lecturas.A.sha));
});
test('El calendario español 2026–2027 cubre las 364 fechas y sus 52 domingos', () => {
  let domingos = 0,
    completos = 0;
  for (let t = Date.UTC(2026, 10, 29); t < Date.UTC(2027, 10, 28); t += 86400000) {
    const d = new Date(t),
      fecha = d.toISOString().slice(0, 10),
      n = propioDe(fecha),
      f = formularios[n];
    assert.ok(f, fecha);
    if (d.getUTCDay() === 0) {
      assert.ok(obraDe(fecha), fecha);
      domingos++;
    }
    if (f.p.every((p) => p.length)) completos++;
    else assert.ok(['2027-03-26', '2027-03-27'].includes(fecha), fecha);
    if (f.fecha) assert.equal(fecha, f.fecha);
    if (f.feria) assert.ok(formularios[f.feria] && !formularios[f.feria].comun);
  }
  assert.equal(domingos, 52);
  assert.equal(completos, 362);
});
test('Propio de las memorias y fiestas con remisiones del calendario', () => {
  for (const [d, n] of Object.entries({
    '2027-01-21': 199,
    '2027-04-26': 243,
    '2027-05-17': 188,
    '2027-06-05': 189,
    '2027-07-29': 309,
    '2027-09-29': 362,
    '2027-10-05': 368,
    '2027-11-02': 392,
    '2027-11-24': 411,
  })) {
    assert.equal(propioDe(d), n, d);
  }
  assert.notEqual(propioDe('2028-01-21'), 199);
});
