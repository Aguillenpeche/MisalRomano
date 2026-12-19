import { adviento, usarOficial, versionCalendario, type Oficial } from './calendario';
import { validarBytes } from './ciclos';

const raiz = 'https://raw.githubusercontent.com/Aguillenpeche/MisalRomanoMovil/main/prueba-propio/cee/';
const base = 2026;
const dia = 86400000;
type Ficha = { inicio: number; hasta: string; sha256: string };
type Edicion = Ficha & { dias: Record<string, Oficial> };
type Guardado = { comprobado: string; hora?: string; nuevas: Edicion[] };
export type EstadoCalendario = {
  hasta: string;
  comprobado: string;
  hora: string;
  fallo: boolean;
  temporal: boolean;
};
const hastaInicial = Object.keys(versionCalendario()).sort().at(-1)!;
type Guardar = (datos: Guardado) => boolean;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const texto = (s: unknown) => typeof s === 'string' && s.length <= 220 && !s.includes('<');

function ficha(f: Ficha, y: number) {
  return (
    f.inicio === y &&
    /^[a-f0-9]{64}$/.test(f.sha256) &&
    /^\d{4}-\d\d-\d\d$/.test(f.hasta) &&
    iso(Date.parse(f.hasta)) === f.hasta &&
    f.hasta >= iso(adviento(y + 1) - dia) &&
    f.hasta <= y + 1 + '-12-31'
  );
}

function completa(ed: Edicion, y: number) {
  if (!ficha(ed, y)) return false;
  const inicio = adviento(y);
  const n = (Date.parse(ed.hasta) - inicio) / dia + 1;
  if (Object.keys(ed.dias).length !== n) return false;
  for (let i = 0; i < n; ++i) {
    const d = ed.dias[iso(inicio + i * dia)];
    if (
      !d ||
      !texto(d.c) ||
      (d.t !== undefined && !texto(d.t)) ||
      (d.r !== undefined && !texto(d.r)) ||
      (d.l !== undefined && !(Array.isArray(d.l) && d.l.every(texto))) ||
      (d.p !== undefined &&
        !(Array.isArray(d.p) && d.p.every((p) => /^pf\d\d\/pf-[a-z0-9-]+$/.test(p)))) ||
      (d.o !== undefined && !(Array.isArray(d.o) && d.o.every((o) => texto(o.t) && texto(o.r))))
    )
      return false;
  }
  return true;
}

// Solo se añaden calendarios posteriores al incluido en la aplicación. Nunca se modifican las lecturas.
export function calendarioRemoto(guardado: Guardado | null, guardar: Guardar) {
  let actuales: Edicion[] = [];
  let ultima = '';
  let hora = '';
  let fallo = false;
  let temporal = false;
  try {
    if (
      guardado &&
      Array.isArray(guardado.nuevas) &&
      guardado.nuevas.every((ed, i) => completa(ed, base + i + 1))
    ) {
      actuales = guardado.nuevas;
      if (
        typeof guardado.comprobado === 'string' &&
        /^\d{4}-\d\d-\d\d$/.test(guardado.comprobado) &&
        Number.isFinite(Date.parse(guardado.comprobado)) &&
        iso(Date.parse(guardado.comprobado)) === guardado.comprobado
      ) {
        ultima = guardado.comprobado;
        if (typeof guardado.hora === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(guardado.hora))
          hora = guardado.hora;
      }
      actuales.forEach((ed) => usarOficial(ed.dias));
    }
  } catch {
    /* La aplicación siempre incluye el calendario de partida. */
  }

  function estado(): EstadoCalendario {
    return { hasta: actuales.at(-1)?.hasta ?? hastaInicial, comprobado: ultima, hora, fallo, temporal };
  }

  const comprobar = async (hoy: string, manual: boolean, signal: AbortSignal) => {
    if (!manual && !fallo && ultima === hoy) return '';
    async function consultar(ruta: string) {
      const r = await fetch(raiz + ruta, { signal, credentials: 'omit', cache: 'no-store' });
      if (!r.ok) throw Error('Descarga del calendario');
      return r;
    }
    try {
      const indice = await (await consultar('indice.json')).json();
      const lista: Ficha[] = indice.ediciones;
      if (
        indice.version !== 1 ||
        !Array.isArray(lista) ||
        lista.length <= actuales.length ||
        lista.length > 75 ||
        !lista.every((f, i) => ficha(f, base + i)) ||
        lista[0].hasta !== '2027-12-31'
      )
        throw Error('Índice no válido');
      const nuevas: Edicion[] = [];
      for (const f of lista.slice(1)) {
        const previa = actuales[nuevas.length];
        if (previa && previa.hasta > f.hasta) throw Error('Edición recortada');
        if (previa && previa.sha256 === f.sha256 && previa.hasta === f.hasta) {
          nuevas.push(previa);
          continue;
        }
        const raw = await (await consultar(f.inicio + '.json')).arrayBuffer();
        if (raw.byteLength > 600000) throw Error('Tamaño de calendario');
        await validarBytes(new Uint8Array(raw), f.sha256);
        const ed = { ...f, dias: JSON.parse(new TextDecoder().decode(raw)) };
        if (!completa(ed, f.inicio)) throw Error('Edición incompleta');
        nuevas.push(ed);
      }
      if (signal.aborted) throw Error('Consulta cancelada');
      const cambio = nuevas.some((ed, i) => ed !== actuales[i]);
      const momento = new Date().toTimeString().slice(0, 5);
      const persistido = guardar({ comprobado: hoy, hora: momento, nuevas });
      if (cambio) nuevas.forEach((ed) => usarOficial(ed.dias));
      actuales = nuevas;
      ultima = hoy;
      hora = momento;
      fallo = false;
      temporal = !persistido && nuevas.length > 0;
      if (temporal) return 'Calendario actualizado solo para esta sesión.';
      if (estado().hasta < hoy) return 'El calendario de la CEE no cubre la fecha de hoy.';
      return cambio ? 'Calendario actualizado.' : 'Calendario al día.';
    } catch {
      fallo = true;
      return 'Se conserva el calendario guardado.';
    }
  };
  return Object.assign(comprobar, { estado });
}
