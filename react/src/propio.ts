import { useMemo, useState, useEffect } from 'react';
import {
  cicloDe,
  formularios,
  propioDe,
  validarBytes,
  varianteDe,
  type Ciclo,
  type Fuente,
  type Origen,
} from './ciclos';
import { diaLiturgico } from './calendario';
import { consultarApendice } from './apendice';

const blog = 'https://textosparalaliturgia.blogspot.com/';
export const enlacePropio = (fuente: Origen) =>
  fuente.id === 'julio' ? fuente.url : blog + fuente.url;
export const partes = [
  ['antifona-entrada', 'Antífona de entrada'],
  ['c02-h5', 'Oración colecta'],
  ['sobre-ofrendas', 'Oración sobre las ofrendas'],
  ['antifona-comunion', 'Antífona de comunión'],
  ['c05-h5', 'Oración después de la comunión'],
] as const;
export type Pieza = { texto: string; cita?: string; alternativas?: { texto: string; cita: string }[] };
export type Formulario = Pieza[];
export function separar(
  texto: string,
  dia: string | number,
  ciclo: Ciclo = 'A',
  evangelio = '',
): Formulario {
  const n = typeof dia === 'number' ? dia : propioDe(dia);
  if (n === undefined || !formularios[n]) throw Error('Fecha sin formulario');
  const pascual = typeof dia === 'string' ? diaLiturgico(dia).tiempo === 'pascua' : undefined;
  const filas = texto
    .replace(/<br\b[^>]*>|<\/(?:div|p)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .split(/\n/)
    .map((x) => x.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return formularios[n].p.map((rangos, i) => {
    if (!rangos.length) return { texto: '' };
    const piezas = rangos.map(([a, b]) => {
      if (!filas[a] || b > filas.length) throw Error('Falta parte del texto');
      const cab = filas[a].replace(/^\d+\.\s*/, '');
      const cita =
        i === 0 || i === 3
          ? cab
              .replace(
                /^(?:Antífona de (?:entrada|(?:la )?comunión)|O bien\s*:|Año [ABC]\s*:|Cuando se lee [^:]*:)/i,
                '',
              )
              .trim()
          : '';
      const original = filas.slice(a + 1, b).join(' ');
      if (original.length < 22) throw Error('Texto incompleto');
      const cuerpo = original
        .replace(/^([A-ZÑÁÉÍÓÚ])([A-ZÑÁÉÍÓÚ]+)/, (_, a, b) => a + b.toLocaleLowerCase('es'))
        .replace(/\.?\s*\[T\. P\. Aleluya\.?\]\.?/g, (t) =>
          pascual === undefined ? t : pascual ? '. Aleluya.' : '.',
        )
        .replace(/\s+,/g, ',')
        .replace(/,\s*,/g, ',')
        .replace('hemos de gloriamos en la cruz', 'hemos de gloriarnos en la cruz')
        .replace('por el anuncia del ángel', 'por el anuncio del ángel')
        .replace('El, que vive y reina', 'Él, que vive y reina')
        .replace(/Por nuestro señor Jesucristo\.$/, 'Por nuestro Señor Jesucristo.')
        .replace(
          /(Por nuestro Señor Jesucristo)\.$/,
          '$1, tu Hijo, que vive y reina contigo en la unidad del Espíritu Santo y es Dios por los siglos de los siglos.',
        );
      return { cita, texto: cuerpo };
    });
    if (i === 3 && [66, 73, 80, 81, 110].includes(n)) return piezas[varianteDe(n, ciclo, evangelio)];
    return { ...piezas[0], alternativas: piezas.slice(1) };
  });
}

// El marco aislado solo puede pedir la ficha seleccionada. No acepta una URL externa.
async function consultar(f: Origen): Promise<string> {
  const html = await new Promise<string>((resolve, reject) => {
    const marco = document.createElement('iframe');
    marco.hidden = true;
    marco.title = 'Consulta de la fuente litúrgica';
    marco.setAttribute('sandbox', 'allow-scripts');
    marco.setAttribute('referrerpolicy', 'no-referrer');
    const url = blog + 'feeds/posts/default/' + f.id + '?alt=json-in-script&amp;callback=recibir';
    const limpiar = () => {
      clearTimeout(reloj);
      window.removeEventListener('message', recibir);
      marco.remove();
    };
    const fallo = () => {
      limpiar();
      reject(Error('Fuente no disponible'));
    };
    const reloj = window.setTimeout(fallo, 18000);
    function recibir(ev: MessageEvent) {
      if (ev.source !== marco.contentWindow || ev.origin !== 'null') return;
      const t = ev.data?.contenido;
      if (ev.data?.id !== f.id || typeof t !== 'string' || t.length > 140000) return fallo();
      limpiar();
      resolve(t);
    }
    window.addEventListener('message', recibir);
    marco.srcdoc =
      '<meta name="referrer" content="no-referrer">' +
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline' " +
      blog +
      'feeds/posts/default/' +
      f.id +
      "; base-uri 'none'; form-action 'none'\">" +
      '<script>function recibir(x){parent.postMessage({id:x.entry.id.$t.split("post-").pop(),contenido:x.entry.content.$t},"*")}<\/script>' +
      '<script referrerpolicy="no-referrer" src="' +
      url +
      '" onerror="parent.postMessage({},\'*\')"><\/script>';
    document.body.appendChild(marco);
  });
  await validarBytes(new TextEncoder().encode(html), f.revision);
  return html;
}

const guardados = new Map<number, string>();
const peticiones = new Map<number, Promise<string>>();
async function fuentes(f: Fuente) {
  if (f.id === 'julio') return consultarApendice(f);
  if (!f.comun) return consultar(f);
  // Cada documento se verifica por separado antes de usar sus apartados.
  const entradas = [consultar(f), consultar(f.comun)];
  if (f.feria) entradas.push(cargar(f.feria));
  return (await Promise.all(entradas)).join('<br>');
}
export function cargar(n: number): Promise<string> {
  const anterior = guardados.get(n);
  if (anterior) return Promise.resolve(anterior);
  const pendiente = peticiones.get(n);
  if (pendiente) return pendiente;
  const nueva = fuentes(formularios[n])
    .then((texto) => {
      separar(texto, n);
      if (guardados.size >= 20) guardados.delete(guardados.keys().next().value!);
      guardados.set(n, texto);
      return texto;
    })
    .finally(() => peticiones.delete(n));
  peticiones.set(n, nueva);
  return nueva;
}
export function usePropio(
  dia: string | number,
  activo: boolean,
  ciclo: Ciclo = typeof dia === 'string' ? cicloDe(dia) : 'A',
  evangelio = '',
) {
  const [, refrescar] = useState(0);
  const [fallo, fallar] = useState(-1);
  const [intento, repetir] = useState(0);
  const n = activo ? (typeof dia === 'number' ? dia : propioDe(dia)) : undefined;
  const fuente = n !== undefined ? formularios[n] : undefined;
  const t = n !== undefined ? guardados.get(n) : undefined;
  useEffect(() => {
    if (n === undefined || !fuente || t) return;
    let visible = true;
    cargar(n)
      .then(() => {
        if (visible) refrescar((i) => i + 1);
      })
      .catch(() => {
        if (visible) fallar(n);
      });
    return () => {
      visible = false;
    };
  }, [n, fuente, t, intento]);
  const datos = useMemo(
    () => (t && n !== undefined ? separar(t, dia, ciclo, evangelio) : undefined),
    [t, dia, n, ciclo, evangelio],
  );
  return {
    datos,
    fuente,
    error: !!fuente && fallo === n && !t,
    reintentar: () => {
      fallar(-1);
      repetir((i) => i + 1);
    },
  };
}
