// Calendario litúrgico calculado en el móvil, para cualquier fecha y sin conexión.
//
// Fuentes:
// - Normas universales sobre el año litúrgico y el calendario (NUALC, 1969):
//   tiempos del año (nn. 18-44) y tabla de precedencia de los días litúrgicos (n. 59).
// - Ordenación General del Misal Romano (OGMR), n. 346: colores litúrgicos.
// - Calendario Romano General y calendario propio de España (Conferencia Episcopal
//   Española): en España la Ascensión y el Corpus Christi se celebran en domingo,
//   la Epifanía el 6 de enero, Santiago es solemnidad y la Virgen del Pilar, fiesta.
// - Fecha de Pascua: algoritmo de Meeus/Jones/Butcher para el calendario gregoriano.
//
// Para los años que tenemos, manda el Calendario Litúrgico-Pastoral de la Conferencia
// Episcopal Española (memorias, fiestas de España, color, prefacio y citas de las
// lecturas), extraído con scripts/calendario-cee.py. El cálculo cubre los demás años.
// No incluye las fiestas propias de cada diócesis o parroquia.
import oficial from './datos/calendario-cee.json';

export type Color = 'morado' | 'blanco' | 'rojo' | 'verde' | 'rosa';
export type Tiempo = 'adviento' | 'navidad' | 'cuaresma' | 'triduo' | 'pascua' | 'ordinario';
export type Oficial = { c: string; t?: string; r?: string; o?: { t: string; r: string }[]; p?: string[]; l?: string[] };
let cee: Record<string, Oficial> = oficial;
export const versionCalendario = () => cee;
export function usarOficial(dias: Record<string, Oficial>) {
  cee = { ...cee, ...dias };
}
export type DiaLiturgico = {
  titulo: string;
  rango?: string;
  tiempo: Tiempo;
  // Puede traer dos colores, como «morado o rosa» o «blanco o azul».
  color: Color | string;
  // Memorias libres y conmemoraciones que se pueden celebrar ese día.
  opciones?: { t: string; r: string }[];
  // Citas de las lecturas según el calendario de la CEE.
  citas?: string[];
  fuente?: 'cee' | 'calculo';
  // Prefacios del libro propuestos para el día, del más habitual al alternativo.
  prefacios: string[];
  // El Viernes Santo no se celebra la Misa.
  sinMisa?: boolean;
};

const DIA = 86400000;
const utc = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const semana = (t: number) => new Date(t).getUTCDay();
const nombresDia = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const romano = (n: number) =>
  ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII',
    'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX', 'XXXI',
    'XXXII', 'XXXIII', 'XXXIV'][n] || String(n);
const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
  'noviembre', 'diciembre'];

export function pascua(y: number) {
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    mes = Math.floor((h + l - 7 * m + 114) / 31),
    dia = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(y, mes, dia);
}

// Primer domingo de Adviento: el domingo entre el 27 de noviembre y el 3 de diciembre (NUALC 40).
export function adviento(y: number) {
  const navidad = utc(y, 12, 25);
  const anterior = navidad - (semana(navidad) || 7) * DIA;
  return anterior - 21 * DIA;
}

// Bautismo del Señor: domingo después del 6 de enero (en España la Epifanía es el 6).
function bautismo(y: number) {
  const epifania = utc(y, 1, 6);
  return epifania + (7 - semana(epifania)) * DIA;
}

// Sagrada Familia: domingo dentro de la octava de Navidad o, si no lo hay, el 30 de diciembre.
function sagradaFamilia(y: number) {
  for (let d = 26; d <= 31; d++) if (semana(utc(y, 12, d)) === 0) return utc(y, 12, d);
  return utc(y, 12, 30);
}

