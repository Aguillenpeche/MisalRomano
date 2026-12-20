import './borde-ios.js';
import './lectura/gestos.js';
import './misal.css';
import './movil.css';
import './react.css';
import './copias.css';
import './guiada.css';
import './color-app.css';
import './propio.css';
import './ciclos.css';
import './estado-cee.css';
import { Ciclos, Celebracion } from './ui/Ciclos';
import { cicloDe, obraDe } from './ciclos';
import { Guiada } from './ui/Guiada';
import { referido } from './guia';
import { lugarEnOrdinario } from './insertar';
import { Copias } from './Copias.jsx';
import { copiasMisal } from './copiasMisal.js';
import { colores, fondoEfectivo, fondoGuardado } from './fondo';
import { Presencia } from './transiciones';
import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  read,
  keep,
  defaults,
  prefix,
  audio,
  type Plan,
  type Prefs,
  type Position,
  type DialogName,
} from './modelo';
import { formatDate, now } from './lectura/utilidades.js';
import { preferred, useDays } from './dias';
import { diaLiturgico } from './calendario';
import { useNavigation } from './navegacion';
import { Ajustes, Cabecera, Navegacion } from './ui/barras';
import { Capitulo, Lecturas, Portada } from './ui/paginas';
import { Button, LinkRow } from './ui/elementos';
import { Mes } from './ui/Mes';
import { Preparar, Buscar, Indice, Marcadores, Dialogo } from './ui/dialogos';
import { useVoice, Reproductor, VozAvanzada } from './ui/voz';
import { Instalar, useInstall } from './ui/instalar';
import { Version } from './ui/Version';

function useKeepAwake(active: boolean) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined,
      pending = false,
      cancelled = false;
    const request = async () => {
      if (document.hidden || pending || (lock && !lock.released)) return;
      pending = true;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (cancelled) void lock.release();
      } catch {
        /* El ahorro de batería puede impedir mantener la pantalla encendida. */
      } finally {
        pending = false;
      }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      cancelled = true;
      void lock?.release();
      document.removeEventListener('visibilitychange', request);
    };
  }, [active]);
}

// Sigue en directo el modo claro u oscuro del iPhone, también con la app abierta.
function useOscuro() {
  const consulta = window.matchMedia?.('(prefers-color-scheme: dark)');
  const [oscuro, setOscuro] = useState(() => Boolean(consulta?.matches));
  useLayoutEffect(() => {
    if (!consulta) return;
    const cambio = () => setOscuro(consulta.matches);
    consulta.addEventListener('change', cambio);
    // Recoger también un cambio producido entre el primer render y la suscripción.
    cambio();
    return () => consulta.removeEventListener('change', cambio);
  }, [consulta]);
  return oscuro;
}

const guardados = read<Partial<Prefs>>('ajustes', {});
const theme = guardados.theme === undefined ? defaults.theme : fondoGuardado(guardados.theme);
if (guardados.theme && guardados.theme !== theme) keep('ajustes', { ...guardados, theme });

