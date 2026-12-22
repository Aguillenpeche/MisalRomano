// Adaptaciones solo en la copia de prueba del libro generado. Mantener los ID de lectura.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

export function prepararLibro(dir = '.') {
  const ruta = dir + '/src/generado/libro.json';
  const libro = JSON.parse(readFileSync(ruta));
  const indices = new Map();
  function revisar(hijos) {
    for (const n of hijos) {
      if (typeof n === 'string') continue;
      if (n[1].id) indices.set(n[1].id, { n, hijos });
      revisar(n[2]);
    }
  }
  for (const p of Object.values(libro.chapters)) revisar(p.body);
  const nodo = id => {
    assert.ok(indices.has(id), 'Ha cambiado el libro en ' + id);
    return indices.get(id).n;
  };
  function sustituir(id, original, nuevo) {
    const v = nodo(id)[2];
    assert.ok(v.at(-1).includes(original), id);
    v[v.length - 1] = v.at(-1).replace(original, nuevo);
  }
  // Santa Sede, celebraciones en España, 2026. Madrid, Barcelona y Las Palmas.
  sustituir('t-pe03-5','tomó el cáliz, y, dándote gracias de nuevo, lo pasó','tomó el cáliz, dando gracias te bendijo y lo pasó');
  sustituir('t-pe03-19','Atiende los deseos de esta familia','Atiende los deseos y súplicas de esta familia');

  // CEE, Glosas y documentos, 3.ª edición, pp. 44-45.
  let invitaciones = 0;
  for (const [id,{n,hijos}] of indices) {
    if (!/^t-(c04|pe\d\d)-/.test(id)) continue;
    const t = n[2].at(-1);
    if (typeof t !== 'string') continue;
    const verbo = t.startsWith('Cada vez que comemos') ? 'Aclamemos' :
      t.startsWith('Sálvanos, Salvador del mundo') ? 'Proclamemos' : '';
    if (!verbo) continue;
    const i = hijos.indexOf(n);
    const previo = hijos.slice(0,i).reverse().find(x=>typeof x !== 'string');
    assert.equal(previo[2].at(-1).trim(),'O bien:');
    const aviso = structuredClone(nodo('t-c04-35'));
    aviso[1].id = id + '-invitacion';
    aviso[2][1] = verbo + ' el misterio de la fe.';
    hijos.splice(i,0,aviso);
    ++invitaciones;
  }
  assert.equal(invitaciones,22);
  // OGMR 132-134, 175. Preparación en el altar antes del saludo en el ambón.
  const zona = indices.get('t-c03-10').hijos;
  const saludo = [nodo('t-c03-11'), nodo('t-c03-12')];
  for (const t of saludo) { assert.ok(zona.includes(t)); zona.splice(zona.indexOf(t),1); }
  assert.ok(zona.includes(nodo('t-c03-20')));
  zona.splice(zona.indexOf(nodo('t-c03-20')),0,...saludo);
  nodo('t-c03-13')[2] = ['Si proclama el Evangelio el sacerdote, ora en secreto antes de ir al ambón.'];
  nodo('t-c03-10')[2] = ['Antes del Evangelio se canta el Aleluya con su versículo. En Cuaresma se emplea la aclamación correspondiente.'];
  const inicio = JSON.stringify(libro.chapters.c01);
  assert.ok(inicio.includes('salvo agua o medicinas.'));
  libro.chapters.c01=JSON.parse(inicio.replace('salvo agua o medicinas.',
    'salvo agua o medicinas. Los mayores, los enfermos y quienes los cuidan pueden comulgar aunque hayan comido en la última hora (canon 919 § 3).'));
  writeFileSync(ruta,JSON.stringify(libro));
  const ciclos = dir + '/src/datos/ciclos.json';
  const obras = JSON.parse(readFileSync(ciclos));
  for (const [pdf,antes,despues] of [['ac2.pdf','2 Tim 1, 8b-','2 Tim 1, 8b-10'],['bc5.pdf','Rom 8, 8-','Rom 8, 8-11']]) {
    const ed = obras.flatMap(o=>Object.values(o.lecturas)).find(x=>x.pdf===pdf);
    assert.ok(ed.citas.includes(antes));
    ed.citas[ed.citas.indexOf(antes)]=despues;
  }
  assert.equal(obras.flatMap(o=>Object.values(o.lecturas)).flatMap(e=>e.citas).filter(c=>/[-–—]$/.test(c)).length,0);
  writeFileSync(ciclos,JSON.stringify(obras));
}
