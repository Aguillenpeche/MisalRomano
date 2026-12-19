import { createElement, Fragment, memo, type ReactNode } from 'react';
import {
  book,
  audio,
  type NodeData,
  type Day,
  type Plan,
  type DialogName,
  type Verse,
  type Position,
} from '../modelo';
import { coloresMuestra, diaLiturgico, nombreColor, type DiaLiturgico } from '../calendario';
import { adjacent, formatDate } from '../lectura/utilidades.js';
import { AccesoPropio, Documento, EnlaceCiclos } from './Ciclos';
import { cicloDe, obraDe } from '../ciclos';
import { referido } from '../guia';
import { BuscadorPrefacios } from './Prefacios';
import { psalm } from '../lectura/lecturas.js';
import { Icon, Tool, Shortcut, Button } from './elementos';
import { escenaPortada } from '../escena';

type Open = (name: DialogName) => void;

const etiqueta = (href?: string) => book.prefaces.find((x) => x.href === href)?.label;

function Vidriera({ color }: { color: string }) {
  return (
    <svg
      className={'vidriera ' + color}
      aria-hidden="true"
      viewBox="0 0 360 200"
      preserveAspectRatio="xMaxYMax slice"
      dangerouslySetInnerHTML={{ __html: escenaPortada }}
    />
  );
}

export function Portada({
  hasta,
  mostrarPropio,
  today,
  subtitle,
  liturgia,
  open,
  installed,
  last,
}: {
  hasta: string;
  today: string;
  subtitle: string;
  liturgia: DiaLiturgico;
  open: Open;
  mostrarPropio: boolean;
  installed: boolean;
  last: Position | null;
}) {
  const prefacio = liturgia.sinMisa ? 'Hoy no se celebra la Misa' : etiqueta(liturgia.prefacios[0]);
  const seguir = last?.dia === today ? last : null;
  return (
    <>
      <section className="hero portada-misal">
        <div className="cab-dia">
          <Vidriera color={coloresMuestra(liturgia.color)[0]} />
          <button
            id="fecha-inicio"
            onClick={() => open('calendar')}
            aria-label={formatDate(today, true) + '. Abrir el calendario'}
            aria-haspopup="dialog"
          >
            <Icon name="calendar-days" />
            <span>{formatDate(today, true)}</span>
            <Icon name="chevron-down" />
          </button>
          <div className="celebracion">
            <h1 className="ttl">La Santa Misa</h1>
            <p id="celebracion-hoy">{subtitle}</p>
            {liturgia.opciones?.map((x) => (
              <p key={x.t} className="opcion-dia">
                o {x.t} <span>({x.r})</span>
              </p>
            ))}
            <p className="color-dia">
              <span className="muestra" aria-hidden="true">
                {coloresMuestra(liturgia.color).map((c) => (
                  <span key={c} className={c} />
                ))}
              </span>
              Color litúrgico: {nombreColor(liturgia.color)}
            </p>
          </div>
        </div>
        {!liturgia.sinMisa && (
          <a className="iniciar-guia" href={'#' + referido(today)}>
            <Icon name="cross" />
            Seguir la Santa Misa
            <Icon name="chevron-right" />
          </a>
        )}
        <div className="accesos">
          <a className="lect" href="#lecturas">
            <Icon name="book-open" />
            Lecturas de hoy
          </a>
          <button onClick={() => open('plan')} aria-label="Preparar la Misa" aria-haspopup="dialog">
            <Icon name="book-marked" />
            Preparar
          </button>
          <button
            type="button"
            className="acceso-calendario"
            onClick={() => open('calendar')}
            aria-haspopup="dialog"
          >
            <Icon name="calendar-days" />
            <span>
              Calendario litúrgico
              <small>
                CEE · Hasta el <time dateTime={hasta}>{hasta.split('-').reverse().join('/')}</time>
              </small>
            </span>
            <Icon name="chevron-right" />
          </button>
        </div>
      </section>
      {mostrarPropio && <AccesoPropio today={today} />}
      <div className="cabecera-lista">
        <h2 className="lh">La Misa, paso a paso</h2>
        <Tool label="Marcadores" icon="bookmark" action={() => open('saved')} />
      </div>
      {seguir && (
        <div className="list contextual seguir">
          <a className="row" href={'#' + seguir.href}>
            <span className="t">
              Seguir donde lo dejaste
              <small>{seguir.label}</small>
            </span>
            <span className="ch" aria-hidden="true">
              ›
            </span>
          </a>
        </div>
      )}
      <div className="list">
        {book.home.map(({ href, number, title, hint: pista }) => {
          const hint = href === 'prefacios' && prefacio ? 'Hoy: ' + prefacio : pista;
          return (
            <a key={href} className={number ? 'row' : 'row sub'} href={'#' + href}>
              <span className={number === '✠' ? 'n x' : 'n'}>{number}</span>
              <span className="t">
                {title}
                {hint && <small>{hint}</small>}
              </span>
              <span className="ch" aria-hidden="true">
                ›
              </span>
            </a>
          );
        })}
      </div>
      {import.meta.env.VITE_PREVIA === '1' && (
        <p className="nota-previa">Prueba privada · Datos independientes</p>
      )}
      {!installed && (
        <p className="inst" id="inst">
          <button onClick={() => open('install')}>
            <Icon name="download" />
            Instalación y uso sin conexión
          </button>
        </p>
      )}
    </>
  );
}