type Fija = { titulo: string; rango: 'solemnidad' | 'fiesta-senor' | 'fiesta'; color: Color; prefacios: string[] };
const AP = ['pf15/pf-apo1', 'pf15/pf-apo2'];
// Solemnidades y fiestas de fecha fija (Calendario Romano General y propio de España).
const FIJAS: Record<string, Fija> = {
  '01-01': { titulo: 'Santa María, Madre de Dios', rango: 'solemnidad', color: 'blanco', prefacios: ['pf13/pf-bvm1'] },
  '01-06': { titulo: 'Epifanía del Señor', rango: 'solemnidad', color: 'blanco', prefacios: ['pf02/pf-epi'] },
  '01-25': { titulo: 'Conversión de san Pablo, apóstol', rango: 'fiesta', color: 'blanco', prefacios: AP },
  '02-02': { titulo: 'Presentación del Señor', rango: 'fiesta-senor', color: 'blanco', prefacios: ['pf08/pf-pres'] },
  '02-22': { titulo: 'Cátedra de san Pedro, apóstol', rango: 'fiesta', color: 'blanco', prefacios: AP },
  '03-19': { titulo: 'San José, esposo de la bienaventurada Virgen María', rango: 'solemnidad', color: 'blanco', prefacios: ['pf14/pf-jose'] },
  '03-25': { titulo: 'Anunciación del Señor', rango: 'solemnidad', color: 'blanco', prefacios: ['pf08/pf-anun'] },
  '05-03': { titulo: 'Santos Felipe y Santiago, apóstoles', rango: 'fiesta', color: 'rojo', prefacios: AP },
  '05-14': { titulo: 'San Matías, apóstol', rango: 'fiesta', color: 'rojo', prefacios: AP },
  '05-31': { titulo: 'Visitación de la bienaventurada Virgen María', rango: 'fiesta', color: 'blanco', prefacios: ['pf13/pf-bvm2'] },
  '06-24': { titulo: 'Natividad de san Juan Bautista', rango: 'solemnidad', color: 'blanco', prefacios: ['pf14/pf-jbau'] },
  '06-29': { titulo: 'Santos Pedro y Pablo, apóstoles', rango: 'solemnidad', color: 'rojo', prefacios: ['pf15/pf-pedpab'] },
  '07-03': { titulo: 'Santo Tomás, apóstol', rango: 'fiesta', color: 'rojo', prefacios: AP },
  '07-25': { titulo: 'Santiago, apóstol, patrono de España', rango: 'solemnidad', color: 'rojo', prefacios: ['pf15/pf-santiago'] },
  '08-06': { titulo: 'Transfiguración del Señor', rango: 'fiesta-senor', color: 'blanco', prefacios: ['pf08/pf-trans'] },
  '08-10': { titulo: 'San Lorenzo, diácono y mártir', rango: 'fiesta', color: 'rojo', prefacios: ['pf15/pf-mar1', 'pf15/pf-mar2'] },
  '08-15': { titulo: 'Asunción de la bienaventurada Virgen María', rango: 'solemnidad', color: 'blanco', prefacios: ['pf13/pf-asun'] },
  '08-24': { titulo: 'San Bartolomé, apóstol', rango: 'fiesta', color: 'rojo', prefacios: AP },
  '09-08': { titulo: 'Natividad de la bienaventurada Virgen María', rango: 'fiesta', color: 'blanco', prefacios: ['pf13/pf-bvm1'] },
  '09-14': { titulo: 'Exaltación de la Santa Cruz', rango: 'fiesta-senor', color: 'rojo', prefacios: ['pf04/pf-cruz'] },
  '09-21': { titulo: 'San Mateo, apóstol y evangelista', rango: 'fiesta', color: 'rojo', prefacios: AP },
  '09-29': { titulo: 'Santos Miguel, Gabriel y Rafael, arcángeles', rango: 'fiesta', color: 'blanco', prefacios: ['pf14/pf-ang'] },
  '10-12': { titulo: 'Bienaventurada Virgen María del Pilar', rango: 'fiesta', color: 'blanco', prefacios: ['pf13/pf-pilar'] },
  '10-28': { titulo: 'Santos Simón y Judas, apóstoles', rango: 'fiesta', color: 'rojo', prefacios: AP },
  '11-01': { titulo: 'Todos los Santos', rango: 'solemnidad', color: 'blanco', prefacios: ['pf14/pf-todos'] },
  '11-02': { titulo: 'Conmemoración de todos los fieles difuntos', rango: 'solemnidad', color: 'morado',
    prefacios: ['pf17/pf-dif1', 'pf17/pf-dif2', 'pf17/pf-dif3', 'pf17/pf-dif4', 'pf17/pf-dif5'] },
  '11-09': { titulo: 'Dedicación de la basílica de Letrán', rango: 'fiesta-senor', color: 'blanco', prefacios: ['pf12/pf-dedic'] },
  '11-30': { titulo: 'San Andrés, apóstol', rango: 'fiesta', color: 'rojo', prefacios: AP },
  '12-08': { titulo: 'Inmaculada Concepción de la bienaventurada Virgen María', rango: 'solemnidad', color: 'blanco', prefacios: ['pf13/pf-inma'] },
  '12-26': { titulo: 'San Esteban, protomártir', rango: 'fiesta', color: 'rojo', prefacios: ['pf02/pf-nav1', 'pf02/pf-nav2', 'pf02/pf-nav3'] },
  '12-27': { titulo: 'San Juan, apóstol y evangelista', rango: 'fiesta', color: 'blanco', prefacios: ['pf02/pf-nav1', 'pf02/pf-nav2', 'pf02/pf-nav3'] },
  '12-28': { titulo: 'Santos Inocentes, mártires', rango: 'fiesta', color: 'rojo', prefacios: ['pf02/pf-nav1', 'pf02/pf-nav2', 'pf02/pf-nav3'] },
};

