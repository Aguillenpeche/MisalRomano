import { validarBytes, type Fuente } from './ciclos';

// El formulario de los tres hermanos sustituye al antiguo de santa Marta.
// Solo se lee el flujo de la pág. 386 del calendario 2023-2024 de la CEE.
const inicio = 1981713,
  fin = 1983647;
const especiales: Record<number, string> = {
  3: ' ',
  19: ',',
  21: '.',
  33: ':',
  105: 'É',
  109: 'á',
  116: 'é',
  120: 'í',
  124: 'ñ',
  125: 'ó',
  130: 'ú',
  173: '«',
  174: '»',
  196: 'fi',
};
export async function leerApendice(bytes: Uint8Array<ArrayBuffer>, fuente: Fuente) {
  const bloque = bytes.length === fin - inicio ? bytes : bytes.slice(inicio, fin);
  await validarBytes(bloque, fuente.revision);
  const contenido = new Blob([bloque]).stream().pipeThrough(new DecompressionStream('deflate'));
  const instrucciones = (await new Response(contenido).text())
    .split(/\r?\n/)
    .filter((s) => /T[jJ]$/.test(s));
  const linea = instrucciones.map((s) =>
    Array.from(s.matchAll(/<([0-9A-F]+)>/g), (m) =>
      m[1].replace(/.{4}/g, (h) => {
        const g = parseInt(h, 16);
        return especiales[g] ?? String.fromCharCode(g + 25);
      }),
    ).join(''),
  );
  const unir = (i: number, j: number) =>
    linea
      .slice(i, j)
      .map((s) => s.trim())
      .join(' ');
  return [
    linea[6],
    unir(7, 9),
    'Colecta',
    instrucciones[10][1] + instrucciones[11][1] + unir(12, 19),
    'Ofrendas',
    unir(20, 25),
    linea[27],
    unir(28, 30),
    linea[30],
    unir(31, 38),
  ].join('\n');
}
export async function consultarApendice(f: Fuente) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), 19000);
  try {
    const r = await fetch(f.url.split('#')[0], {
      headers: { Range: 'bytes=' + inicio + '-' + (fin - 1) },
      signal: control.signal,
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
    });
    if (!r.ok) throw Error('Apéndice no disponible');
    return await leerApendice(new Uint8Array(await r.arrayBuffer()), f);
  } finally {
    clearTimeout(reloj);
  }
}
