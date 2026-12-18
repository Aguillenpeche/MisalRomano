import type { NodeData, Link, Page } from './modelo';
import type { DiaLiturgico } from './calendario';
import { fold, fromDate, plain } from './lectura/utilidades.js';

export type Bloque = Exclude<NodeData, string>;
export const bloques = (n: NodeData[]) => n.filter((x): x is Bloque => typeof x !== 'string');
export function contenido(p: Page) {
  const contenedor = bloques(p.body)[0];
  const seccion = bloques(contenedor[2]).find((x) => x[0] === 'section');
  return bloques(seccion?.[2] ?? []).filter((n) => n[0] !== 'nav' || !!n[1].id);
}
export const texto = (n: NodeData): string =>
  typeof n === 'string' ? n : n[0] === 'br' ? ' ' : n[2].map(texto).join('');
export const clase = (n: Bloque, c: string) => n[1].className?.split(' ').includes(c) ?? false;
export function tramo(items: Bloque[], inicio?: string, fin?: string) {
  const pos = (id: string) => items.findIndex((v) => v[1].id === id);
  const a = inicio ? pos(inicio) : 0,
    b = fin ? pos(fin) : items.length;
  return a < 0 || b < 0 ? [] : items.slice(a, b);
}
export function catalogo(lista: Link[], capitulos: Record<string, Page>) {
  return lista.map((item) => {
    const [key, id] = item.href.split('/');
    const page = capitulos[key];
    const part = contenido(page).find((n) => n[1].id === id);
    const parrafos = bloques(part?.[2] ?? []).filter((n) => n[0] === 'p' && !clase(n, 'sigue'));
    const detalle = parrafos.find((n) => clase(n, 'psub'));
    const hint = detalle ? plain(texto(detalle)) : page.title;
    const nombre = fold(item.label + ' ' + (detalle ? hint : ''));
    const palabras = fold(parrafos.map(texto).join(' '));
    return { ...item, hint, nombre, palabras, grupo: fold(page.title), parrafos };
  });
}
export function buscarPrefacios(lista: ReturnType<typeof catalogo>, q: string) {
  const keys = fold(q).split(' ').filter(Boolean);
  const match = (s: string) =>
    keys.every((w) => (w.length <= 2 ? s.split(' ').includes(w) : s.includes(w)));
  const titulos = lista.filter((x) => match(x.nombre));
  const resultados = [
    ...titulos,
    ...lista.filter((x) => !titulos.includes(x) && match(x.nombre + ' ' + x.palabras)),
  ];
  return resultados.length ? resultados : lista.filter((x) => match(x.grupo));
}

// Se separan las partes ya incluidas en el Ordinario. Los textos alternativos
// tras el Amén siguen disponibles en el capítulo completo de cada plegaria.
export function partesPlegaria(p: Page) {
  const todas = contenido(p);
  const santo = todas.findIndex((n) => clase(n, 'pueblo') && clase(n, 'tx'));
  const inicio = todas.findIndex((n, i) => i > santo && clase(n, 'tx'));
  const fin = todas.length - 1 - [...todas].reverse().findIndex((n) => clase(n, 'pueblo'));
  return {
    propio: santo < 0 ? [] : todas.slice(0, santo).filter((n) => clase(n, 'tx')),
    cuerpo: todas.slice(inicio, fin + 1),
  };
}

export function ordinario(fecha: string, d: DiaLiturgico) {
  const domingo = fromDate(fecha).getDay() === 0;
  const difuntos = /fieles difuntos/i.test(d.titulo);
  const solemnidad = d.rango === 'solemnidad' && !difuntos;
  return {
    credo: !d.sinMisa && !difuntos && (domingo || solemnidad),
    gloria:
      !d.sinMisa &&
      !difuntos &&
      (solemnidad ||
        d.rango === 'fiesta' ||
        (domingo && !['adviento', 'cuaresma'].includes(d.tiempo)) ||
        /Octava de (Pascua|Navidad)|Jueves Santo|Vigilia pascual|Natividad del Señor/.test(d.titulo)),
  };
}

export function referido(fecha: string, id = '') {
  return 'guia/' + fecha + (id ? '--' + id : '');
}