const NAV = ['pf02/pf-nav1', 'pf02/pf-nav2', 'pf02/pf-nav3'];
const CUA = ['pf03/pf-cua1', 'pf03/pf-cua2', 'pf03/pf-cua3', 'pf03/pf-cua4'];
const PAS = ['pf05/pf-pas1p', 'pf05/pf-pas2p', 'pf05/pf-pas3p', 'pf05/pf-pas4p', 'pf05/pf-pas5p'];
const TO = Array.from({ length: 10 }, (_, i) => 'pf07/pf-to' + (i + 1));
const COMUN = Array.from({ length: 9 }, (_, i) => 'pf16/pf-com' + (i + 1));

// El día propio del tiempo, sin tener en cuenta las solemnidades y fiestas fijas.
function delTiempo(t: number): DiaLiturgico & { privilegiado: boolean; domingo: boolean } {
  const y = new Date(t).getUTCFullYear();
  const dw = semana(t);
  const dom = dw === 0;
  const nombre = nombresDia[dw];
  const P = pascua(y);
  const ceniza = P - 46 * DIA;
  const pentecostes = P + 49 * DIA;
  const adv = adviento(y);
  const base = { privilegiado: false, domingo: dom };

  // Navidad que empezó el año anterior: hasta el Bautismo del Señor.
  const bau = bautismo(y);
  if (t <= bau) {
    if (t === bau)
      return { ...base, rango: 'fiesta', titulo: 'Bautismo del Señor', tiempo: 'navidad', color: 'blanco', prefacios: ['pf08/pf-bausen'] };
    if (t > utc(y, 1, 6))
      return { ...base, titulo: nombre + ' después de la Epifanía', tiempo: 'navidad', color: 'blanco', prefacios: ['pf02/pf-epi', ...NAV] };
    return { ...base, titulo: dom ? 'Domingo II después de Navidad' : nombre + ' del tiempo de Navidad', tiempo: 'navidad', color: 'blanco', prefacios: NAV };
  }
  if (t >= utc(y, 12, 25)) {
    if (t === utc(y, 12, 25))
      return { ...base, privilegiado: true, rango: 'solemnidad', titulo: 'Natividad del Señor', tiempo: 'navidad', color: 'blanco', prefacios: NAV };
    if (t === sagradaFamilia(y))
      return { ...base, rango: 'fiesta', titulo: 'La Sagrada Familia de Jesús, María y José', tiempo: 'navidad', color: 'blanco', prefacios: NAV };
    return { ...base, privilegiado: true, titulo: 'Octava de Navidad', tiempo: 'navidad', color: 'blanco', prefacios: NAV };
  }
  if (t >= adv) {
    const n = Math.floor((t - adv) / DIA / 7) + 1;
    const fecha = new Date(t).getUTCDate();
    const segunda = new Date(t).getUTCMonth() === 11 && fecha >= 17;
    const prefacios = segunda ? ['pf01/pf-adv2', 'pf01/pf-adv4'] : ['pf01/pf-adv1', 'pf01/pf-adv3'];
    if (dom)
      return { ...base, privilegiado: true, titulo: 'Domingo ' + romano(n) + ' de Adviento', tiempo: 'adviento',
        color: n === 3 ? 'rosa' : 'morado', prefacios };
    if (segunda)
      return { ...base, privilegiado: true, titulo: nombre + ' de la semana ' + romano(n) + ' de Adviento',
        tiempo: 'adviento', color: 'morado', prefacios };
    return { ...base, titulo: nombre + ' de la semana ' + romano(n) + ' de Adviento', tiempo: 'adviento', color: 'morado', prefacios };
  }
  if (t >= ceniza && t < P - 3 * DIA) {
    if (t === ceniza)
      return { ...base, privilegiado: true, titulo: 'Miércoles de Ceniza', tiempo: 'cuaresma', color: 'morado', prefacios: CUA };
    if (t < ceniza + 4 * DIA)
      return { ...base, titulo: nombre + ' después de Ceniza', tiempo: 'cuaresma', color: 'morado', prefacios: CUA };
    const n = Math.floor((t - (ceniza + 4 * DIA)) / DIA / 7) + 1;
    if (n === 6) {
      if (dom)
        return { ...base, privilegiado: true, titulo: 'Domingo de Ramos en la Pasión del Señor', tiempo: 'cuaresma',
          color: 'rojo', prefacios: ['pf04/pf-ramos'] };
      return { ...base, privilegiado: true, titulo: nombre + ' Santo', tiempo: 'cuaresma', color: 'morado', prefacios: ['pf04/pf-pas2'] };
    }
    if (dom)
      return { ...base, privilegiado: true, titulo: 'Domingo ' + romano(n) + ' de Cuaresma', tiempo: 'cuaresma',
        color: n === 4 ? 'rosa' : 'morado', prefacios: CUA };
    return { ...base, titulo: nombre + ' de la semana ' + romano(n) + ' de Cuaresma', tiempo: 'cuaresma',
      color: 'morado', prefacios: CUA };
  }
  if (t >= P - 3 * DIA && t < P) {
    if (t === P - 3 * DIA)
      return { ...base, privilegiado: true, titulo: 'Jueves Santo. Misa vespertina de la Cena del Señor', tiempo: 'triduo',
        color: 'blanco', prefacios: ['pf10/pf-euc1'] };
    if (t === P - 2 * DIA)
      return { ...base, privilegiado: true, titulo: 'Viernes Santo de la Pasión del Señor', tiempo: 'triduo', color: 'rojo',
        prefacios: [], sinMisa: true };
    return { ...base, privilegiado: true, titulo: 'Sábado Santo. Por la noche, Vigilia pascual', tiempo: 'triduo',
      color: 'blanco', prefacios: ['pf05/pf-pas1p'] };
  }
  if (t >= P && t <= pentecostes) {
    if (t === P)
      return { ...base, privilegiado: true, rango: 'solemnidad', titulo: 'Domingo de Pascua de la Resurrección del Señor', tiempo: 'pascua',
        color: 'blanco', prefacios: ['pf05/pf-pas1p'] };
    if (t < P + 7 * DIA)
      return { ...base, privilegiado: true, titulo: nombre + ' de la Octava de Pascua', tiempo: 'pascua', color: 'blanco',
        prefacios: ['pf05/pf-pas1p'] };
    if (t === pentecostes)
      return { ...base, privilegiado: true, rango: 'solemnidad', titulo: 'Domingo de Pentecostés', tiempo: 'pascua', color: 'rojo', prefacios: ['pf09/pf-pent'] };
    if (t === P + 42 * DIA)
      return { ...base, privilegiado: true, rango: 'solemnidad', titulo: 'La Ascensión del Señor', tiempo: 'pascua', color: 'blanco',
        prefacios: ['pf06/pf-asc1', 'pf06/pf-asc2'] };
    const n = Math.floor((t - P) / DIA / 7) + 1;
    const despues = t > P + 42 * DIA;
    const prefacios = despues ? ['pf06/pf-postasc', ...PAS] : PAS;
    if (dom)
      return { ...base, privilegiado: true, titulo: 'Domingo ' + romano(n) + ' de Pascua', tiempo: 'pascua', color: 'blanco', prefacios };
    return { ...base, titulo: nombre + ' de la semana ' + romano(n) + ' de Pascua', tiempo: 'pascua', color: 'blanco', prefacios };
  }
  // Tiempo ordinario. Las semanas se cuentan desde el lunes siguiente al Bautismo y,
  // después de Pentecostés, de modo que la última antes de Adviento sea la XXXIV.
  let n: number;
  if (t < ceniza) n = Math.floor((t - bau) / DIA / 7) + 1;
  else n = 34 - Math.floor((adv - DIA - t) / DIA / 7);
  if (t === P + 56 * DIA)
    return { ...base, rango: 'solemnidad', titulo: 'La Santísima Trinidad', tiempo: 'ordinario', color: 'blanco', prefacios: ['pf08/pf-trin'], privilegiado: true };
  if (t === P + 63 * DIA)
    return { ...base, rango: 'solemnidad', titulo: 'El Santísimo Cuerpo y Sangre de Cristo', tiempo: 'ordinario', color: 'blanco',
      prefacios: ['pf10/pf-euc1', 'pf10/pf-euc2', 'pf10/pf-euc3'], privilegiado: true };
  if (t === P + 68 * DIA)
    return { ...base, rango: 'solemnidad', titulo: 'El Sagrado Corazón de Jesús', tiempo: 'ordinario', color: 'blanco', prefacios: ['pf08/pf-scor'], privilegiado: true };
  if (t === adv - 7 * DIA)
    return { ...base, rango: 'solemnidad', titulo: 'Nuestro Señor Jesucristo, Rey del Universo', tiempo: 'ordinario', color: 'blanco',
      prefacios: ['pf08/pf-cristorey'], privilegiado: true };
  if (dom)
    return { ...base, titulo: 'Domingo ' + romano(n) + ' del tiempo ordinario', tiempo: 'ordinario', color: 'verde', prefacios: TO };
  return { ...base, titulo: nombre + ' de la semana ' + romano(n) + ' del tiempo ordinario', tiempo: 'ordinario',
    color: 'verde', prefacios: COMUN };
}

