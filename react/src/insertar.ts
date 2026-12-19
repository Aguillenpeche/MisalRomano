import { partes, type Formulario } from './propio';
import type { Bloque } from './guia';

function texto(id: string, clase: string, cuerpo: string): Bloque {
  return ['p', { id, className: clase }, [cuerpo]];
}

// Al ocultar el propio desde la guía, conservar el lugar del rito que se está leyendo.
const ordinario: Record<string, string> = {
  'antifona-entrada': 't-c02-0',
  'c02-h5': 'c02-h5',
  'sobre-ofrendas': 't-c04-18',
  'antifona-comunion': 't-c05-38',
  'c05-h5': 'c05-h5',
};
export function lugarEnOrdinario(id: string) {
  return ordinario[id.replace(/^(texto|ref)-/, '')] ?? id;
}

// Los ID del libro se mantienen para los marcadores, la voz y las respuestas.
export function insertar(lineas: Bloque[], formulario?: Formulario): Bloque[] {
  if (!formulario || formulario.length !== 5 || formulario.some((v) => !v.texto)) return lineas;
  function pieza(i: number) {
    const [id, nombre] = partes[i];
    const { texto: cuerpo, cita } = formulario![i];
    const salida: Bloque[] = [];
    if (i !== 1 && i !== 4) salida.push(['h2', { id, className: 'propio-tit' }, [nombre]]);
    if (cita) salida.push(texto('ref-' + id, 'cita propio-ref', cita));
    salida.push(texto('texto-' + id, 'tx propio-texto' + (cita ? ' antifona' : ''), cuerpo));
    return salida;
  }
  return lineas.flatMap<Bloque>((n) => {
    switch (n[1].id) {
      case 't-c02-0':
        return [...pieza(0), texto('t-c02-0', 'rub', 'El sacerdote besa el altar.')];
      case 'c02-h5':
      case 'c05-h5':
        return [[n[0], { ...n[1], className: 'propio-tit' }, n[2]]];
      case 't-c02-44':
        return [[n[0], n[1], [n[2][0], 'Oremos.']], ...pieza(1)];
      case 't-c04-18':
        return pieza(2).map((b) =>
          b[1].id === 'texto-sobre-ofrendas'
            ? ([b[0], { ...b[1], id: 't-c04-18' }, b[2]] as Bloque)
            : b,
        );
      case 't-c05-38':
        return [...pieza(3), n];
      case 't-c05-47':
        return [n, ...pieza(4)];
      default:
        return [n];
    }
  });
}
