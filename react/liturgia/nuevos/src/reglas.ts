import { diaLiturgico, pascua, type DiaLiturgico } from './calendario';
import type { Bloque } from './guia';
import type { Plan } from './modelo';

const desdePascua = (fecha: string) =>
  (Date.parse(fecha) - pascua(Number(fecha.slice(0, 4)))) / 86400000;

export const calendarioCEE = 'https://www.conferenciaepiscopal.es/calendario-liturgico-pastoral-2026-2027/';
export const prefacioMagdalena = 'https://doctrina.conferenciaepiscopal.es/wp-content/uploads/2021/06/PrefacioSantaMariaMagdalena.pdf';
export function propioEspecial(fecha: string, d = diaLiturgico(fecha)) {
  const num = [-42, -35, -28, -21, -14].indexOf(desdePascua(fecha));
  if (num >= 0 && d.tiempo === 'cuaresma')
    return 'Prefacio propio del ' + ['I','II','III','IV','V'][num] + ' domingo de Cuaresma';
  if (/^San Isidoro\b/i.test(d.titulo)) return 'Prefacio propio de san Isidoro';
  if (/^Santa María Magdalena\b/i.test(d.titulo)) return 'Prefacio de santa María Magdalena';
  return '';
}
export function enlaceEspecial(fecha: string, d: DiaLiturgico) {
  if (/^Santa María Magdalena\b/i.test(d.titulo)) return prefacioMagdalena;
  return fecha >= '2026-11-29' && fecha <= '2027-12-31'
    ? calendarioCEE : 'https://www.conferenciaepiscopal.es/liturgia-en-espanol/';
}
export function permiteIV(fecha: string, dia = diaLiturgico(fecha)) {
  // OGMR 365 d. La IV tiene un prefacio inseparable. La II no tiene esta restricción.
  if (dia.sinMisa || dia.tiempo === 'triduo' || propioEspecial(fecha, dia)) return false;
  const n = desdePascua(fecha);
  if ((n >= 0 && n <= 7) || n === -46 || n === -7 || n === 49 ||
      /Octava de Navidad|Epifanía del Señor|Sagrada Familia|Ascensión del Señor/.test(dia.titulo))
    return false;
  if (dia.rango === 'solemnidad') return false;
  if (dia.rango === 'fiesta' && dia.prefacios.some(x => /^pf(08|09|10|12|13|14|15)\//.test(x))) return false;
  return true;
}
export function normalizarPlan<T extends Plan>(plan: T): T {
  if (plan.pe !== 'pe04') return plan;
  if (!permiteIV(plan.day)) return { ...plan, pe: '', pf: plan.pf === 'propio' ? '' : plan.pf };
  // No almacenar un enlace de prefacio externo para la Plegaria IV.
  return plan.pf ? { ...plan, pf: '' } : plan;
}
export function secuenciaObligatoria(fecha: string) {
  return [0,49].includes(desdePascua(fecha));
}
export function sinAleluya(fecha: string) {
  const dist = desdePascua(fecha);
  return dist >= -46 && dist <= -2;
}
export function conclusion(fecha: string, final: Bloque[]): Bloque[] {
  const n = desdePascua(fecha);
  if (n === -3)
    return [['p',{id:'traslado',className:'rub'},[
      'Cuando se hace el traslado del Santísimo Sacramento, después de la oración tras la comunión se omiten los ritos de conclusión. Sigue la procesión al lugar de la reserva.'
    ]], ['p',{id:'si-no-traslado',className:'rub'},['Si no se hace el traslado, la Misa termina del modo habitual.']], ...final];
  if (!((n >= 0 && n <= 7) || n === 49)) return final;
  return final.map(b=>{
    if (!/^t-c06-(5|7|9|11|12|pascua)$/.test(b[1].id || '')) return b;
    return [b[0], b[1], b[2].map(x => typeof x === 'string' ?
      x.replace(/(ir en paz|gracias a Dios)\.$/i,'$1, aleluya, aleluya.') : x)];
  });
}
