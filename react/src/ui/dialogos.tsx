import { useDeferredValue, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  book,
  choice,
  searchIndex,
  type Link,
  type Days,
  type Day,
  type Position,
  type Plan,
  type DialogName,
} from '../modelo';
import { adjacent, formatDate, fold } from '../lectura/utilidades.js';
import { preferred } from '../dias';
import { Icon, Tool, Button, LinkRow } from './elementos';

const titles: Record<DialogName, string> = {
  more: 'Misal Romano',
  copias: 'Copias de seguridad',
  search: 'Buscar en el misal',
  calendar: 'Calendario de lecturas',
  saved: 'Marcadores',
  plan: 'Preparar la Misa',
  jump: 'Índice de la Misa',
  advanced: 'Interlineado y voz',
  screen: 'Leer pantalla',
  install: 'Instalación y uso sin conexión',
};
export function Dialogo({
  name,
  close,
  children,
}: {
  name: DialogName;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const previous = useRef('');
  const height = useRef(0);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    document.body.classList.add('modal-open');
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.classList.remove('modal-open');
    };
  }, []);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.scrollTop = 0;
    (dialog.querySelector<HTMLInputElement>('#find') ?? dialog.querySelector('button'))?.focus({
      preventScroll: true,
    });
    const next = dialog.offsetHeight;
    const animations: Animation[] = [];
    if (
      previous.current &&
      previous.current !== name &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const options = { duration: 270, easing: 'cubic-bezier(.22,.75,.22,1)' };
      // El cuadro permanece abierto y el fondo no parpadea entre opciones.
      if (next !== height.current && !dialog.querySelector('#pickday')) {
        animations.push(
          dialog.animate([{ height: height.current + 'px' }, { height: next + 'px' }], options),
        );
      }
      const body = dialog.querySelector<HTMLElement>('.modal-content')!;
      animations.push(body.animate([{ opacity: 0 }, { opacity: 1 }], options));
    }
    previous.current = name;
    height.current = next;
    return () => {
      animations.forEach((a) => a.cancel());
    };
  }, [name]);
  return (
    <dialog
      id="dialogo"
      aria-labelledby="modal-heading"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.currentTarget !== e.target) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)
          close();
      }}
    >
      <div className="modal-header">
        <h2 id="modal-heading">{titles[name]}</h2>
        <Tool icon="x" label="Cerrar" action={close} />
      </div>
      <div className="modal-content">{children}</div>
    </dialog>
  );
}

type CalendarProps = {
  current: string;
  today: string;
  days: Days;
  source: string;
  go: (path: string) => void;
  refresh: () => void;
};
export function Calendario({ current, today, days, source, go, refresh }: CalendarProps) {
  const [picked, setPicked] = useState(current);
  const tomorrow = adjacent(today, 1);
  const dates = [...new Set([current, ...Object.keys(days), today, tomorrow])].sort().reverse();
  return (
    <>
      <form
        id="calendario-form"
        onSubmit={(e) => {
          e.preventDefault();
          go('lecturas/' + picked);
        }}
      >
        <label htmlFor="pickday">Ir a una fecha</label>
        <div className="selector-dia">
          <div className="campo-fecha">
            <input
              type="date"
              id="pickday"
              min="1900-01-01"
              max="2099-12-31"
              required
              value={picked}
              onChange={(e) => setPicked(e.target.value)}
            />
            <span className="fecha-visible" aria-hidden="true">
              <span id="valor-fecha">
                {picked ? picked.split('-').reverse().join('/') : 'dd/mm/aaaa'}
              </span>
              <Icon name="calendar-days" />
            </span>
          </div>
          <button type="submit">Ir</button>
        </div>
      </form>
      <div className="dias-calendario" role="region" aria-label="Fechas de las lecturas">
        {dates.map((k) => (
          <a
            key={k}
            href={'#lecturas/' + k}
            className="day-option"
            aria-current={k === current ? 'date' : undefined}
          >
            <span>
              {k === today ? 'Hoy · ' : k === tomorrow ? 'Mañana · ' : ''}
              {formatDate(k)}
              <small>{preferred(days, k, source)?.titulo || 'Pendiente de actualizar'}</small>
            </span>
            <Icon name="chevron-right" />
          </a>
        ))}
        <Button icon="refresh-cw" style="btn full" action={refresh}>
          Actualizar lecturas
        </Button>
      </div>
    </>
  );
}