// Días que no admiten solemnidades (NUALC 59-60): Triduo, Semana Santa, Octava de Pascua,
// domingos de Adviento, Cuaresma y Pascua y Miércoles de Ceniza.
function excluyeSolemnidad(d: ReturnType<typeof delTiempo>) {
  return (
    d.tiempo === 'triduo' ||
    /Santo$|Octava de Pascua|Ceniza|Ramos/.test(d.titulo) ||
    (d.domingo && ['adviento', 'cuaresma', 'pascua'].includes(d.tiempo)) ||
    d.titulo === 'Natividad del Señor' ||
    d.titulo === 'Domingo de Pentecostés' ||
    d.titulo === 'La Ascensión del Señor' ||
    d.titulo === 'Domingo de Pascua de la Resurrección del Señor'
  );
}

// Solemnidad fija que cae en un día impedido y pasa al primer día libre.
function trasladada(t: number) {
  for (let atras = 1; atras <= 21; atras++) {
    const origen = t - atras * DIA;
    const f = FIJAS[iso(origen).slice(5)];
    if (!f || f.rango !== 'solemnidad') continue;
    if (iso(origen).endsWith('-03-19') && joseAnticipado(pascua(new Date(origen).getUTCFullYear()) - 8 * DIA)) continue;
    if (!excluyeSolemnidad(delTiempo(origen))) continue;
    // Busca el primer día libre después del impedido.
    let destino = origen + DIA;
    while (excluyeSolemnidad(delTiempo(destino)) || FIJAS[iso(destino).slice(5)]?.rango === 'solemnidad') destino += DIA;
    if (destino === t) return f;
  }
}

