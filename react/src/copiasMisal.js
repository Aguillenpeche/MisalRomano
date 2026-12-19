import { routeInfo } from './lectura/rutas.js';
import { fullDate } from './lectura/utilidades.js';
import { copiasPersonales, escribirConjunto } from './personales.js';

export function validarMisal(datos) {
  function comprobar(ok) {
    if (!ok) throw Error('Copia de Misal no válida');
  }
  const texto = (v) => typeof v === 'string' && v.length <= 2048;
  function posicion(p) {
    comprobar(
      texto(p.href) &&
        /^[a-z0-9]+(\/[\w-]+)?$/i.test(p.href) &&
        Object.hasOwn(routeInfo, p.href.split('/')[0]) &&
        texto(p.label) &&
        texto(p.snippet),
    );
    return { href: p.href, label: p.label, snippet: p.snippet };
  }
  const { theme, align, source, scale, line, rate, voice, mostrarPropio = true } = datos.ajustes;
  comprobar(
    ['auto', 'blanco', 'claro', 'noche'].includes(theme) &&
      ['left', 'justify'].includes(align) &&
      ['cr', 'mcd'].includes(source) &&
      typeof mostrarPropio === 'boolean' &&
      Number.isFinite(scale) &&
      scale >= 0.88 &&
      scale <= 1.56 &&
      [1.45, 1.62, 1.85].includes(line) &&
      [0.8, 1, 1.2].includes(rate) &&
      texto(voice),
  );
  const { day, pf, pe } = datos.preparacion;
  comprobar(
    typeof day === 'string' &&
      fullDate(day) &&
      texto(pf) &&
      (!pf || /^pf\d\d\/[\w-]+$/.test(pf)) &&
      texto(pe) &&
      (!pe || /^pe\d\d$/.test(pe)),
  );
  comprobar(Array.isArray(datos.marcas));
  return {
    ajustes: { theme, align, source, scale, line, rate, voice, mostrarPropio },
    marcas: datos.marcas.map(posicion),
    preparacion: { day, pf, pe },
    ultima: datos.ultima === null ? null : posicion(datos.ultima),
  };
}
export function copiasMisal(prefijo, defecto, hoy, actualizar) {
  function valor(k, inicial) {
    return JSON.parse(localStorage.getItem(prefijo + k) ?? 'null') ?? inicial;
  }
  return copiasPersonales({
    clave: prefijo,
    nombre: 'misal-romano',
    validar: validarMisal,
    leer: () => ({
      ajustes: { ...defecto, ...valor('ajustes', {}) },
      marcas: valor('marcas', []),
      ultima: valor('ultima', null),
      preparacion: valor('preparacion', { day: hoy(), pf: '', pe: '' }),
    }),
    describir: (d) => (d.marcas.length === 1 ? '1 marcador' : d.marcas.length + ' marcadores'),
    aplicar: (d) => {
      escribirConjunto(
        localStorage,
        Object.fromEntries(Object.entries(d).map(([k, v]) => [prefijo + k, v])),
      );
      actualizar(d);
    },
    exportar: (datos, fecha) => ({ app: 'misal-romano', version: 1, fecha, datos }),
    importar: (copia) => {
      if (copia.app !== 'misal-romano' || copia.version !== 1) throw Error();
      return copia;
    },
  });
}
