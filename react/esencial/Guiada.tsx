import {
  Component,
  createElement,
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Seguimiento, type Mandos } from './Seguimiento';
import { book, read, keep, type Day, type NodeData, type Plan } from '../src/modelo';
import { type DiaLiturgico } from '../src/calendario';
import { clase, contenido, ordinario, partesPlegaria, texto, tramo, type Bloque } from '../src/guia';
import { formatDate, plain } from '../src/lectura/utilidades.js';
import { psalm } from '../src/lectura/lecturas.js';
import { scrollInto } from '../src/navegacion';
import { Dialogo } from '../src/ui/dialogos';
import { BuscadorPrefacios, prefacios } from '../src/ui/Prefacios';
import { Icon } from '../src/ui/elementos';
import { partes, usePropio, enlacePropio } from '../src/propio';
import { cicloDe, obraDe, propioDe, formularios } from '../src/ciclos';
import { adjacent } from '../src/lectura/utilidades.js';
import { Documento, AvisoPropio, tituloPropio } from '../src/ui/Ciclos';
import { insertar } from '../src/insertar';

// En la guía se reutilizan los textos del libro sin alterar el original.
const [ritos, palabra, mesa, comunion, final] = ['c02', 'c03', 'c04', 'c05', 'c06'].map((id) =>
  contenido(book.chapters[id]),
);
const plegarias = book.prayers.map((p) => ({ ...p, ...partesPlegaria(book.chapters[p.href]) }));
// Oraciones comunes del Ordinario que no llevan el signo de respuesta.
const todos = new Set(['t-c02-15', 't-c02-42', 't-c05-8', 't-c05-27']);
const esComun = (n: Bloque) =>
  clase(n, 'pueblo') ||
  todos.has(n[1].id || '') ||
  (clase(n, 'tx') && /^t-c03-(3[2-9]|40)$/.test(n[1].id || ''));
function pintar(n: NodeData, i: number): ReactNode {
  if (typeof n === 'string') return n;
  return createElement(n[0], { ...n[1], key: n[1].id || i }, ...n[2].map(pintar));
}
function pista(n: Bloque) {
  const frase = plain(texto(n)).split(' ');
  if (frase.length <= 15) return frase.join(' ');
  const inicio = frase.slice(0, 12).join(' ');
  return inicio.replace(/[,.:]?(?: (?:el|de|del|con|y|en|a|la|los|que|las|un|una))*$/i, '') + '…';
}
function textoMisa(lineas: Bloque[], solo: boolean) {
  lineas = lineas.map((n) =>
    esComun(n) && !clase(n, 'pueblo')
      ? [n[0], { ...n[1], className: n[1].className + ' pueblo' }, n[2]]
      : n,
  );
  if (!solo) return lineas.map(pintar);
  let aviso = '';
  return lineas.map((n, i) => {
    if (n[0] === 'h2') {
      aviso = '';
      return pintar(n, i);
    }
    if (!esComun(n)) {
      if (clase(n, 'vr') || clase(n, 'it')) aviso = pista(n);
      if (clase(n, 'rub') && /^O bien/.test(texto(n)) && !aviso) aviso = 'O bien';
      return null;
    }
    const prev = aviso;
    aviso = '';
    return (
      <Fragment key={n[1].id || i}>
        {prev && <p className="pista">{prev}</p>}
        {pintar(n, i)}
      </Fragment>
    );
  });
}
function Respuesta({ children, id }: { children: string; id: string }) {
  return (
    <p id={id} className="vr pueblo">
      <span className="m" role="img" aria-label="Todos">
        ℟
      </span>
      {children}
    </p>
  );
}
function Proclamacion({ dia, fecha, solo }: { dia: Day; fecha: string; solo: boolean }) {
  return (
    <>
      {dia.lecturas.map((lectura, i) => {
        const ev = /evangelio/i.test(lectura.tipo);
        const salmo = /salmo/i.test(lectura.tipo);
        const lines = salmo ? psalm(lectura.texto) : lectura.texto;
        const id = 'l-' + fecha + '-' + i;
        const respuestas = new Set<string>();
        return (
          <section className="lx" id={id} key={id}>
            <h2 id={'h-' + id}>{lectura.tipo}</h2>
            {ev && textoMisa(tramo(palabra, 't-c03-10', 't-c03-13'), solo)}
            {lectura.cita && (
              <p className={solo ? 'pista' : 'lxc cita'} id={id + '-cita'}>
                {lectura.cita}
              </p>
            )}
            {ev && <Respuesta id={id + '-inicio'}>Gloria a ti, Señor.</Respuesta>}
            {lines.map((item, j) => {
              const k = id + '-' + j;
              if (typeof item === 'string')
                return solo ? null : (
                  <p
                    key={k}
                    id={k}
                    className={salmo ? 'tx st verso' : item.includes('\n') ? 'tx vs verso' : 'tx'}
                  >
                    {item}
                  </p>
                );
              if (solo && respuestas.has(item.r)) return null;
              respuestas.add(item.r);
              return (
                <Respuesta key={k} id={k}>
                  {item.r}
                </Respuesta>
              );
            })}
            {lectura.fin && (
              <>
                <p id={id + '-fin'} className={solo ? 'pista' : 'vr lxf'}>
                  {!solo && (
                    <span className="m" aria-label="Lector" role="img">
                      ℣
                    </span>
                  )}
                  {lectura.fin}
                </p>
                <Respuesta id={id + '-respuesta'}>
                  {ev ? 'Gloria a ti, Señor Jesús.' : 'Te alabamos, Señor.'}
                </Respuesta>
              </>
            )}
          </section>
        );
      })}
    </>
  );
}

