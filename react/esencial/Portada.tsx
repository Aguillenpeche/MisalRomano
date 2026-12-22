import { audio, book, read, routes, type Day, type DialogName, type Position } from '../src/modelo';
import { adjacent, formatDate, fromDate } from '../src/lectura/utilidades.js';
import { diaLiturgico, coloresMuestra, nombreColor } from '../src/calendario';
import { cicloDe, obraDe } from '../src/ciclos';
import { Icon } from '../src/ui/elementos';
import { AccesoPropio } from '../src/ui/Ciclos';
import { useEffect, useRef } from 'react';

type Abrir = (nombre: DialogName) => void;
Object.assign(routes, {
  misal: { t: 'Misal', cur: 'misal', back: ['index', 'Hoy'] },
  guardados: { t: 'Guardados', cur: 'guardados', back: ['index', 'Hoy'] },
  ajustes: { t: 'Ajustes', cur: 'ajustes', back: ['index', 'Hoy'] },
});
for (const [k, v] of Object.entries(routes)) {
  if (/^c\d\d$|^(prefacios|plegarias|ciclos)$/.test(k)) v.back = ['misal', 'Misal'];
}

function Caliz() {
  return (
    <svg
      className="caliz"
      viewBox="20 5 60 88"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="8"
    >
      <circle cx="50" cy="20" r="11" fill="#ca9235" stroke="none" />
      <path d="M27 38H73C73 58 63 66 50 66S27 58 27 38Z M50 66v16m-14 4h28" />
    </svg>
  );
}

export function Cabecera({
  clave,
  titulo,
  back,
  open,
  aa,
  toggle,
  focus,
  salir,
}: {
  clave: string;
  titulo: string;
  back: string[] | null;
  open: Abrir;
  aa: boolean;
  toggle: () => void;
  focus: boolean;
  salir: () => void;
}) {
  const portada = clave === 'index';
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const mostrar = () => ref.current?.classList.toggle('sube', scrollY > 8);
    mostrar();
    window.addEventListener('scroll', mostrar, { passive: true });
    return () => window.removeEventListener('scroll', mostrar);
  }, [clave]);
  return (
    <header id="barra" className={'es-bar' + (portada ? ' es-marca' : '')} ref={ref}>
      <div>
        {portada ? (
          <a href="#index" className="identidad">
            <Caliz />
            Misal Romano
          </a>
        ) : (
          <>
            <a className="back" href={'#' + (back?.[0] || 'index')} aria-label="Volver">
              <Icon name="chevron-left" />
            </a>
            <span className="es-titulo">{titulo}</span>
          </>
        )}
        <button
          className="aa"
          onClick={toggle}
          aria-label="Ajustes de lectura"
          aria-expanded={aa}
          aria-controls="ajustes"
        >
          Aa
        </button>
        {focus ? (
          <button onClick={salir} aria-label="Salir del modo lectura">
            <Icon name="x" />
          </button>
        ) : (
          <button
            onClick={() => open(portada ? 'calendar' : 'more')}
            aria-label={portada ? 'Abrir calendario' : 'Más opciones y búsqueda'}
            aria-haspopup="dialog"
          >
            <Icon name={portada ? 'calendar-days' : 'ellipsis'} />
          </button>
        )}
      </div>
    </header>
  );
}

