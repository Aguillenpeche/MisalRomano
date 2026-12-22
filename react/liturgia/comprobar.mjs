import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
export async function comprobar(m){
  for (const anio of ['2026','2027','2028']) {
    const indice=m.indiceAnual(anio);
    const fechas=new Set(indice.map(s=>s.fecha));
    assert.equal(fechas.size,anio==='2028'?366:365);
    for(const f of fechas) {
      const fichas=m.santosDe(f);
      assert.ok(fichas.every(s=>s.nombre && !/undefined|San Santiago|<|>/.test(s.nombre)));
      assert.equal(new Set(fichas.map(s=>s.nombre)).size,fichas.length,f);
      assert.ok(m.enlaceDelDia(f).startsWith(f.endsWith('07-07') ? 'https://iglesianavarra.org/' : 'https://www.vaticannews.va/es/santos/'));
    }
    assert.equal(m.buscarSantos(indice,'jose maria escriva')[0]?.fecha,anio+'-06-26');
    assert.equal(m.buscarSantos(indice,'Cabrini')[0]?.fecha,anio+'-12-22');
  }
  for(const [f,re] of [['04-26',/Isidoro/],['05-15',/Isidro/],['07-25',/Santiago/],
    ['08-09',/Teresa Benedicta/],['08-15',/Asunción/],['10-12',/Pilar/],['11-12',/Josafat/]]) {
    const lista=m.santosDe('2027-'+f).filter(s=>re.test(s.nombre));
    assert.equal(lista.length,1,f);
    assert.equal(lista[0].origen,'cee',f);
  }
  assert.equal(m.santosDe('2027-07-07')[0].origen,'local');
  assert.match(m.diaLiturgico('2026-12-13').titulo,/Adviento/);
  assert.match(m.santosDe('2026-12-13')[0].nombre,/Lucía/);
  assert.deepEqual(m.coloresMuestra(m.diaLiturgico('2026-12-13').color),['morado','rosa']);
  assert.deepEqual(m.coloresMuestra(m.diaLiturgico('2027-12-08').color),['blanco','azul']);
  console.log('Santoral y calendario comprobados para 2026, 2027 y 2028');
  const libro=JSON.parse(readFileSync('src/generado/libro.json','utf8'));
  const fijo=JSON.stringify(libro.chapters);
  for(const verbo of ['Aclamemos','Proclamemos'])
    assert.equal(fijo.split(verbo+' el misterio de la fe.').length-1,11);
  const III=JSON.stringify(libro.chapters.pe03);
  assert.match(III,/tomó el cáliz, dando gracias te bendijo y lo pasó/);
  assert.match(III,/Atiende los deseos y súplicas de esta familia/);
  assert.match(JSON.stringify(libro.chapters.pe02),/dándote gracias de nuevo/);
  assert.equal(libro.prefaces.length,93);
  assert.equal(libro.prayers.length,10);
  const lectura=(tipo,cita='')=>({tipo,cita,texto:['Texto de control']});
  const una=lectura('Primera lectura'),sal=lectura('Salmo responsorial'),
    ev=lectura('Evangelio','Lectura del santo evangelio según san Lucas (1,46-56)');
  const d='2026-12-22', original={lecturas:[una,sal,ev]};
  const a=m.integrar(d,original,{});
  assert.deepEqual(a.lecturas.map(x=>x.tipo),['Primera lectura','Salmo responsorial','Aleluya','Evangelio']);
  assert.equal(a.lecturas[2].texto.length,3);
  assert.equal(original.lecturas.length,3);
  assert.equal(m.integrar(d,a,{}).lecturas.length,4);
  for (const lecturas of [[una,ev],[una,sal,lectura('Versículo antes del Evangelio')],[una,sal,ev,ev]]) {
    assert.equal(m.integrar(d,{lecturas},{}),null);
    assert.ok(!m.resultadoLecturas({[d]:{lecturas}}, {}, d,'cr').includes('actualizadas'));
  }
  assert.equal(m.corresponde('Lc 1, 26-38','Lc 1, 26-38. 42'),false);
  assert.equal(m.corresponde('Juan 1, 6-8. 19-28','Jn 1,6-8.19-28'),true);
  assert.equal(m.normalizarPlan({day:d,pe:'pe04',pf:'pf01/pf-adv2'}).pf,'');
  assert.equal(m.normalizarPlan({day:'2027-02-14',pe:'pe04',pf:''}).pe,'');
  assert.ok(m.permiteIV('2027-01-17'));
  assert.ok(!m.permiteIV('2027-07-22'));
  for(const f of ['02-14','02-21','02-28','03-07','03-14','04-26','07-22']){
    const k='2027-'+f;
    assert.ok(m.propioEspecial(k)); assert.ok(!m.permiteIV(k));
  }
  const dom=m.diaLiturgico('2027-01-10');
  assert.equal(dom.citas.at(-1),'Mc 1, 7-11');
  assert.equal(m.diaLiturgico('2027-03-25').citas.at(-1),'Jn 13, 1-15');
  assert.equal(m.integrar('2027-03-25',original,{}),null);
  for(const f of ['2027-07-20','2027-10-13','2027-11-02'])assert.ok(m.diaLiturgico(f).citas.length);
  for(const year of [2027,2028,2029,2030]){
    const pascua=m.pascua(year);
    for(const n of [-46,-42,-2,0,1,2,3,4,5,6,7,8,48,49,50]){
      const f=new Date(pascua+n*86400000).toISOString().slice(0,10);
      assert.equal(m.sinAleluya(f),n<0);
      assert.equal(m.secuenciaObligatoria(f),[0,49].includes(n));
      const b=[['p',{id:'t-c06-12'},['Demos gracias a Dios.']]];
      assert.equal(JSON.stringify(m.conclusion(f,b)).includes('aleluya, aleluya.'), (n>=0&&n<=7)||n===49);
    }
  }
  assert.equal(m.cicloDe('2027-11-27'),'B');assert.equal(m.cicloDe('2027-11-28'),'C');
  // Descarga simulada del siguiente ciclo, sin conexión ni datos de los usuarios.
  const real=globalThis.fetch;
  try {
    let copia, raw, huella;
    const hasta='2028-12-31', dias={};
    for(let n=m.adviento(2027);n<=Date.parse(hasta);n+=86400000)
      dias[new Date(n).toISOString().slice(0,10)]={c:'verde',l:['Is 1, 1','Sal 21','Mt 1, 1-3']};
    const prueba=m.calendarioRemoto(null,valor=>{copia=valor;return true;});
    const actualizar=async(datos,fallar=false)=>{
      raw=JSON.stringify(datos);
      huella=fallar?'b'.repeat(64):createHash('sha256').update(raw).digest('hex');
      globalThis.fetch=async url=>url.endsWith('indice.json') ? Response.json({version:1,
        ediciones:[{inicio:2026,hasta:'2027-12-31',sha256:'a'.repeat(64)},{inicio:2027,hasta,sha256:huella}]}) : new Response(raw);
      return prueba('2027-11-27',true,new AbortController().signal);
    };
    const f='2028-02-29';
    assert.match(await actualizar({...dias,[f]:undefined}),/conserva/);
    assert.match(await actualizar({...dias,[f]:{c:'verde',l:['Is 1, 1','Sal 21','Mc 1, 7-']}}),/conserva/);
    assert.match(await actualizar({...dias,[f]:{c:'verde',l:['Is 1, 1','Sal 21']}}),/conserva/);
    assert.match(await actualizar(dias,true),/conserva/);
    assert.equal(prueba.estado().hasta,'2027-12-31');
    assert.match(await actualizar(dias),/actualizado/);
    assert.equal(prueba.estado().hasta,hasta);
    assert.match(await actualizar({...dias,[f]:undefined}),/conserva/);
    assert.equal(prueba.estado().hasta,hasta);
    assert.equal(m.calendarioRemoto(copia,()=>true).estado().hasta,hasta);
  } finally {globalThis.fetch=real;}
  console.log('Control litúrgico de la prueba superado');
}