type Vista = { solo: boolean; pf: string; pe: string; gloria: boolean; credo: boolean };
type Props = Mandos & {
  mostrarPropio: boolean;
  date: string;
  today: string;
  liturgia: DiaLiturgico;
  daily?: Day;
  plan: Plan;
  loading: boolean;
  refresh: () => void;
  openIndex: boolean;
  close: () => void;
  open: () => void;
  go: (path: string) => void;
  stop: () => void;
};
type Selector = 'prefacio' | 'plegaria' | null;

// Las oraciones y las lecturas pueden llegar con la Misa ya empezada.
// Tomar la medida antes de que React modifique los nodos anteriores.
type Cargas = { propio: unknown; lecturas?: Day; error: boolean; children: ReactNode };
type Ancla = { id: string; top: number } | null;
class ConservarLectura extends Component<Cargas, {}, Ancla> {
  getSnapshotBeforeUpdate(prev: Cargas): Ancla {
    if (
      scrollY < 45 ||
      (prev.propio === this.props.propio &&
        prev.lecturas === this.props.lecturas &&
        prev.error === this.props.error)
    )
      return null;
    const limite = document.getElementById('barra')?.offsetHeight ?? 60;
    const nodo = Array.from(document.querySelectorAll('#p-guia :is(h2,p,h3)[id]')).find(
      (n) => n.getBoundingClientRect().bottom > limite + 8,
    );
    return nodo ? { id: nodo.id, top: nodo.getBoundingClientRect().top } : null;
  }
  componentDidUpdate(_prev: Cargas, _estado: {}, ancla?: Ancla) {
    if (!ancla) return;
    const nodo = document.getElementById(ancla.id);
    if (nodo) window.scrollBy(0, nodo.getBoundingClientRect().top - ancla.top);
  }
  render() {
    return this.props.children;
  }
}

