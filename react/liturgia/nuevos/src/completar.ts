import type { Day, Days, Reading } from './modelo';
import { diaLiturgico } from './calendario';
import { secuenciaObligatoria, sinAleluya } from './reglas';
import { validDay, completa } from './lectura/lecturas.js';
import { fullDate } from './lectura/utilidades.js';

type Extra = {
  ref: string; respuesta: string; verso: string; evangelio: string;
  secuencia?: string; url: string;
};
type Extras = Record<string, Extra>;
const madrid = 'https://oracionyliturgia.archimadrid.org/wp-content/uploads/';
// Respaldo puntual si el boletín mensual no se puede descargar. Madrid, 22-XII-2026, p. 43.
const fijo: Extras = {
  '2026-12-22': {
    ref: '', respuesta: 'Aleluya, aleluya, aleluya.', evangelio:'Lc 1, 46-56',
    verso: 'Rey de las naciones y Piedra angular de la Iglesia,\nven y salva al hombre que formaste del barro de la tierra.',
    url: madrid + '2026/11/Diciembre_2026.pdf#page=43'
  },
  '2026-12-20': {
    ref: 'Lc 1, 38', respuesta: 'Aleluya, aleluya, aleluya.', evangelio:'Lc 1, 26-38',
    verso: 'He aquí la esclava del Señor;\nhágase en mí según tu palabra.',
    url: 'https://www.conferenciaepiscopal.es/liturgia/ba4.pdf'
  },
};
function normal(s: string) {
  const match=s.replace(/\u00ad/g,'').match(/\b(Mateo|Mt|Marcos|Mc|Lucas|Lc|Juan|Jn)\s*\(?\s*(\d+\s*,\s*\d[\d\s,.;a-d–—-]*)\)?\.?\s*$/i);
  if (!match) return '';
  const autor = match[1].toLowerCase().replace(/^mateo$/,'mt').replace(/^marcos$/,'mc').replace(/^lucas$/,'lc').replace(/^juan$/,'jn');
  return autor+':'+match[2].replace(/\s+/g,'').replace(/[–—]/g,'-').replace(/\.$/,'');
}
export function corresponde(a: string, b: string) {
  const ref = normal(a);
  return !!ref && ref === normal(b);
}
function esExtra(val: Extra) {
  return val && typeof val.url === 'string' &&
    /^(?:https:\/\/oracionyliturgia\.archimadrid\.org\/wp-content\/uploads\/\d{4}\/\d\d\/[A-Za-z0-9_-]+|https:\/\/www\.conferenciaepiscopal\.es\/liturgia\/[a-z0-9]+)\.pdf(?:#page=\d+)?$/.test(val.url) &&
    [val.verso,val.respuesta,val.ref,val.evangelio,val.secuencia ?? ''].every(x=>typeof x==='string' && !/[<>]/.test(x) && x.length<4800) &&
    val.verso.trim().length >= 5 && val.verso.length <= 900 &&
    val.respuesta.length < 210 && val.ref.length<75;
}
export async function adicionales(signal: AbortSignal): Promise<Extras> {
  const c = new AbortController();
  const fin = () => c.abort();
  const timeout = setTimeout(fin,3500);
  signal.addEventListener('abort',fin,{once:true});
  try {
    const r=await fetch('./aclamaciones.json',{cache:'no-store',credentials:'omit',signal:c.signal});
    if (!r.ok) return {};
    const data = await r.json();
    if (data.version!==1 || !data.dias || typeof data.dias!=='object') return {};
    return data.dias;
  } catch { return {}; }
  finally {clearTimeout(timeout);signal.removeEventListener('abort',fin);}
}
export function integrar(fecha: string, original: Day, extras: Extras, anterior?: Day): Day | null {
  if (!validDay(original) || !completa(original)) return null;
  const dia = diaLiturgico(fecha);
  const citas = dia.citas || [];
  const ultima = original.lecturas.at(-1)!;
  // No mezclar la misa crismal y la Cena. Los ritos especiales se siguen en el volumen de la CEE.
  if (dia.sinMisa || dia.titulo.includes('Vigilia pascual')) return null;
  if (dia.titulo.includes('Jueves Santo') && !corresponde(ultima.cita || '', 'Jn 13, 1-15')) return null;
  if (citas.length === 4 && !original.lecturas.some(l => /^segunda lectura$/i.test(l.tipo))) return null;
  const nuevo: Reading[] = original.lecturas.filter(l=>!/^Evangelio$/i.test(l.tipo)).map(l=>{
    if (/^1S\s*2,1\.45\.6-7\.8abcd$/.test(l.cita || '') && fecha.endsWith('-12-22'))
      return {...l,cita:'1 Sam 2, 1. 4-5. 6-7. 8abcd'};
    return l;
  });
  const entrada = [extras[fecha],fijo[fecha]].find(val => esExtra(val) &&
    corresponde(ultima.cita || '',val.evangelio) &&
    (sinAleluya(fecha) ? !/aleluya/i.test(val.respuesta+val.verso) : /aleluya/i.test(val.respuesta)));
  const anteriores = anterior && corresponde(ultima.cita||'',anterior.lecturas.at(-1)?.cita||'') ? anterior.lecturas : [];
  const secuencia = secuenciaObligatoria(fecha);
  const ya = nuevo.some(l=>/^(aleluya|aclamación|versículo antes del evangelio)$/i.test(l.tipo));
  const injerto: Reading[] = [];
  if (secuencia && !nuevo.some(l=>l.tipo==='Secuencia')) {
    const guardada = anteriores.find(l=>l.tipo==='Secuencia');
    if (entrada?.secuencia && entrada.secuencia.length>100)
      injerto.push({ tipo:'Secuencia',texto:[entrada.secuencia],fuente:entrada.url });
    else if (guardada) injerto.push(guardada);
    else return null; // El Leccionario completo tiene prioridad si falta la secuencia.
  }
  if (!ya) {
    if (entrada) {
      const respuesta = {r:entrada.respuesta};
      injerto.push({ tipo:sinAleluya(fecha)?'Aclamación':'Aleluya', cita:entrada.ref, fuente:entrada.url,
        texto:entrada.respuesta ? [respuesta,entrada.verso,respuesta] : [entrada.verso] });
    } else {
      const guardada = anteriores.find(l=>l.fuente && /^(aleluya|aclamación)$/i.test(l.tipo));
      if (guardada) injerto.push(guardada);
      else if (secuencia) return null;
    }
  }
  const pos = nuevo.findIndex(l=>/^(aleluya|aclamación|versículo antes del evangelio)$/i.test(l.tipo));
  nuevo.splice(pos < 0 ? nuevo.length : pos,0,...injerto);
  nuevo.push(ultima);
  return {...original,lecturas:nuevo};
}
export function enriquecer(datos: Days, cache: Days, extras: Extras): Days {
  const resultado: Days = {};
  for (const [k,d] of Object.entries(datos||{})) {
    if (!fullDate(k) || !d) continue;
    const base=integrar(k,d,extras,cache[k]);
    const mcd=d.mcd && integrar(k,d.mcd,extras,cache[k]?.mcd);
    if (!base && !mcd) continue;
    const item = { ...(base || {lecturas:[]}) } as Days[string];
    delete item.mcd;
    if (mcd) item.mcd=mcd;
    resultado[k]=item;
  }
  return resultado;
}