// San José que cae en Semana Santa se anticipa al sábado anterior al Domingo de Ramos
// (Congregación para el Culto Divino, notificación de 22 de abril de 2008).
function joseAnticipado(t: number) {
  const y = new Date(t).getUTCFullYear();
  const jose = utc(y, 3, 19);
  const ramos = pascua(y) - 7 * DIA;
  return jose > ramos && jose < pascua(y) && t === ramos - DIA;
}

export function diaLiturgico(fecha: string): DiaLiturgico {
  const calculo = calcular(fecha);
  const o = cee[fecha];
  if (!o) return { ...calculo, fuente: 'calculo' };
  // Si el cálculo solo da la feria o el domingo del tiempo, el calendario oficial pone el santo o la fiesta.
  const generico = /semana|tiempo de Navidad|Octava de Navidad|después de la Epifanía/.test(calculo.titulo);
  const celebra = Boolean(o.t && generico);
  return {
    ...calculo,
    titulo: celebra ? o.t! : calculo.titulo,
    rango: o.r || calculo.rango,
    color: o.c || calculo.color,
    prefacios: o.p && (celebra || generico) ? o.p : calculo.prefacios,
    ...(o.o?.length ? { opciones: o.o } : {}),
    ...(o.l?.length ? { citas: o.l } : {}),
    fuente: 'cee',
  };
}

