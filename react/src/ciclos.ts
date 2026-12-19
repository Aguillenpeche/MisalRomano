import catalogo from './datos/ciclos.json';
import lista from './datos/formularios.json';
import { adviento, diaLiturgico, pascua } from './calendario';
export type Ciclo = 'A' | 'B' | 'C';
export type Edicion = { pdf: string; sha: string; pag: number[]; citas: string[] };
export type Obra = {
  id: string;
  nombre: string;
  grupo: string;
  n: number;
  lecturas: Partial<Record<Ciclo | 'IV', Edicion>>;
};
export const obras: Obra[] = catalogo;
export type Origen = { id: string; url: string; revision: string };
export type Fuente = Origen & {
  p: number[][][];
  md?: string;
  santo?: string;
  fecha?: string;
  comun?: Origen;
  feria?: number;
};
export const formularios: Record<number, Fuente> = lista;
export const buscarObra = (id: string) => obras.find((o) => o.id === id);
export const edicion = (obra: Obra, ciclo: Ciclo) => (obra.lecturas[ciclo] ?? obra.lecturas.IV)!;
export async function validarBytes(bytes: Uint8Array<ArrayBuffer>, huella: string) {
  const suma = await crypto.subtle.digest('SHA-256', bytes);
  const revision = [...new Uint8Array(suma)].map((v) => v.toString(16).padStart(2, '0')).join('');
  if (revision !== huella) throw Error('El documento ha cambiado');
}

const dia = 86400000;
export function cicloDe(fecha: string): Ciclo {
  const y = Number(fecha.slice(0, 4));
  const liturgico = y + (Date.parse(fecha) >= adviento(y) ? 1 : 0);
  return (['C', 'A', 'B'] as const)[liturgico % 3];
}
const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const fijas = new Map(
  Object.entries(formularios)
    .filter(([, v]) => v.md)
    .map(([k, v]) => [v.md, Number(k)]),
);
const romanos =
  'I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII XXIV XXV XXVI XXVII XXVIII XXIX XXX XXXI XXXII XXXIII XXXIV'.split(
    ' ',
  );
export function propioDe(fecha: string): number | undefined {
  const t = Date.parse(fecha);
  if (!Number.isFinite(t)) return;
  const y = Number(fecha.slice(0, 4)),
    fechaMes = fecha.slice(5);
  const info = diaLiturgico(fecha);
  const nombre = sinTildes(info.titulo);
  const dow = new Date(t).getUTCDay();
  const pas = (t - pascua(y)) / dia;
  if (pas === -3) return 92;
  if (pas === -2) return 93;
  if (pas === -1) return 95;
  if (pas === 0) return 96;
  if (pas === 42) return 139;
  if (pas === 49) return 148;
  if (pas === 50 && nombre.includes('madre de la iglesia')) return 188;
  if (pas === 69 && nombre.includes('inmaculado corazon')) return 189;
  if (pas === 56) return 184;
  if (pas === 63) return 185;
  if (pas === 68) return 186;
  if (t === adviento(y) - 7 * dia) return 187;
  if (fechaMes === '12-25') return 32;
  if (fechaMes === '01-01') return 37;
  if (fechaMes === '01-06') return 40;
  if (nombre.includes('sagrada familia')) return 33;
  if (nombre.includes('bautismo del senor')) return 47;
  if (nombre.includes('domingo ii despues de navidad')) return 38;
  if (nombre.includes('sumo y eterno sacerdote')) return 183;
  if (nombre.startsWith('san jose, esposo')) return 229;
  if (nombre.startsWith('anunciacion del senor')) return 231;
  if (nombre.startsWith('inmaculada concepcion')) return 418;
  // El calendario de España y las solemnidades trasladadas prevalecen sobre la feria.
  if (info.rango && !nombre.startsWith('domingo ') && !nombre.includes('semana ')) {
    const id = fijas.get(fechaMes);
    if (id === undefined) return;
    const diaFijo = formularios[id].fecha;
    if (diaFijo) return diaFijo === fecha ? id : undefined;
    if (id === 322 && nombre.startsWith('san lorenzo,')) return id;
    if (
      id === 362 &&
      nombre.includes('miguel') &&
      nombre.includes('gabriel') &&
      nombre.includes('rafael')
    )
      return id;
    if (id === 411 && nombre.includes('andres dung')) return id;
    if (id === 368 && nombre.startsWith('temporas')) return id;
    if (id === 392 && nombre.includes('fieles difuntos')) return id;
    const titular = sinTildes(formularios[id].santo || '')
      .split(',')[0]
      .replace(/^la /, '');
    if (
      nombre.includes(titular) ||
      titular.includes(nombre) ||
      (fechaMes === '07-25' && nombre.includes('santiago')) ||
      (fechaMes === '08-15' && nombre.includes('asuncion')) ||
      (fechaMes === '12-28' && nombre.includes('inocentes')) ||
      (fechaMes === '06-29' && nombre.includes('pedro y pablo'))
    )
      return id;
    return;
  }
  if (info.tiempo === 'adviento') {
    const d = (t - adviento(y)) / dia;
    const m = Number(fecha.slice(8));
    if (!dow) return [0, 7, 14, 20][d / 7];
    if (fechaMes >= '12-17' && fechaMes <= '12-24') return 21 + m - 17;
    if (d >= 0 && d <= 19) return d;
  }
  if (info.tiempo === 'navidad') {
    if (fechaMes >= '12-29') return 34 + Number(fecha.slice(8)) - 29;
    if (dow && fechaMes < '01-14') return 40 + dow;
  }
  if (pas >= -46 && pas <= -4) return 94 + pas;
  if (pas > 0 && pas < 42) return 96 + pas;
  if (pas > 42 && pas < 49) return 140 + pas - 42;
  if (info.tiempo === 'ordinario') {
    const r = nombre.match(/^(?:domingo |\w+ de la semana )([ivx]+) (?:del|de) tiempo ordinario/);
    const n = r ? romanos.indexOf(r[1].toUpperCase()) + 1 : 0;
    if (n >= 1 && n <= 34) return 148 + n;
  }
}
export function obraDe(fecha: string) {
  const n = propioDe(fecha);
  if (n === undefined || (n >= 149 && n <= 182 && new Date(fecha).getUTCDay() !== 0)) return;
  return obras.find((x) => x.n === n && x.id !== 'ssdrprocesion');
}
export const varianteDe = (n: number, ciclo: Ciclo, evangelio = '') => {
  if (n === 110) return 'ABC'.indexOf(ciclo);
  const e = sinTildes(evangelio).replace(/\s/g, '');
  if (n === 66) return /(?:jn|juan)4[,.:]/.test(e) ? 0 : e ? 1 : ciclo === 'A' ? 0 : 1;
  if (n === 73)
    return /(?:jn|juan)9[,.:]/.test(e)
      ? 0
      : /(?:lc|lucas)15[,.:]/.test(e)
        ? 1
        : e
          ? 2
          : ciclo === 'A'
            ? 0
            : ciclo === 'C'
              ? 1
              : 2;
  if (n === 80)
    return /(?:jn|juan)11[,.:]/.test(e)
      ? 0
      : /(?:jn|juan)8[,.:]/.test(e)
        ? 1
        : e
          ? 2
          : ciclo === 'A'
            ? 0
            : ciclo === 'C'
              ? 1
              : 2;
  if (n === 81) return /(?:jn|juan)8[,.:]1[-–]/.test(e) ? 0 : e ? 1 : ciclo === 'C' ? 1 : 0;
  return 0;
};
