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
  // Ordinario completado con la 3.ª edición (Textos para la Liturgia), la OGMR y las Glosas de la CEE.
  const hermanos = id => { const i = indices.get(id); assert.ok(i, 'Ha cambiado el libro en ' + id); return i.hijos; };
  const rubrica = (id, texto) => ['p', { id, className: 'rub' }, [texto]];
  const verso = (id, base, texto) => { const n = structuredClone(nodo(base)); n[1].id = id; n[2][n[2].length - 1] = texto; return n; };
  function despues(id, ...nuevos) { const h = hermanos(id); h.splice(h.indexOf(nodo(id)) + 1, 0, ...nuevos); }
  function antes(id, ...nuevos) { const h = hermanos(id); h.splice(h.indexOf(nodo(id)), 0, ...nuevos); }
  // Saludo: plural cuando se nombran varios dones.
  sustituir('t-c02-4', 'esté con todos vosotros.', 'estén con todos vosotros.');
  sustituir('t-c02-7', 'esté con todos vosotros.', 'estén con todos vosotros.');
  despues('t-c02-11',
    rubrica('t-c02-tiempos', 'O bien, según el tiempo litúrgico:'),
    rubrica('t-c02-adviento', 'En Adviento:'),
    verso('t-c02-adviento-s', 't-c02-10', 'El Señor, que viene a salvarnos, esté con vosotros.'),
    rubrica('t-c02-navidad', 'En Navidad:'),
    verso('t-c02-navidad-s', 't-c02-10', 'La paz y el amor de Dios, nuestro Padre, que se ha manifestado en Cristo, nacido para nuestra salvación, estén con todos vosotros.'),
    rubrica('t-c02-cuaresma', 'En Cuaresma:'),
    verso('t-c02-cuaresma-s', 't-c02-10', 'La gracia y el amor de Jesucristo, que nos llama a la conversión, estén con todos vosotros.'),
    rubrica('t-c02-pascua', 'En la Cincuentena pascual:'),
    verso('t-c02-pascua-s', 't-c02-10', 'El Dios de la vida, que ha resucitado a Jesucristo, rompiendo las ataduras de la muerte, esté con todos vosotros.'),
    verso('t-c02-tiempos-r', 't-c02-11', 'Y con tu espíritu.'),
    rubrica('t-c02-obispo', 'Si preside el obispo, en este primer saludo dice: «La paz esté con vosotros».'),
    rubrica('t-c02-monicion', 'Después del saludo, el sacerdote, el diácono u otro ministro puede hacer una monición muy breve para introducir a los fieles en la Misa del día.'));
  antes('t-c02-13', rubrica('t-c02-aspersion', 'Los domingos, también en la Misa vespertina del sábado, el acto penitencial puede sustituirse por el rito de la bendición y aspersión del agua.'));
  despues('t-c02-28', rubrica('t-c02-invocaciones', 'El Misal ofrece otras dieciocho series de invocaciones para esta forma: seis para el tiempo ordinario y tres para cada uno de los tiempos de Adviento, Navidad, Cuaresma y Pascua.'));
  // Credo: OGMR 137 y rúbrica del Misal.
  nodo('t-c03-34')[2] = ['En las palabras que siguen, hasta «se hizo hombre», todos se inclinan. En Navidad y en la Anunciación del Señor, todos se arrodillan.'];
  nodo('t-c03-39')[2] = ['O bien, sobre todo en Cuaresma y en el tiempo de Pascua, el Símbolo de los Apóstoles:'];
  // Cordero de Dios.
  const agnus = nodo('t-c05-27')[2];
  assert.ok(agnus.at(-1).includes('Cordero de Dios que quitas'));
  agnus[agnus.length - 1] = agnus.at(-1).replaceAll('Cordero de Dios que quitas', 'Cordero de Dios, que quitas');
  // Rito de conclusión.
  antes('t-c06-0', rubrica('t-c06-avisos', 'Si es necesario, siguen breves avisos para el pueblo.'));
  antes('t-c06-2', rubrica('t-c06-solemne', 'Algunos días, antes de esta bendición, se dice una bendición solemne o una oración sobre el pueblo.'));
  sustituir('t-c06-2', 'Padre, Hijo y Espíritu Santo', 'Padre, Hijo ✠ y Espíritu Santo');
  despues('t-c06-11',
    rubrica('t-c06-pascua-o', 'O bien, sobre todo en los domingos de Pascua:'),
    verso('t-c06-pascua', 't-c06-11', 'Anunciad a todos la alegría del Señor resucitado. Podéis ir en paz.'));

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