export function Guiada({
  mostrarPropio,
  date,
  today,
  liturgia: dia,
  daily,
  plan,
  loading,
  refresh,
  go,
  stop,
  openIndex,
  open,
  close,
  ...mandos
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const obra = obraDe(date);
  const ciclo = cicloDe(date);
  const numero = propioDe(date);
  const evangelio = daily?.lecturas.find((x) => /evangelio/i.test(x.tipo))?.cita;
  const referencia =
    evangelio && /(?:Jn|Lc|Juan|Lucas)\s*\(?\s*\d/i.test(evangelio)
      ? evangelio.replace(/\s*\(/g, '')
      : dia.citas?.at(-1);
  const formulario = usePropio(date, mostrarPropio, ciclo, referencia);
  const sabado = new Date(date).getUTCDay() === 6 ? date : adjacent(date, -1);
  const domingo = adjacent(sabado, 1);
  const opciones =
    [0, 6].includes(new Date(date).getUTCDay()) &&
    propioDe(sabado) !== 95 &&
    !!obraDe(domingo) &&
    propioDe(sabado) !== undefined;

  const [dialog, elegir] = useState<Selector>(null);
  const [vista, setVista] = useState<Vista>(() => {
    const active = read<(Vista & { fecha: string; dia: string; plan: string }) | null>(
      'vista-misa',
      null,
    );
    if (active && active.dia === today && active.fecha === date && active.plan === plan.pf + plan.pe)
      return active;
    return {
      solo: read('solo-respuestas', false),
      ...ordinario(date, dia),
      pf: date === today ? plan.pf : '',
      pe: date === today ? plan.pe : '',
    };
  });
  const { solo, pf, pe, gloria, credo } = vista;
  const prevPlan = useRef(plan.pf + plan.pe);
  useLayoutEffect(() => {
    if (prevPlan.current !== plan.pf + plan.pe && date === today) {
      prevPlan.current = plan.pf + plan.pe;
      setVista((v) => ({ ...v, pf: plan.pf, pe: plan.pe }));
    }
  }, [plan.pf, plan.pe, date, today]);
  const propuesta = prefacios.find((x) => x.href === dia.prefacios[0]);
  const plegaria = plegarias.find((x) => x.href === pe);
  const propio = !!plegaria?.propio.length && (pf === 'propio' || (!pf && pe !== 'pe02'));
  const prefacio = propio ? undefined : (prefacios.find((x) => x.href === pf) ?? propuesta);
  const pendiente = useRef<{ id: string; fallback: string; top?: number } | null>(null);
  const cerrar = () => {
    elegir(null);
    close();
  };
  // Al cambiar de presentación se conserva el párrafo visible o, si se
  // ha ocultado, la sección más cercana que aún existe en la nueva vista.
  function cambiar(datos: Partial<Vista>, destino?: string) {
    const ref = root.current;
    const borde = (document.getElementById('barra')?.offsetHeight || 60) + 12;
    const actual = Array.from(ref?.querySelectorAll<HTMLElement>('h2[id],p[id],button[id]') || []).find(
      (x) => x.getBoundingClientRect().bottom >= borde,
    );
    const seccion = actual?.closest<HTMLElement>(
      '[data-momento],.lx[id],#aclamacion,#doxologia,#consagracion',
    );
    const ultima = Array.from(seccion?.querySelectorAll('h2[id]') || [])
      .filter((n) => actual && n.compareDocumentPosition(actual) & Node.DOCUMENT_POSITION_FOLLOWING)
      .pop();
    const grupo = ultima?.id || seccion?.id || 'ritos';
    if (!destino && scrollY < 12) {
      pendiente.current = null;
    } else
      pendiente.current = destino
        ? { id: destino, fallback: grupo }
        : { id: actual?.id || grupo, fallback: grupo, top: actual?.getBoundingClientRect().top };
    stop();
    cerrar();
    const next = { ...vista, ...datos };
    setVista(next);
    if (datos.solo !== undefined) keep('solo-respuestas', datos.solo);
  }
  useLayoutEffect(() => {
    keep('vista-misa', { ...vista, fecha: date, dia: today, plan: plan.pf + plan.pe });
    const p = pendiente.current;
    if (!p) return;
    pendiente.current = null;
    const el = document.getElementById(p.id);
    const target =
      el ??
      document.getElementById(
        solo && p.fallback === 'consagracion'
          ? 'aclamacion'
          : solo && p.fallback === 'antifona-entrada'
            ? 'ritos'
            : solo && p.fallback === 'sobre-ofrendas'
              ? 'inicio-prefacio'
              : solo && p.fallback === 'antifona-comunion'
                ? 'c05-h4'
                : p.fallback,
      );
    if (!target) return;
    if (el && p.top !== undefined) window.scrollBy(0, el.getBoundingClientRect().top - p.top);
    else scrollInto(target);
  }, [vista, date, today, plan.pf, plan.pe]);
  const mostrar = (ns: Bloque[]) => textoMisa(ns, solo);
  const conPropio = (ns: Bloque[]) => mostrar(solo ? ns : insertar(ns, formulario.datos));
  const delDia = (i: number) => (formulario.datos && !solo ? [[...partes[i]]] : []);
  const grupos = [
    [
      ['ritos', 'Inicio'],
      ...delDia(0),
      ['c02-h1', 'Saludo'],
      ['c02-h2', 'Acto penitencial'],
      ['c02-h3', 'Señor, ten piedad'],
      ['gloria', 'Gloria', gloria ? '' : 'opcional'],
      ['colecta', 'Oración colecta'],
    ],
    [
      ...(daily?.lecturas.map((x, i) => ['l-' + date + '-' + i, x.tipo]) ?? [['lecturas', 'Lecturas']]),
      ['homilia', 'Homilía'],
      ['credo', 'Credo', credo ? '' : 'opcional'],
      ['fieles', 'Oración de los fieles'],
    ],
    [
      ['ofertorio', 'Presentación de los dones'],
      ...delDia(2),
      ['inicio-prefacio', 'Prefacio'],
      ['santo', 'Santo'],
      ['plegaria', 'Plegaria eucarística'],
      [solo ? 'aclamacion' : 'consagracion', solo ? 'Aclamación' : 'Consagración'],
      ['doxologia', 'Doxología'],
    ],
    [
      ['padrenuestro', 'Padre nuestro'],
      ['c05-h2', 'Rito de la paz'],
      ['c05-h3', 'Cordero de Dios'],
      ['c05-h4', 'Comunión'],
      ...delDia(3),
      ['c05-h5', 'Después de la comunión'],
    ],
    [['conclusion', 'Rito de conclusión']],
  ];
  function ir(id: string) {
    if (
      solo &&
      formulario.datos &&
      partes.some(([clave]) => clave === id) &&
      !document.getElementById(id)
    ) {
      cambiar({ solo: false }, id);
      return;
    }
    if (id === 'gloria' && !gloria) {
      cambiar({ gloria: true }, id);
      return;
    }
    if (id === 'credo' && !credo) {
      cambiar({ credo: true }, id);
      return;
    }
    const dest = id === 'consagracion' && solo ? 'aclamacion' : id;
    const elemento =
      document.getElementById(dest) ||
      (id === 'consagracion' ? document.getElementById('plegaria') : null);
    cerrar();
    stop();
    if (elemento) scrollInto(elemento, true);
  }
  const titulo = (n: string, t: string) => (
    <div className="parte-guia">
      <span>{n}</span>
      {t}
    </div>
  );
  const opcion = (id: 'gloria' | 'credo', texto: string, activo: boolean, nodos: Bloque[]) => (
    <section id={id} data-momento="" className="plegable">
      <button className="opcional" aria-expanded={activo} onClick={() => cambiar({ [id]: !activo }, id)}>
        {activo ? 'Ocultar' : 'Mostrar'} {texto}
        <Icon name="chevron-down" />
      </button>
      {activo && mostrar(nodos)}
    </section>
  );
  const cuerpo = plegaria?.cuerpo ?? tramo(mesa, 'c04-h3');
  const cons = cuerpo.findIndex((x) => clase(x, 'cons') || x[1].id === 'c04-h3');
  const acl = cuerpo.findIndex((x) => clase(x, 'vr') && !clase(x, 'pueblo'));
  const dox = cuerpo.findIndex((x) => clase(x, 'it') || x[1].id === 'c04-h4');
  const boton = (tipo: Selector, nombre: string, nota: string) => (
    <button className="eleccion-guia" onClick={() => elegir(tipo)}>
      <span>
        <small>{nota}</small>
        {nombre}
      </span>
      <Icon name="chevron-down" />
    </button>
  );
  if (dia.sinMisa)
    return (
      <div className="ph">
        <h1>{dia.titulo}</h1>
        <p>Hoy no se celebra la Misa.</p>
        <a className="btn" href={'#lecturas/' + date}>
          Ir a las lecturas
        </a>
      </div>
    );
  return (
    <ConservarLectura propio={formulario.datos} lecturas={daily} error={formulario.error}>
      <div ref={root} className={'guia-misa' + (solo ? ' respuestas' : '')}>
        <Seguimiento
          root={root}
          fecha={date}
          solo={solo}
          alternar={(solo) => cambiar({ solo })}
          entradas={grupos}
          ir={ir}
          abierto={openIndex}
          abrir={open}
          cerrar={cerrar}
          mandos={mandos}
        />
        <header className="ph" id="cabecera-propio">
          <div className="kk">{formatDate(date)}</div>
          <h1>{(formulario.fuente && tituloPropio(date)) || dia.titulo}</h1>
        </header>
        {formulario.fuente && (
          <div className="selector-propio">
            {opciones && (
              <div className="dias-propio" role="group" aria-label="Celebración">
                {[
                  [sabado, 'Sábado'],
                  [domingo, 'Domingo'],
                ].map(([d, n]) => (
                  <button
                    key={d}
                    aria-pressed={date === d}
                    onClick={() => {
                      if (date !== d) go('guia/' + d + '--cabecera-propio');
                    }}
                  >
                    {n} {Number(d.slice(8))}
                  </button>
                ))}
              </div>
            )}
            {opciones && date === sabado && !dia.rango && (
              <div className="nota-propio">Por la tarde se celebra la misa del domingo.</div>
            )}
            {numero === 392 && <p className="nota-propio">Primer formulario de difuntos.</p>}
            {numero === 368 && (
              <p className="nota-propio">Formulario para celebrar las Témporas en un solo día.</p>
            )}
            <AvisoPropio form={formulario} />
            {obra && (
              <a className="abc-cruce" href={'#celebracion/' + ciclo + '-' + obra.id}>
                {obra.lecturas.IV ? 'Leccionario IV' : 'Ciclo ' + ciclo} · Ver celebración ›
              </a>
            )}
            {numero === 32 && (
              <a className="abc-cruce" href={'#ciclos/' + ciclo}>
                Otras misas de Navidad ›
              </a>
            )}
          </div>
        )}
        <section id="ritos" data-momento="">
          {titulo('01', 'Ritos iniciales')}
          {conPropio(tramo(ritos, undefined, 'c02-h4'))}
        </section>
        {opcion('gloria', 'el Gloria', gloria, tramo(ritos, 'c02-h4', 'c02-h5'))}
        <section id="colecta" data-momento="">
          {conPropio(tramo(ritos, 'c02-h5'))}
        </section>
        <section id="lecturas" data-momento="">
          {titulo('02', 'Liturgia de la Palabra')}
          {daily ? (
            <Proclamacion dia={daily} fecha={date} solo={solo} />
          ) : obra ? (
            <Documento obra={obra} ciclo={ciclo} solo={solo} />
          ) : (
            <>
              <div className="pendiente">
                <p>{loading ? 'Buscando las lecturas…' : 'No hay textos guardados para este día.'}</p>
                {!!dia.citas?.length && <p>{dia.citas.join(' · ')}</p>}
                <button onClick={refresh} disabled={loading}>
                  <Icon name="refresh-cw" />
                  Actualizar lecturas
                </button>
              </div>
              {mostrar(tramo(palabra, undefined, 'c03-h2'))}
              {(dia.citas?.length === 4 || ordinario(date, dia).credo) &&
                mostrar(tramo(palabra, 'c03-h2', 'c03-h3'))}
              {mostrar(tramo(palabra, 'c03-h3', 'c03-h4'))}
            </>
          )}
        </section>
        <section id="homilia" data-momento="">
          {mostrar(tramo(palabra, 'c03-h4', 'c03-h5'))}
        </section>
        {opcion('credo', 'el Credo', credo, tramo(palabra, 'c03-h5', 'c03-h6'))}
        <section id="fieles" data-momento="">
          {mostrar(tramo(palabra, 'c03-h6'))}
        </section>
        <section id="ofertorio" data-momento="">
          {titulo('03', 'Liturgia eucarística')}
          {conPropio(tramo(mesa, undefined, 'c04-h2'))}
        </section>
        <section id="inicio-prefacio" data-momento="">
          {mostrar(tramo(mesa, 'c04-h2', 't-c04-21'))}
          <h2 className="es-prefacio">Prefacio</h2>
          {mostrar(tramo(mesa, 't-c04-21', 'l05-prefacio'))}
        </section>
        <section id="prefacio" data-momento="">
          {boton(
            'prefacio',
            propio ? 'Prefacio propio · ' + plegaria?.label : prefacio?.label || 'Elegir prefacio',
            propio || pf ? 'Prefacio elegido' : 'Prefacio sugerido',
          )}
          {!solo && mostrar(propio ? plegaria!.propio : (prefacio?.parrafos ?? []))}
        </section>
        <section id="santo" data-momento="">
          <h2>Santo</h2>
          {mostrar(tramo(mesa, 'l05-santo', 'l05-pe'))}
        </section>
        <section id="plegaria" data-momento="">
          {boton('plegaria', plegaria?.label || 'Elegir la plegaria', 'Después del Santo')}
          {mostrar(cuerpo.slice(0, cons))}
          <div id="consagracion">{!solo && mostrar(cuerpo.slice(cons, acl))}</div>
          <div id="aclamacion">
            {solo && <h2>Aclamación</h2>}
            {mostrar(cuerpo.slice(acl, dox))}
          </div>
          <div id="doxologia">{mostrar(cuerpo.slice(dox))}</div>
        </section>
        <section id="padrenuestro" data-momento="">
          {titulo('04', 'Rito de la Comunión')}
          {conPropio(comunion)}
        </section>
        <section id="conclusion" data-momento="">
          {titulo('05', 'Rito de conclusión')}
          {mostrar(final)}
        </section>
        <button
          className="iniciar-guia terminar"
          onClick={() => {
            root.current?.closest('.pg')?.setAttribute('data-final', 'true');
            keep('punto-misa', null);
            keep('vista-misa', null);
            keep('momento', null);
            go('index');
          }}
        >
          <Icon name="check" />
          Terminar la Misa
        </button>
        <a className="dar-gracias" href="#c07">
          Para dar gracias <Icon name="chevron-right" />
        </a>
        {formulario.fuente && (
          <footer className="fuente-propio">
            <a href={enlacePropio(formulario.fuente)} target="_blank" rel="noreferrer">
              {numero === 309
                ? 'Propio de la misa · CEE, pág. 384'
                : 'Propio de la misa · Textos para la Liturgia'}
            </a>
            {formulario.fuente.comun && (
              <a href={enlacePropio(formulario.fuente.comun)} target="_blank" rel="noreferrer">
                Antífonas del Común
              </a>
            )}
            {formulario.fuente.feria && (
              <a
                href={enlacePropio(formularios[formulario.fuente.feria])}
                target="_blank"
                rel="noreferrer"
              >
                Ofrendas y poscomunión de la feria
              </a>
            )}
            <span>Misal Romano · © Conferencia Episcopal Española</span>
          </footer>
        )}
        {dialog &&
          createPortal(
            <Dialogo name={dialog === 'plegaria' ? 'elegirPE' : 'elegirPF'} close={cerrar}>
              {dialog === 'prefacio' ? (
                <>
                  {!!plegaria?.propio.length && (
                    <button
                      className="indice-link"
                      onClick={() => cambiar({ pf: 'propio' }, 'prefacio')}
                    >
                      Propio de {plegaria.label}
                    </button>
                  )}
                  <BuscadorPrefacios
                    seleccion={pf || prefacio?.href}
                    elegir={(pf) => cambiar({ pf }, 'prefacio')}
                  />
                </>
              ) : (
                <div className="lista-pf">
                  <button onClick={() => cambiar({ pe: '', pf: pf === 'propio' ? '' : pf }, 'plegaria')}>
                    Seguir con las respuestas comunes
                  </button>
                  {plegarias.map((x) => (
                    <button
                      key={x.href}
                      onClick={() => cambiar({ pe: x.href, pf: pf === 'propio' ? '' : pf }, 'plegaria')}
                      aria-pressed={pe === x.href}
                    >
                      <span>
                        {x.label}
                        <small>{pista(x.cuerpo[0])}</small>
                      </span>
                      <Icon name={pe === x.href ? 'check' : 'chevron-right'} />
                    </button>
                  ))}
                </div>
              )}
            </Dialogo>,
            document.body,
          )}
      </div>
    </ConservarLectura>
  );
}