export function calcular(fecha: string): DiaLiturgico {
  const [y, m, d] = fecha.split('-').map(Number);
  const t = utc(y, m, d);
  if (joseAnticipado(t)) {
    const f = FIJAS['03-19'];
    return { rango: 'solemnidad', titulo: f.titulo + ' (anticipada)', tiempo: 'cuaresma', color: f.color, prefacios: f.prefacios };
  }
  const propio = delTiempo(t);
  const fija = FIJAS[fecha.slice(5)];
  const rango = fija?.rango === 'solemnidad' ? 'solemnidad' : 'fiesta';
  const salida = (x: DiaLiturgico): DiaLiturgico => ({
    ...(x.rango ? { rango: x.rango } : {}),
    titulo: x.titulo, tiempo: x.tiempo, color: x.color, prefacios: x.prefacios, ...(x.sinMisa ? { sinMisa: true } : {}),
  });
  if (fija) {
    if (fija.rango === 'solemnidad' && !excluyeSolemnidad(propio))
      return { rango, titulo: fija.titulo, tiempo: propio.tiempo, color: fija.color, prefacios: fija.prefacios };
    // Las fiestas del Señor ocupan el domingo del tiempo ordinario (NUALC 59, n. 5).
    if (fija.rango === 'fiesta-senor' && (!propio.domingo || propio.tiempo === 'ordinario') && !propio.privilegiado)
      return { rango, titulo: fija.titulo, tiempo: propio.tiempo, color: fija.color, prefacios: fija.prefacios };
    // Las demás fiestas ceden ante los domingos y los días privilegiados.
    if (fija.rango === 'fiesta' && !propio.domingo && (!propio.privilegiado || propio.tiempo === 'navidad'))
      return { rango, titulo: fija.titulo, tiempo: propio.tiempo, color: fija.color, prefacios: fija.prefacios };
  }
  const movida = !propio.domingo || propio.tiempo === 'ordinario' ? trasladada(t) : undefined;
  if (movida && !excluyeSolemnidad(propio))
    return { rango: 'solemnidad', titulo: movida.titulo + ' (trasladada)', tiempo: propio.tiempo, color: movida.color, prefacios: movida.prefacios };
  return salida(propio);
}

export const nombreColor = (c: string) => (c === 'rosa' ? 'rosa o morado' : c);
// Colores de la muestra: el primero y, si hay dos, el segundo en la otra mitad.
export const coloresMuestra = (c: string) =>
  (c === 'rosa' ? 'rosa o morado' : c).split(' o ').map((x) => x.trim());
export const fechaLarga = (fecha: string) => {
  const [, m, d] = fecha.split('-').map(Number);
  return d + ' de ' + meses[m - 1];
};