// Solo se monta el capítulo visible. React crea sus elementos desde el árbol
// de texto y atributos permitidos que generamos a partir del libro original.
export const Capitulo = memo(function Capitulo({
  id,
  fecha,
  plan,
  subtitle,
  liturgia,
}: {
  id: string;
  fecha?: string;
  plan: Plan;
  subtitle: string;
  liturgia: DiaLiturgico;
}) {
  const propuesto = liturgia.sinMisa
    ? undefined
    : book.prefaces.find((x) => x.href === liturgia.prefacios[0]);
  function render(node: NodeData, index: number): ReactNode {
    if (typeof node === 'string') return node;
    const [tag, attrs, children] = node;
    const item = createElement(tag, { ...attrs, key: index }, ...children.map(render));
    if (attrs.id === 'c03-h1')
      return (
        <Fragment key={index}>
          {item}
          <Shortcut
            to={fecha ? 'lecturas/' + fecha : 'lecturas'}
            title={fecha ? 'Lecturas del día' : 'Lecturas de hoy'}
            hint={subtitle}
          />
        </Fragment>
      );
    const choice =
      attrs.id === 'l05-prefacio'
        ? book.prefaces.find((x) => x.href === plan.pf)
        : attrs.id === 'l05-pe'
          ? book.prayers.find((x) => x.href === plan.pe)
          : undefined;
    if (choice)
      return (
        <Fragment key={index}>
          <Shortcut to={choice.href} title={choice.label} hint="Elección guardada para hoy" />
          {item}
        </Fragment>
      );
    if (attrs.id === 'l05-prefacio' && propuesto)
      return (
        <Fragment key={index}>
          <Shortcut
            to={propuesto.href}
            title={propuesto.label}
            hint={'Propuesto para hoy · ' + liturgia.titulo}
          />
          {item}
        </Fragment>
      );
    return item;
  }
  return (
    <>
      {id === 'prefacios' && <BuscadorPrefacios />}
      {id === 'prefacios' && propuesto && (
        <div className="propuesto-hoy">
          <Shortcut
            to={propuesto.href}
            title={propuesto.label}
            hint={'Propuesto para hoy · ' + liturgia.titulo}
          />
        </div>
      )}
      {book.chapters[id].body.map(render)}
    </>
  );
});
type DailyProps = {
  date: string;
  today: string;
  day?: Day;
  mcd: boolean;
  source: string;
  loading: boolean;
  calendar: () => void;
  go: (path: string) => void;
  listen: (id?: string) => void;
  playback: string;
  refresh: () => void;
};
export function Lecturas({
  day,
  date,
  today,
  mcd,
  loading,
  calendar,
  go,
  listen,
  playback,
  source,
  refresh,
}: DailyProps) {
  const origin = mcd ? 'La Misa de cada día' : 'Ciudad Redonda';
  let paragraph = 0;
  const next = () => 'v-' + date + '-' + paragraph++;
  const text = (verse: Verse) => (typeof verse === 'string' ? verse : verse.r);
  const response = (verse: Verse, key: number) => (
    <p key={key} id={next()} className="vr pueblo">
      <span className="m" role="img" aria-label="Todos">
        ℟
      </span>
      {text(verse)}
    </p>
  );
  return (
    <>
      <div id="lect">
        <header className="lxh">
          <p className="k">{date === today ? 'Lecturas de hoy' : 'Lecturas del día'}</p>
          <div className="dia-control">
            <Tool
              icon="chevron-left"
              label="Día anterior"
              action={() => go('lecturas/' + adjacent(date, -1))}
            />
            <button className="date-button" aria-haspopup="dialog" onClick={calendar}>
              <time dateTime={date}>{formatDate(date, true)}</time>
              <Icon name="chevron-down" />
            </button>
            <Tool
              icon="chevron-right"
              label="Día siguiente"
              action={() => go('lecturas/' + adjacent(date, 1))}
            />
          </div>
          <h1>{day?.titulo || 'Lecturas de la Misa'}</h1>
        </header>
        {!day && !obraDe(date) ? (
          <p className="intro" id="day-status" role="status">
            {loading
              ? 'Buscando lecturas…'
              : 'No hay lecturas guardadas para esta fecha. Puedes elegir otro día o volver a intentarlo con conexión.'}
          </p>
        ) : null}
        {!day && obraDe(date) && <Documento obra={obraDe(date)!} ciclo={cicloDe(date)} />}
        {!day && !obraDe(date) && !loading && diaLiturgico(date).citas && (
          <section className="citas-dia">
            <h2>Lecturas de este día</h2>
            <p className="cel">{diaLiturgico(date).titulo}</p>
            <ul>
              {diaLiturgico(date).citas!.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p className="nota">
              Según el Calendario Litúrgico-Pastoral de la Conferencia Episcopal Española.
            </p>
          </section>
        )}
        {day && (
          <>
            {(source === 'mcd') !== mcd && (
              <p className="intro">Para este día se muestra la versión disponible de {origin}.</p>
            )}
            <nav className="mini" aria-label="Lecturas del día">
              <ol>
                {day.lecturas.map((v, i) => (
                  <li key={i}>
                    <a href={'#lecturas/l-' + date + '-' + i}>{v.tipo.replace(' responsorial', '')}</a>
                  </li>
                ))}
              </ol>
            </nav>
            {audio && (
              <div className="voz">
                <Button
                  action={() => listen()}
                  icon={playback === 'playing' ? 'pause' : 'play'}
                  style="vgo"
                >
                  {playback === 'playing'
                    ? 'Pausar la lectura'
                    : playback === 'paused'
                      ? 'Seguir escuchando'
                      : 'Escuchar las lecturas'}
                </Button>
              </div>
            )}
            {day.lecturas.map((v, i) => {
              const id = 'l-' + date + '-' + i;
              const salmo = v.tipo.startsWith('Salmo');
              const lines: Verse[] = salmo ? psalm(v.texto) : v.texto;
              return (
                <section className="lx" id={id} key={id}>
                  <h2 id={'h-' + id}>{v.tipo}</h2>
                  {v.cita && (
                    <p className="lxc cita" id={next()}>
                      {v.cita}
                    </p>
                  )}
                  {audio && (
                    <Button action={() => listen(id)} icon="play" style="vdesde">
                      Escuchar desde aquí
                    </Button>
                  )}
                  {lines.map((line, j) =>
                    typeof line === 'string' ? (
                      <p
                        key={j}
                        className={
                          'tx' + (salmo ? ' st verso' : line.includes('\n') ? ' vs verso' : '')
                        }
                        id={next()}
                      >
                        {line}
                      </p>
                    ) : (
                      response(line, j)
                    ),
                  )}
                  {v.fin && (
                    <>
                      <p className="vr lxf" id={next()}>
                        <span className="m" role="img" aria-label="Lector">
                          ℣
                        </span>
                        {v.fin}
                      </p>
                      {response(
                        v.fin.includes('Señor') ? 'Gloria a ti, Señor Jesús.' : 'Te alabamos, Señor.',
                        lines.length,
                      )}
                    </>
                  )}
                </section>
              );
            })}
          </>
        )}
        <p className="lxr">
          {date !== today && (
            <Button style="lxre" action={() => go('lecturas')}>
              Hoy
            </Button>
          )}
          <Button style="lxre" action={() => refresh()}>
            {loading ? 'Actualizando…' : 'Volver a cargar las lecturas'}
          </Button>
        </p>
      </div>
      {date === today && (
        <section className="lectp min" id="lectfb">
          <a
            className="btn"
            href={
              mcd
                ? 'https://www.misadecadadia.es/read.html'
                : 'https://www.ciudadredonda.org/evangelio-lecturas-hoy/'
            }
            target="_blank"
            rel="noopener"
          >
            Ver en {origin}
            <Icon name="chevron-right" />
          </a>
        </section>
      )}
      <div className="list abc-otras">
        {obraDe(date) && (
          <a className="row" href={'#celebracion/' + cicloDe(date) + '-' + obraDe(date)!.id}>
            <span className="n">
              <Icon name="book-marked" />
            </span>
            <span className="t">
              Leccionario de la CEE<small>{obraDe(date)!.nombre}</small>
            </span>
            <span className="ch" aria-hidden="true">
              ›
            </span>
          </a>
        )}
        <EnlaceCiclos fecha={date} />
      </div>
      <h2 className="lh lh-lect">Durante la Misa</h2>
      <div className="list">
        {!!day && !diaLiturgico(date).sinMisa && (
          <a className="row continuar-evangelio" href={'#' + referido(date, 'c03-h4')}>
            <span className="n">
              <Icon name="cross" />
            </span>
            <span className="t">
              Continuar tras el Evangelio
              <small>Homilía y siguientes partes de la Misa</small>
            </span>
            <Icon name="chevron-right" />
          </a>
        )}
        <a className="row" href={'#c03/' + date}>
          <span className="n">02</span>
          <span className="t">
            Liturgia de la Palabra
            <small>Lo que respondemos en cada lectura</small>
          </span>
          <span className="ch" aria-hidden="true">
            ›
          </span>
        </a>
      </div>
    </>
  );
}
