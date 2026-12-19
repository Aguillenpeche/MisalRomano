import { useEffect, useState } from 'react';
import { validarBytes, type Edicion } from './ciclos';

export type Linea = {
  texto: string;
  tipo: 'titulo' | 'parte' | 'respuesta' | 'rubrica' | 'texto' | 'versiculo';
};
const especiales: Record<number, string> = {
  101: 'É',
  105: 'á',
  112: 'é',
  116: 'í',
  120: 'ñ',
  121: 'ó',
  126: 'ú',
  162: '¿',
  163: '¡',
  169: '«',
  170: '»',
  171: '…',
  177: '–',
  178: '—',
  179: '“',
  180: '”',
  181: '‘',
  182: '’',
  237: '−',
};
const win = new TextDecoder('windows-1252');
function descifrarGlifo(glifo: string) {
  const num = parseInt(glifo, 16);
  if (num >= 3 && num <= 97) return String.fromCharCode(num + 29);
  if (!especiales[num]) throw Error('Glifo desconocido');
  return especiales[num];
}

// Solo para estas ediciones verificadas. No se admiten PDF arbitrarios.
// Cada página tiene un bloque de texto comprimido. Se recupera en el dispositivo,
// sin ejecutar acciones del PDF ni almacenar el contenido del libro en el repositorio.
export async function leerPDF(archivo: Uint8Array<ArrayBuffer>, ed: Edicion) {
  await validarBytes(archivo, ed.sha);
  const salida: Linea[] = [];
  for (let i = 0; i < ed.pag.length; i += 2) {
    const desde = ed.pag[i],
      hasta = desde + ed.pag[i + 1];
    const bloque = new Blob([archivo.subarray(desde, hasta)])
      .stream()
      .pipeThrough(new DecompressionStream('deflate'));
    const str = win.decode(await new Response(bloque).arrayBuffer());
    const grupos: { y: number; x: number; f: number; t: string }[] = [];
    for (const obj of str.matchAll(/\bBT\s*([\s\S]*?)\s*ET\b/g)) {
      const m = obj[1].match(/([.\d]+) Tf\s+1 0 0 1 ([.\d]+) ([.\d]+) Tm[\s\S]*?\[([\s\S]*)\]\s*TJ/);
      if (!m) throw Error('Bloque irreconocible');
      const f = Number(m[1]),
        x = Number(m[2]),
        y = Number(m[3]);
      if (y > 782 || y < 60) continue;
      let t = '';
      for (const token of m[4].matchAll(/\(((?:\\.|[^\\)])*)\)|<([0-9A-Fa-f]+)>/g)) {
        t +=
          token[1] !== undefined
            ? token[1].replace(/\\([()])/g, '$1')
            : token[2].replace(/[a-fA-F0-9]{4}/g, descifrarGlifo);
      }
      const previo = grupos.at(-1);
      if (previo && Math.abs(previo.y - y) < 2.1) {
        if (
          t.trim() &&
          x > previo.x + 110 &&
          /^(?:[A-ZÉÍ]+ LECTURA|[Ss]almo responsorial|EVANGELIO|EPÍSTOLA|Aleluya|Versículo)/.test(
            previo.t,
          ) &&
          !/\s$/.test(previo.t) &&
          !/^\s/.test(t) &&
          /^[123]?\s*(?:[A-ZÁÉÍÓÚ][a-záéíóú]+|Cf\.)/.test(t)
        )
          previo.t += ' ';
        previo.t += t;
      } else grupos.push({ x, y, f, t });
    }
    let unir = false;
    for (const g of grupos) {
      const t = g.t.replace(/\s+/g, ' ').trim();
      if (!t) {
        unir = false;
        continue;
      }
      const tipo: Linea['tipo'] =
        /^(?:[A-ZÉÍ]+ LECTURA|EVANGELIO|EPÍSTOLA|Salmo responsorial|SECUENCIA|Aleluya|Versículo antes del Evangelio)/.test(
          t,
        )
          ? 'parte'
          : /^(R[.\/]|℟)/.test(t)
            ? 'respuesta'
            : /^(V[.\/]|℣)/.test(t)
              ? 'versiculo'
              : g.f < 11 ||
                  /^(?:Palabra de|Palabra del|Lectura de|\+ |[Oo] bien|Se puede|Cuando )/.test(t)
                ? 'rubrica'
                : t.length > 4 && t === t.toLocaleUpperCase('es')
                  ? 'titulo'
                  : 'texto';
      const anterior = salida.at(-1);
      if (
        unir &&
        anterior &&
        tipo === 'texto' &&
        ['texto', 'respuesta', 'versiculo'].includes(anterior.tipo) &&
        !/([.!?…»”:]|[.!?]»)$/.test(anterior.texto) &&
        !/^[«“—–]/.test(t)
      ) {
        anterior.texto += ' ' + t;
      } else salida.push({ texto: t, tipo });
      unir = true;
    }
  }
  if (!salida.some((l) => l.texto.startsWith('EVANGELIO'))) throw Error('Documento incompleto');
  return salida;
}
const memoria = new Map<string, Linea[]>();
const pendientes = new Map<string, Promise<Linea[]>>();
export const enlacePdf = (ed: Edicion) => 'https://www.conferenciaepiscopal.es/liturgia/' + ed.pdf;
function consultarPDF(ed: Edicion) {
  const previo = pendientes.get(ed.pdf);
  if (previo) return previo;
  const controller = new AbortController();
  const reloj = setTimeout(() => controller.abort(), 19000);
  const peticion = fetch(enlacePdf(ed), {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: controller.signal,
  })
    .then(async (r) => {
      if (!r.ok) throw Error('No se pudo consultar la CEE');
      const lineas = await leerPDF(new Uint8Array(await r.arrayBuffer()), ed);
      if (memoria.size >= 12) memoria.delete(memoria.keys().next().value!);
      memoria.set(ed.pdf, lineas);
      return lineas;
    })
    .finally(() => {
      clearTimeout(reloj);
      pendientes.delete(ed.pdf);
    });
  pendientes.set(ed.pdf, peticion);
  return peticion;
}
export function useLecturaCee(ed: Edicion) {
  const [, refrescar] = useState(0);
  const [fallo, fallar] = useState('');
  const [intento, repetir] = useState(0);
  const lineas = memoria.get(ed.pdf);
  useEffect(() => {
    if (lineas) return;
    let visible = true;
    consultarPDF(ed)
      .then(() => {
        if (visible) refrescar((x) => x + 1);
      })
      .catch(() => {
        if (visible) fallar(ed.pdf);
      });
    return () => {
      visible = false;
    };
  }, [ed, lineas, intento]);
  return {
    lineas,
    error: fallo === ed.pdf && !lineas,
    reintentar: () => {
      fallar('');
      repetir((i) => i + 1);
    },
  };
}