export function Preparar({
  subtitle,
  plan,
  save,
}: {
  subtitle: string;
  plan: Plan;
  save: (value: Plan, begin: boolean) => void;
}) {
  const [draft, setDraft] = useState(plan);
  const select = (key: 'pf' | 'pe', label: string, list: Link[]) => (
    <label>
      {label}
      <select
        value={draft[key]}
        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
        id={'sel-' + key}
      >
        <option value="">Elegir durante la Misa</option>
        {list.map((x) => (
          <option key={x.href} value={x.href}>
            {x.label}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <p className="lead">{subtitle}</p>
      {select('pf', 'Prefacio', book.prefaces)}
      {select('pe', 'Plegaria eucarística', book.prayers)}
      <p className="lead">
        Si conoces los textos que se usarán hoy, deja aquí tus accesos directos. Los encontrarás en la
        liturgia eucarística y en el índice.
      </p>
      <Button icon="check" style="btn principal full" action={() => save(draft, false)}>
        Guardar para hoy
      </Button>
      <Button icon="cross" style="btn full" action={() => save(draft, true)}>
        Comenzar la Misa
      </Button>
    </>
  );
}

export function Marcadores({
  last,
  items,
  remove,
}: {
  last: Position | null;
  items: Position[];
  remove: (href: string) => void;
}) {
  return (
    <>
      {last && (
        <>
          <p className="smalltitle">Continuar leyendo</p>
          <LinkRow to={last.href}>{last.label}</LinkRow>
        </>
      )}
      <p className="smalltitle">Guardados en este dispositivo</p>
      {!items.length && (
        <p className="lead">
          En la página que quieras guardar, pulsa los tres puntos y elige «Guardar marcador».
        </p>
      )}
      {items.map((item) => (
        <div key={item.href} className="fila">
          <a href={'#' + item.href}>
            {item.label}
            {item.snippet && !item.label.endsWith(item.snippet) && <small>{item.snippet}</small>}
          </a>
          <Tool label="Quitar marcador" icon="trash-2" action={() => remove(item.href)} />
        </div>
      ))}
    </>
  );
}

const frequent = [
  ['c02/c02-h4', 'Gloria'],
  ['c03/c03-h5', 'Credo'],
  ['c04/l05-santo', 'Santo'],
  ['c05/c05-h1', 'Padre nuestro'],
];
const links = (items: string[][]) =>
  items.map(([href, t]) => (
    <LinkRow key={href} to={href}>
      {t}
    </LinkRow>
  ));
export function Indice({
  plan,
  title,
  open,
}: {
  plan: Plan;
  title: string;
  open: (name: DialogName) => void;
}) {
  const selected = choice(plan);
  const local = Array.from(
    document.querySelectorAll<HTMLAnchorElement>('.pg.on nav.mini:not(.pfb) a'),
    (a) => [a.hash.slice(1), a.textContent || ''],
  );
  return (
    <>
      {!!local.length && (
        <>
          <p className="smalltitle">{title}</p>
          {links(local)}
        </>
      )}
      {!!selected.length && (
        <>
          <p className="smalltitle">Preparado para hoy</p>
          {links(selected.map((x) => [x.href, x.label]))}
        </>
      )}
      <p className="smalltitle">Ordinario</p>
      {links([
        ['c02', 'Ritos iniciales'],
        ['c03', 'Liturgia de la Palabra'],
        ['lecturas', 'Lecturas de hoy'],
        frequent[1],
        ['c04', 'Liturgia eucarística'],
        ['prefacios', 'Prefacios'],
        ['plegarias', 'Plegarias eucarísticas'],
        ['c05', 'Rito de la Comunión'],
        ['c06', 'Rito de conclusión'],
        ['c07', 'Para dar gracias'],
      ])}
      <p className="smalltitle">Opciones</p>
      <Button action={() => open('search')} icon="search">
        Buscar en el misal
      </Button>
      <Button action={() => open('plan')} icon="book-marked">
        Preparar la Misa
      </Button>
      <LinkRow to="index">La Santa Misa</LinkRow>
    </>
  );
}
let previousQuery = '';
export function Buscar({ day, date }: { day?: Day; date: string }) {
  const [value, setValue] = useState(previousQuery);
  const result = useRef<HTMLDivElement>(null);
  const query = fold(useDeferredValue(value));
  useLayoutEffect(() => {
    if (result.current) result.current.scrollTop = 0;
  }, [query]);
  const words = query.split(' ');
  const pool = searchIndex().slice();
  day?.lecturas.forEach((v, i) => {
    const text = [v.tipo, v.cita, ...v.texto.map((t) => (typeof t === 'string' ? t : t.r))].join(' ');
    pool.push({
      href: 'lecturas/l-' + date + '-' + i,
      label: v.tipo + ' · ' + formatDate(date),
      text,
      norm: fold(text),
    });
  });
  const rank = (norm: string) =>
    norm === query ? 3 : norm.startsWith(query) ? 2 : norm.includes(query) ? 1 : 0;
  const hits =
    query.length < 2
      ? []
      : pool
          .filter((x) => words.every((w) => x.norm.includes(w)))
          .sort((a, b) => rank(b.norm) - rank(a.norm));
  return (
    <>
      <div className="search-box">
        <Icon name="search" />
        <input
          type="search"
          autoCorrect="off"
          enterKeyHint="search"
          id="find"
          aria-label="Palabras del texto"
          placeholder="Palabras del texto…"
          maxLength={120}
          value={value}
          onChange={(e) => {
            previousQuery = e.target.value;
            setValue(previousQuery);
          }}
        />
      </div>
      <div id="results" ref={result}>
        {query.length < 2 ? (
          <>
            <p className="lead">
              Busca una oración o escribe las palabras que acabas de oír. Puedes omitir las tildes.
            </p>
            <p className="smalltitle">Oraciones frecuentes</p>
            {links(frequent)}
          </>
        ) : (
          <>
            <p role="status" className="lead">
              {!hits.length
                ? 'Sin resultados. Prueba con menos palabras.'
                : hits.length === 1
                  ? 'Un resultado'
                  : (hits.length > 60 ? 'Primeros 60 de ' : '') + hits.length + ' resultados'}
            </p>
            {hits.slice(0, 60).map((x) => {
              const start = Math.max(0, x.norm.indexOf(words[0]) - 45);
              const excerpt =
                (start ? '…' : '') +
                x.text.slice(start, start + 155) +
                (x.text.length > start + 155 ? '…' : '');
              return (
                <a className="result" key={x.href} href={'#' + x.href}>
                  {excerpt
                    .split(/([a-záéíóúüñ0-9]+)/gi)
                    .map((w, i) =>
                      w && words.some((t) => fold(w).includes(t)) ? <mark key={i}>{w}</mark> : w,
                    )}
                  <small>{x.label}</small>
                </a>
              );
            })}
          </>
        )}
      </div>
    </>
  );
}