const enlaces = [
  ['index', 'Hoy', 'M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z'],
  ['misal', 'Misal', 'M12 6Q9 3 2 4v15q7-1 10 2 3-3 10-2V4q-7-1-10 2v15'],
  ['calendar', 'Calendario', 'M4 5h16q1 0 1 1v14q0 1-1 1H4q-1 0-1-1V6q0-1 1-1zM7 3v4m10-4v4M3 10h18'],
  ['guardados', 'Guardados', 'M6 3h12q1 0 1 1v17l-7-5-7 5V4q0-1 1-1z'],
  [
    'ajustes',
    'Ajustes',
    'M9 3l.6-1h4.8l.6 2.6 2 .9 2.3-1.2 2.4 4.1-2 1.8v3.6l2 1.8-2.4 4.1-2.3-1.2-2 .9-.6 2.6H9.6L9 19.4l-2-.9-2.3 1.2-2.4-4.1 2-1.8v-3.6l-2-1.8 2.4-4.1L7 5.5l2-.9zM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0',
  ],
];
export function Navegacion({ clave, open, hoy }: { clave: string; open: Abrir; hoy: () => void }) {
  const activa = ['index', 'guardados', 'ajustes', 'calendar'].includes(clave)
    ? clave
    : clave === 'lecturas'
      ? 'index'
      : 'misal';
  const posicion = enlaces.findIndex(([id]) => id === activa);
  return (
    <nav className="tabs es-tabs" aria-label="Secciones">
      <span
        className="indicador"
        aria-hidden="true"
        style={{ transform: `translateX(${(posicion * 100) / enlaces.length}%)` }}
      />
      {enlaces.map(([id, texto, d]) => {
        const contenido = (
          <>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={d} />
            </svg>
            {texto}
          </>
        );
        return id === 'calendar' ? (
          <button
            key={id}
            onClick={() => open('calendar')}
            aria-haspopup="dialog"
            aria-expanded={activa === id}
          >
            {contenido}
          </button>
        ) : (
          <a
            key={id}
            href={'#' + id}
            onClick={id === 'index' ? hoy : undefined}
            aria-current={activa === id ? 'page' : undefined}
          >
            {contenido}
          </a>
        );
      })}
    </nav>
  );
}

function referencia(s = '') {
  const corta = s
    .replace(/^Lectura del santo evangelio según san /i, '')
    .replace(/^Lectura del (primer|segundo) libro de /i, (_, n) => (n === 'primer' ? '1 ' : '2 '))
    .replace(/^Lectura de la carta del apóstol san Pablo a los /i, '')
    .replace(/^Lectura (?:del libro (?:del profeta |de[l]? )?|de la profecía de |de la |del |de )/i, '')
    .replace(/^Sal (\d+)/, 'Salmo $1')
    .replace(/^([12])Sam /, '$1 Samuel ')
    .replace(/\s*\(([^()]+)\)$/, ' $1');
  return corta ? corta[0].toLocaleUpperCase('es') + corta.slice(1) : s;
}
export function Portada({
  date,
  today,
  daily,
  seleccionar,
  open,
  loading,
  escuchar,
  refresh,
}: {
  date: string;
  today: string;
  daily?: Day;
  seleccionar: (d: string) => void;
  open: Abrir;
  loading: boolean;
  escuchar: () => void;
  refresh: () => void;
}) {
  const dia = diaLiturgico(date);
  const nombre = dia.fuente === 'cee' ? dia.titulo : daily?.titulo || dia.titulo;
  const lunes = adjacent(date, -((fromDate(date).getDay() + 6) % 7));
  const lecturas = '#lecturas/' + date;
  const previo = read<{ dia: string; fecha: string; scroll: number } | null>('punto-misa', null);
  const reanudar = previo?.fecha === date && previo.dia === today && previo.scroll > 40;
  const ultimo = read<{ fecha: string; nombre: string } | null>('momento', null);
  const especial = obraDe(date);
  const celebracionEspecial = !!especial && [93, 95].includes(especial.n);
  return (
    <div className="es-hoy">
      <div className="es-fecha">
        <time dateTime={date}>{formatDate(date)}</time>
        {date !== today && <button onClick={() => seleccionar(today)}>Hoy</button>}
      </div>
      <h1>
        {dia.sinMisa
          ? 'Viernes Santo'
          : date === today
            ? 'Misa de hoy'
            : date === adjacent(today, 1)
              ? 'Misa de mañana'
              : date === adjacent(today, -1)
                ? 'Misa de ayer'
                : 'Misa del día'}
      </h1>
      <button
        className="es-dia"
        onClick={() => open('calendar')}
        aria-label={nombre + ' · Color litúrgico ' + nombreColor(dia.color)}
      >
        <span className="es-color" aria-hidden="true">
          {coloresMuestra(dia.color).map((c) => (
            <i key={c} className={c} />
          ))}
        </span>
        <span>{nombre}</span>
      </button>
      <div className="es-semana" role="group" aria-label="Semana de la celebración">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((l, i) => {
          const d = adjacent(lunes, i);
          return (
            <button
              key={d}
              onClick={() => seleccionar(d)}
              aria-label={formatDate(d, true)}
              aria-pressed={d === date}
              aria-current={d === today ? 'date' : undefined}
            >
              <span>{l}</span>
              <b>{Number(d.slice(8))}</b>
            </button>
          );
        })}
      </div>
      <div className="es-acciones">
        <a className="es-comenzar" href={dia.sinMisa ? lecturas : '#guia/' + date}>
          <Icon name="book-open" />
          <span>
            {dia.sinMisa
              ? 'Ver las lecturas'
              : celebracionEspecial
                ? 'Ver celebración'
                : reanudar
                  ? 'Continuar la Misa'
                  : 'Seguir la Santa Misa'}
            {reanudar && !celebracionEspecial && ultimo?.fecha === date && (
              <small>{ultimo.nombre}</small>
            )}
          </span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12h16m-7-7 7 7-7 7" />
          </svg>
        </a>
        {audio && !!daily && (
          <button className="es-oir" onClick={escuchar} aria-label="Escuchar las lecturas">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 15v-3a9 9 0 0 1 18 0v3M3 14h4a1 1 0 0 1 1 1v5H5a2 2 0 0 1-2-2zM21 14h-4a1 1 0 0 0-1 1v5h3a2 2 0 0 0 2-2z" />
            </svg>
          </button>
        )}
      </div>
      <div className="es-seccion">
        <h2>Lecturas</h2>
        <a href={lecturas}>Ver todas</a>
      </div>
      {daily ? (
        <div className="es-filas">
          {daily.lecturas.map((lectura, i) => (
            <a key={i} href={'#lecturas/l-' + date + '-' + i}>
              <span className="orden">{String(i + 1).padStart(2, '0')}</span>
              <span>
                {lectura.tipo}
                {lectura.cita && <small>{referencia(lectura.cita)}</small>}
              </span>
              <Icon name="chevron-right" />
            </a>
          ))}
        </div>
      ) : (
        <div className="es-faltan">
          {dia.citas?.length ? <p>{dia.citas.join(' · ')}</p> : null}
          {especial ? (
            <a href={lecturas}>
              Abrir el leccionario <Icon name="chevron-right" />
            </a>
          ) : loading ? (
            <p role="status">Buscando las lecturas…</p>
          ) : (
            <>
              <p>Las lecturas de este día aún no están guardadas.</p>
              <button onClick={refresh}>
                <Icon name="refresh-cw" />
                Actualizar lecturas
              </button>
            </>
          )}
        </div>
      )}
      <div className="es-extra">
        {date === today && !dia.sinMisa && !celebracionEspecial && (
          <button onClick={() => open('plan')}>
            <Icon name="book-marked" />
            Preparar la Misa
            <Icon name="chevron-right" />
          </button>
        )}
        {dia.opciones?.map((x) => (
          <p key={x.t}>
            {x.t} · {x.r}
          </p>
        ))}
      </div>
    </div>
  );
}

