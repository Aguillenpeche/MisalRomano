// Leccionario · © Conferencia Episcopal Española.
import { fullDate } from './utilidades.js';
// El repositorio original publica cada día una selección fechada.
export const feed = '../lecturas.json';
export const defaultSource = 'mcd';
export const validDay = (x) =>
  x &&
  (!x.titulo || typeof x.titulo === 'string') &&
  Array.isArray(x.lecturas) &&
  x.lecturas.length > 0 &&
  x.lecturas.every(
    (i) =>
      i &&
      typeof i.tipo === 'string' &&
      (!i.fin || typeof i.fin === 'string') &&
      Array.isArray(i.texto) &&
      i.texto.length > 0 &&
      i.texto.every((t) => typeof t === 'string' || typeof t?.r === 'string'),
  );
export function chooseDay(cache, k, source = defaultSource) {
  const d = cache[k];
  return source === 'mcd' && validDay(d?.mcd)
    ? d.mcd
    : validDay(d)
      ? d
      : validDay(d?.mcd)
        ? d.mcd
        : null;
}
export function merge(cache, data, overwrite, bookmarks) {
  if (!data?.dias || typeof data.dias !== 'object') throw Error('Datos sin fechas');

  let n = 0;
  for (const [k, d] of Object.entries(data.dias)) {
    if (!fullDate(k) || (!validDay(d) && !validDay(d?.mcd))) continue;
    n++;
    if (!cache[k] || overwrite) {
      const old = cache[k];
      const item = validDay(d) ? { ...d } : { ...old };
      if (validDay(d?.mcd) || validDay(old?.mcd)) item.mcd = validDay(d?.mcd) ? d.mcd : old.mcd;
      cache[k] = item;
    }
  }
  if (!n) throw Error('Sin lecturas');
  const dates = Object.keys(cache).sort();
  for (const date of dates.slice(0, -60))
    if (!bookmarks.some((b) => b.href.startsWith('lecturas/') && b.href.includes(date)))
      delete cache[date];
}

// Algunos salmos tienen el segundo verso de la respuesta en la línea siguiente.
// Se conserva cada palabra y nunca se modifica el documento de origen.
export function psalm(lines) {
  const out = [],
    complete = new Map();
  for (const item of lines) {
    const prev = out.at(-1);
    if (
      typeof item === 'string' &&
      prev?.r &&
      !/[.!?»”]$/.test(prev.r.trim()) &&
      /^[a-záéíóúñü]/.test(item)
    ) {
      const [end, ...rest] = item.split('\n');
      const joined = prev.r + '\n' + end;
      complete.set(prev.r, joined);
      prev.r = joined;
      if (rest.length) out.push(rest.join('\n'));
    } else out.push(typeof item === 'string' ? item : { r: complete.get(item.r) || item.r });
  }
  return out;
}

// La respuesta de red puede ser válida, pero contener solo otras fechas.
export function resultadoLecturas(recibidas, guardadas, fecha, fuente) {
  const fechaVisible = fecha.split('-').reverse().join('/');
  const texto = chooseDay(recibidas, fecha, fuente);
  if (!texto)
    return chooseDay(guardadas, fecha, fuente)
      ? 'Se conserva la copia del ' + fechaVisible + '. No se han recibido textos nuevos.'
      : 'Las lecturas del ' + fechaVisible + ' aún no están disponibles.';
  if (!texto.lecturas.some((l) => /evangelio/i.test(l.tipo)) || texto.lecturas.length < 2)
    return 'Las lecturas del ' + fechaVisible + ' están incompletas.';
  if (fuente === 'mcd' && texto !== recibidas[fecha].mcd)
    return 'Para el ' + fechaVisible + ' solo se ha recibido Ciudad Redonda.';
  return 'Lecturas del ' + fechaVisible + ' actualizadas.';
}