function App() {
  const [dialog, setDialog] = useState<DialogName | null>(() =>
    new URLSearchParams(location.search).get('actualizar') === '1' ? 'version' : null,
  );
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('actualizar') === '1') {
      url.searchParams.delete('actualizar');
      history.replaceState(history.state, '', url.href);
    }
  }, []);
  const [panel, setPanel] = useState(false);
  const [simpleFocus, setFocus] = useState(false);
  const [message, setMessage] = useState('');
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...defaults, ...guardados, theme }));
  const [marks, setMarks] = useState<Position[]>(() => read('marcas', []));
  const timeout = useRef(0);
  const notify = useCallback((text: string) => {
    clearTimeout(timeout.current);
    setMessage(text);
    if (text) timeout.current = window.setTimeout(() => setMessage(''), 3200);
  }, []);
  const { today, days, loading, refresh, estadoCEE } = useDays(notify, prefs.mostrarPropio);
  const [prepared, setPrepared] = useState<Plan>(() =>
    read('preparacion', { day: today, pf: '', pe: '' }),
  );
  const plan = prepared.day === today ? prepared : { day: today, pf: '', pe: '' };
  const voice = useVoice(prefs, notify, () => {
    setPanel(false);
    setDialog('screen');
  });
  const app = useInstall(voice.player.busy);
  function open(name: DialogName | null) {
    voice.player.stopPreview();
    setPanel(false);
    setDialog(name);
    notify('');
  }
  const close = () => open(null);
  const nav = useNavigation(today, days, prefs.source, () => {
    close();
    voice.player.stop();
  });
  const [copias] = useState(() =>
    copiasMisal(
      prefix,
      defaults,
      now,
      (d: { ajustes: Prefs; marcas: Position[]; preparacion: Plan; ultima: Position | null }) => {
        voice.player.stop();
        setPrefs(d.ajustes);
        setMarks(d.marcas);
        setPrepared(d.preparacion);
        nav.last.current = d.ultima;
      },
    ),
  );
  useEffect(() => {
    const limpiar = copias.iniciar();
    window.addEventListener('misal-guardado', copias.automatica);
    return () => {
      limpiar();
      window.removeEventListener('misal-guardado', copias.automatica);
    };
  }, [copias]);
  const { key, day, route, reading } = nav.current;
  const rito = key === 'guia' ? obraDe(day) : undefined;
  const especial = rito && (rito.n === 93 || rito.n === 95) ? rito : undefined;
  const guided = key === 'guia' && !especial;
  const focus = guided || (simpleFocus && key !== 'index');
  useLayoutEffect(() => {
    if (key === 'index' || guided) setFocus(false);
  }, [key]);
  const daily = preferred(days, day, prefs.source);
  // Manda el calendario de la Conferencia Episcopal Española; sin él, el título que traen
  // las lecturas y, si tampoco lo hay, el del calendario calculado.
  const liturgia = diaLiturgico(day);
  const subtitle =
    liturgia.fuente === 'cee'
      ? liturgia.titulo
      : preferred(days, day, prefs.source)?.titulo || liturgia.titulo;
  const position = dialog === 'more' && reading ? nav.point() : null;
  const saved = marks.some((item) => item.href === position?.href);
  const anchor = useRef<{ node: HTMLElement; top: number } | null>(null);
  useKeepAwake(focus);
  const oscuro = useOscuro();
  const fondo = fondoEfectivo(prefs.theme, oscuro);
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const id of Object.keys(colores)) root.classList.toggle(id, fondo === id);
    root.classList.toggle('just', prefs.align === 'justify');
    root.classList.toggle('misa', focus);
    root.style.setProperty('--fs', String(prefs.scale));
    root.style.setProperty('--tlh', String(prefs.line));
    document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = colores[fondo];
    document.querySelector<HTMLMetaElement>('meta[name=color-scheme]')!.content =
      fondo === 'noche' ? 'dark' : 'light';
    if (anchor.current?.node.isConnected)
      window.scrollBy(0, anchor.current.node.getBoundingClientRect().top - anchor.current.top);
    anchor.current = null;
  }, [prefs, focus, fondo]);
  useEffect(() => {
    const click = (e: PointerEvent) => {
      if (e.target instanceof Element && !e.target.closest('#ajustes,.aa')) setPanel(false);
    };
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !dialog) {
        if (panel) setPanel(false);
        else if (voice.player.active()) voice.player.stop();
        else setFocus(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open('search');
      }
    };
    document.addEventListener('pointerdown', click);
    document.addEventListener('keydown', handle);
    return () => {
      document.removeEventListener('pointerdown', click);
      document.removeEventListener('keydown', handle);
    };
  }, [dialog, panel, voice.player]);
  function change(values: Partial<Prefs>) {
    const node = reading && nav.top();
    if (node) {
      const id = guided && values.mostrarPropio === false ? lugarEnOrdinario(node.id) : node.id;
      const destino = id === node.id ? node : document.getElementById(id);
      const top =
        node === destino
          ? node.getBoundingClientRect().top
          : (document.getElementById('barra')?.offsetHeight ?? 60) + 18;
      if (destino) anchor.current = { node: destino, top };
    }
    if (
      'voice' in values ||
      'source' in values ||
      'rate' in values ||
      (guided && 'mostrarPropio' in values)
    )
      voice.player.stop();
    const settings = { ...prefs, ...values };
    setPrefs(settings);
    if (!keep('ajustes', settings)) notify('No se pudieron guardar los ajustes.');
  }
  function savePlan(value: Plan, begin: boolean) {
    setPrepared(value);
    close();
    const stored = keep('preparacion', value);
    if (begin) {
      nav.go(referido(today));
    }
    if (!stored) notify('Sin espacio para guardar la preparación.');
    else if (!begin) notify('Accesos guardados para hoy.');
  }
  function store(items: Position[]) {
    setMarks(items);
    return keep('marcas', items);
  }
  function toggleMark() {
    if (!position) return;
    close();
    const ok = store(
      saved ? marks.filter((item) => item.href !== position.href) : [position, ...marks],
    );
    notify(
      !ok ? 'No se ha podido guardar el cambio.' : saved ? 'Marcador eliminado' : 'Marcador guardado',
    );
  }
  const toggleFocus = () => {
    if (!focus && !liturgia.sinMisa && /^(c0[2-6]|lecturas)$/.test(key)) {
      const punto = nav.top();
      const destino = key === 'lecturas' ? punto?.closest('.lx')?.id || 'lecturas' : punto?.id;
      const secciones: Record<string, string> = {
        c02: 'ritos',
        c03: 'lecturas',
        c04: 'ofertorio',
        c05: 'padrenuestro',
        c06: 'conclusion',
      };
      const id =
        destino && key === 'c03' && /^c03-h[123]$|^t-c03-([0-9]|1[0-9]|2[0-7])$/.test(destino)
          ? 'lecturas'
          : destino;
      nav.go(referido(day, id || secciones[key]));
      return;
    }
    setFocus(!focus);
    notify(
      focus
        ? 'Modo «En Misa» desactivado.'
        : navigator.wakeLock
          ? 'Modo «En Misa» activado.'
          : 'Modo «En Misa» activado. La pantalla puede bloquearse.',
    );
  };
  function listen(id?: string) {
    if (voice.player.active() && !id) voice.player.pause();
    else voice.player.play(id);
  }
  const reload = (fecha = day) => {
    notify('');
    void refresh(true, fecha, prefs.source);
  };
  function buscarVersion() {
    open('version');
  }
  function menu() {
    return (
      <>
        <Button action={() => open('search')} icon="search">
          Buscar en el misal
        </Button>
        {reading && (
          <Button action={toggleMark} icon={saved ? 'bookmark-check' : 'bookmark'}>
            {saved ? 'Quitar marcador' : 'Guardar marcador'}
          </Button>
        )}
        {!reading && nav.last.current && (
          <LinkRow to={nav.last.current.href}>Continuar en {nav.last.current.label}</LinkRow>
        )}
        <Button action={() => open('saved')} icon="bookmark">
          Marcadores
        </Button>
        <Button action={() => open(guided ? 'momentos' : 'jump')} icon="list">
          Índice de la Misa
        </Button>
        {reading && audio && (key !== 'lecturas' || daily) && (
          <Button
            action={() => {
              close();
              voice.player.play('');
            }}
            icon="volume-2"
          >
            {voice.player.active() ? 'Detener la lectura' : 'Escuchar desde aquí'}
          </Button>
        )}
        <Button action={() => open('calendar')} icon="calendar-days">
          Calendario litúrgico
        </Button>
        <Button action={() => open('plan')} icon="book-marked">
          Preparar la Misa
        </Button>
        <Button action={() => open('copias')} icon="clock-3" style="indice-link abrir-copias">
          Copias de seguridad
        </Button>
        <Button action={() => open('install')} icon="download">
          Instalación y uso sin conexión
        </Button>
        <Button action={buscarVersion} icon="refresh-cw">
          Buscar actualizaciones
        </Button>
      </>
    );
  }
  function content() {
    switch (dialog) {
      case 'version':
        return <Version comprobar={app.buscar} cerrar={close} />;
      case 'more':
        return menu();
      case 'copias':
        return (
          <Copias
            servicio={copias}
            contenido="Cada día que uses el Misal, la copia se actualizará al guardar marcadores, ajustes, la preparación de la Misa o la última posición de lectura."
          />
        );
      case 'saved':
        return (
          <Marcadores
            items={marks}
            last={nav.last.current}
            remove={(href) => store(marks.filter((item) => item.href !== href))}
          />
        );
      case 'jump':
        return <Indice plan={plan} title={nav.title} open={open} />;
      case 'calendar':
        return (
          <Mes
            mostrarPropio={prefs.mostrarPropio}
            estadoCEE={estadoCEE}
            current={day}
            today={today}
            days={days}
            source={prefs.source}
            go={nav.go}
            refresh={(fecha) => refresh(true, fecha, prefs.source, true)}
            loading={loading}
          />
        );
      case 'plan':
        return <Preparar subtitle={diaLiturgico(today).titulo} plan={plan} save={savePlan} />;
      case 'advanced':
        return <VozAvanzada prefs={prefs} change={change} voice={voice} close={close} />;
      case 'search':
        return <Buscar day={daily} date={day} />;
      case 'screen':
        return (
          <>
            <p className="lead">
              Desliza dos dedos hacia abajo desde el borde superior de la pantalla.
            </p>
            <article className="texto-voz" lang="es-ES">
              {voice.screen.paragraphs.map((t, i) => (
                <p key={i}>{t}</p>
              ))}
            </article>
            {voice.screen.sample && (
              <Button style="btn full" icon="chevron-left" action={() => open('advanced')}>
                Volver a los ajustes
              </Button>
            )}
          </>
        );
      case 'install':
        return <Instalar app={app} latest={Object.keys(days).sort().at(-1)} close={close} />;
    }
  }
  return (
    <div onClick={nav.follow}>
      <a className="skip" href="#contenido">
        Ir al contenido
      </a>
      <Cabecera
        title={nav.title}
        back={nav.back}
        open={open}
        panel={panel}
        toggle={() => setPanel(!panel)}
      />
      <Presencia>
        {panel && (
          <Ajustes
            buscarVersion={buscarVersion}
            prefs={prefs}
            change={change}
            advanced={() => open('advanced')}
            calendario={() => open('calendar')}
          />
        )}
      </Presencia>
      <main id="contenido" tabIndex={-1}>
        <section
          key={['lecturas', 'c03', 'guia'].includes(key) ? key + day : key}
          id={'p-' + key}
          data-key={key}
          className={'pg on ' + (key === 'index' ? 'home' : reading ? 'chapter' : '')}
        >
          {key === 'index' ? (
            <Portada
              hasta={estadoCEE.hasta}
              mostrarPropio={prefs.mostrarPropio}
              today={today}
              subtitle={subtitle}
              liturgia={liturgia}
              open={open}
              installed={app.installed}
              last={nav.last.current}
            />
          ) : key === 'ciclos' ? (
            <Ciclos today={today} ancla={nav.current.anchor} go={nav.go} />
          ) : key === 'celebracion' || especial ? (
            <Celebracion
              activo={prefs.mostrarPropio}
              ancla={especial ? cicloDe(day) + '-' + especial.id : nav.current.anchor}
              go={nav.go}
            />
          ) : guided ? (
            <Guiada
              mostrarPropio={prefs.mostrarPropio}
              date={day}
              today={today}
              liturgia={liturgia}
              daily={daily}
              plan={plan}
              loading={loading}
              refresh={() => reload()}
              go={nav.go}
              stop={() => voice.player.stop()}
              openIndex={dialog === 'momentos'}
              open={() => open('momentos')}
              close={close}
            />
          ) : key === 'lecturas' ? (
            <Lecturas
              date={day}
              today={today}
              day={daily}
              loading={loading}
              source={prefs.source}
              mcd={daily ? days[day]?.mcd === daily : prefs.source === 'mcd'}
              calendar={() => open('calendar')}
              go={nav.go}
              listen={listen}
              playback={voice.playback}
              refresh={reload}
            />
          ) : (
            <Capitulo
              id={key}
              fecha={day !== today ? day : undefined}
              plan={plan}
              subtitle={subtitle || formatDate(today)}
              liturgia={liturgia}
            />
          )}
        </section>
      </main>
      {!guided && (
        <Navegacion
          day={day !== today && key === 'c03' ? day : undefined}
          home={key === 'index'}
          current={route.cur}
          focus={focus}
          toggle={toggleFocus}
        />
      )}
      <Reproductor voice={voice} />
      <div className="emaviso" role="status" aria-live="polite" id="aviso">
        {dialog !== 'calendar' && message}
      </div>
      <Presencia>
        {dialog && dialog !== 'momentos' && (
          <Dialogo name={dialog} close={close}>
            {content()}
          </Dialogo>
        )}
      </Presencia>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
