import { versionCalendario } from './calendario';
import { fold, fullDate } from './lectura/utilidades.js';
import { nombres } from './datos/santoral';

export type Santo = { nombre: string; nota: string; grado: string; origen: 'cee' | 'santoral' | 'local' };
const normal = (s: string) => fold(s).replace(/\bjose maria\b/g, 'josemaria');
const clave = (s: string) => normal(s)
  .replace(/^los siete fundadores.*/, 'siete fundadores')
  .replace(/\bbienaventurada /g, '')
  .replace(/^((?:san |santa |santo )?(?:santiago|brigida|teresa benedicta|clara|josafat|eduvi(?:gis|ges))|santos simon y judas)\b.*/, '$1')
  .replace('eduviges','eduvigis')
  .replace(/^(?:nuestra senora|virgen maria) (?:de |del )?/, '')
  .replace(/^(?:la |los |las )?(?:san|santo|santos|santa|santas|beato|beata) /, '')
  .replace(/\b(?:e|y|de|la|el|obispo|papa|presbiteros?)\b/g, ' ').replace(/ +/g,' ').trim();
const misma = (a: string, b: string) => {
  const x = clave(a), y = clave(b);
  return x === y || (x + ' ').startsWith(y + ' ') || (y + ' ').startsWith(x + ' ') ||
    (x.startsWith('inmaculada concepcion') && y.startsWith('inmaculada concepcion')) ||
    (x.startsWith('protomartires') && y.startsWith('protomartires'));
};
const propio = /^(?:san(?:ta|to)?s?\b|santiago\b|beat[oa]s?\b|bienaventurada virgen|nuestra señora|los santos|todos los santos|los siete fundadores|cátedra de san|conversión de san|natividad de san)|virgen maría/i;

// El santoral es una consulta. Nunca cambia la celebración, sus lecturas ni su color.
export function santosDe(fecha: string): Santo[] {
  const md = fecha.slice(5);
  const local = md === '07-07';
  const seleccion: Santo[] = (nombres[md] || []).map(([nombre, nota]) => ({
    nombre, nota: nota || '', grado: '', origen: local ? 'local' : 'santoral',
  }));
  const cee = versionCalendario()[fecha];
  if (!cee) return seleccion;
  const resultado: Santo[] = [];
  const incluir = (titulo?: string, rango?: string) => {
    if (!titulo) return;
    const t = titulo.replace(/^Octava de la Natividad del Señor Santa María/i,'Santa María')
      .replace(/,? conm\.$/i,'');
    if (!propio.test(t) || /^Santa María en Sábado/i.test(t) || /^Dedicación /i.test(t)) return;
    const i = seleccion.findIndex(s => misma(s.nombre,t));
    const item = i < 0 ? undefined : seleccion.splice(i,1)[0];
    const grado = rango || (/conm\.$/i.test(titulo) ? 'conmemoración' : '');
    const nombre = item?.nombre || (/^(San |Santa |Santo |Beato |Beata )/.test(t) ? t.split(',')[0] : t);
    const detalle = t.startsWith(nombre + ', ') ? t.slice(nombre.length+2) : '';
    const nota = item?.nota || (detalle ? detalle[0].toUpperCase()+detalle.slice(1)+'.' : '');
    if (!resultado.some(s=>s.nombre === nombre)) resultado.push({nombre, nota, grado, origen:'cee'});
  };
  incluir(cee.t, cee.r);
  cee.o?.forEach(o => incluir(o.t, o.r));
  return [...resultado, ...seleccion];
}

export function indiceAnual(anio: string) {
  return Object.keys(nombres).map(md => anio + '-' + md).filter(d => fullDate(d)).flatMap(fecha =>
    santosDe(fecha).map(s => ({ fecha, nombre:s.nombre, texto:normal(s.nombre) })));
}
export function buscarSantos(indice: ReturnType<typeof indiceAnual>, texto: string) {
  const palabras = normal(texto).split(' ').filter(Boolean);
  return palabras.length ? indice.filter(s => palabras.every(p => s.texto.includes(p))) : [];
}
export function enlaceDelDia(fecha: string) {
  return fecha.endsWith('-07-07') ? 'https://iglesianavarra.org/calendario-liturgico/' :
    'https://www.vaticannews.va/es/santos/' + fecha.slice(5).replace('-', '/') + '.html';
}