export function Misal({
  today,
  open,
  propio,
  ultimo,
}: {
  today: string;
  open: Abrir;
  propio: boolean;
  ultimo: Position | null;
}) {
  return (
    <div className="es-pagina">
      <h1>Misal Romano</h1>
      <button className="es-buscar" onClick={() => open('search')}>
        <Icon name="search" />
        Buscar en el Misal
      </button>
      <div className="es-extra">
        {ultimo && (
          <a href={'#' + ultimo.href}>
            <Icon name="bookmark" />
            Continuar en {ultimo.label}
            <Icon name="chevron-right" />
          </a>
        )}
        <button onClick={() => open('plan')}>
          <Icon name="book-marked" />
          Preparar la Misa
          <Icon name="chevron-right" />
        </button>
        <a href={'#ciclos/' + cicloDe(today)}>
          <Icon name="calendar-days" />
          Ciclos A, B y C<Icon name="chevron-right" />
        </a>
      </div>
      <div className="es-seccion">
        <h2>La Misa, paso a paso</h2>
      </div>
      <div className="es-filas">
        {book.home.map((c) => (
          <a key={c.href} href={'#' + c.href}>
            <span className="orden">
              {c.number && c.number !== '✠' ? c.number : <Icon name="book-open" />}
            </span>
            <span>{c.title}</span>
            <Icon name="chevron-right" />
          </a>
        ))}
      </div>
      {propio && <AccesoPropio today={today} />}
    </div>
  );
}
