import { useState } from 'react';
import { prefix } from '../modelo';
import { version } from '../../package.json';
import { Indicador } from '../transiciones';
import type { DialogName, Prefs } from '../modelo';
import { clamp } from '../lectura/utilidades.js';
import { Icon } from './elementos';

type HeaderProps = {
  title: string;
  back: string[] | null;
  panel: boolean;
  toggle: () => void;
  open: (name: DialogName) => void;
};
export function Cabecera({ title, back, panel, toggle, open }: HeaderProps) {
  return (
    <header id="barra" className="bar">
      <a className="marca" href="#index" aria-label="Misal Romano, portada">
        <svg
          viewBox="20 5 60 88"
          width="25"
          height="36"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="50" cy="20" r="11" fill="var(--accent)" stroke="none" />
          <path d="M27 38H73C73 58 63 66 50 66S27 58 27 38Z" strokeWidth="8" />
          <path d="M50 66v16m-14 4h28" strokeWidth="8" />
        </svg>
        <span>
          Misal <strong>Romano</strong>
        </span>
      </a>
      {back && (
        <a className="back" href={'#' + back[0]}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span>{back[1]}</span>
        </a>
      )}
      <span className="bt">{title}</span>
      <div className="acciones">
        <button
          className="opciones"
          onClick={() => open('more')}
          aria-label="Más opciones y búsqueda"
          aria-haspopup="dialog"
        >
          <Icon name="ellipsis" />
        </button>
        <button
          className="aa"
          onClick={toggle}
          aria-expanded={panel}
          aria-controls="ajustes"
          aria-label="Ajustes de lectura"
        >
          <span>Aa</span>
        </button>
      </div>
    </header>
  );
}
// Solo afecta a este icono del iPhone o iPad. No forma parte de las copias de lectura.
function LogoAlAbrir() {
  const html = document.documentElement;
  const [mostrar, cambiar] = useState(html.dataset.inicioIos !== 'directo');
  const [error, indicarError] = useState(false);
  if (!html.dataset.inicioIos) return null;
  function alternar() {
    try {
      if (mostrar) localStorage.setItem(prefix + 'sin-logo-extra', '1');
      else localStorage.removeItem(prefix + 'sin-logo-extra');
      html.dataset.inicioIos = mostrar ? 'directo' : 'logo';
      cambiar(!mostrar);
      indicarError(false);
    } catch { indicarError(true); }
  }
  return (
    <button className="interruptor-propio" type="button" role="switch" aria-checked={mostrar}
      aria-labelledby="nombre-logo" aria-describedby="ayuda-logo" onClick={alternar}>
      <span>
        <span id="nombre-logo">Logotipo al abrir</span>
        <small id="ayuda-logo" aria-live="polite">
          {error ? 'No se ha podido guardar el cambio.' : mostrar
            ? 'Desactívalo si ves el cáliz dos veces.' : 'El Misal se abrirá directamente.'}
        </small>
      </span>
      <span className="pista-propio" aria-hidden="true" />
    </button>
  );
}

export type Change = (values: Partial<Prefs>) => void;
export function Ajustes({
  prefs,
  change,
  advanced,
  calendario,
  buscarVersion,
}: {
  prefs: Prefs;
  change: Change;
  advanced: () => void;
  calendario: () => void;
  buscarVersion: () => void;
}) {
  const button = (
    label: string,
    on: boolean,
    values: Partial<Prefs>,
    attrs: Record<string, string | number> = {},
  ) => (
    <button
      key={label}
      {...attrs}
      onClick={() => change(values)}
      aria-pressed={on}
      className={on ? 'on' : ''}
    >
      {'data-f' in attrs ? 'A' : label}
    </button>
  );
  return (
    <div id="ajustes" className="panel" role="group" aria-label="Ajustes de lectura">
      <p>Tamaño de letra</p>
      <div className="row">
        {[-1, 0, 1].map((n) => {
          const label = ['Letra más pequeña', 'Tamaño normal', 'Letra más grande'][n + 1];
          return button(
            label,
            Math.sign(prefs.scale - 1) === n,
            { scale: n ? clamp(Math.round(100 * prefs.scale + n * 8) / 100, 0.88, 1.56) : 1 },
            { 'data-f': n, 'aria-label': label },
          );
        })}
      </div>
      <p>Fondo</p>
      <div className="row">
        {button(
          'Auto',
          prefs.theme === 'auto',
          { theme: 'auto' },
          {
            'aria-label': 'Automático: claro u oscuro según el iPhone',
            title: 'Claro u oscuro según el iPhone',
          },
        )}
        {button('Blanco', prefs.theme === 'blanco', { theme: 'blanco' })}
        {button('Claro', prefs.theme === 'claro', { theme: 'claro' })}
        {button('Noche', prefs.theme === 'noche', { theme: 'noche' })}
      </div>
      <LogoAlAbrir />
      <p>Lecturas</p>
      <div className="row">
        {button('Misa de cada día', prefs.source === 'mcd', { source: 'mcd' }, { 'data-lf': 'mcd' })}
        {button('Ciudad Redonda', prefs.source === 'cr', { source: 'cr' }, { 'data-lf': 'cr' })}
      </div>
      <button
        type="button"
        className="interruptor-propio"
        role="switch"
        aria-checked={prefs.mostrarPropio}
        aria-labelledby="nombre-propio"
        aria-describedby="ayuda-propio"
        onClick={() => change({ mostrarPropio: !prefs.mostrarPropio })}
      >
        <span>
          <span id="nombre-propio">Propio de la misa</span>
          <small id="ayuda-propio">Antífonas y oraciones del día</small>
        </span>
        <span className="pista-propio" aria-hidden="true" />
      </button>
      <p>Texto</p>
      <div className="row">
        {button('Justificado', prefs.align === 'justify', { align: 'justify' })}
        {button('A la izquierda', prefs.align === 'left', { align: 'left' })}
      </div>
      <button
        type="button"
        className="avanzado abre-calendario"
        onClick={calendario}
        aria-haspopup="dialog"
      >
        Calendario litúrgico <span aria-hidden="true">›</span>
      </button>
      <button className="avanzado" onClick={advanced}>
        Interlineado y voz <span aria-hidden="true">›</span>
      </button>
      <button
        type="button"
        className="avanzado buscar-version"
        onClick={buscarVersion}
        aria-haspopup="dialog"
      >
        Buscar actualizaciones <span aria-hidden="true">›</span>
      </button>
      <small className="version-app">
        Versión {version}
        {import.meta.env.VITE_PREVIA === '1' ? ' · Prueba privada' : ''}
      </small>
    </div>
  );
}
const tabs = [
  ['index', 'Misa', 'M12 3v18M7.5 8h9M5 21h14'],
  [
    'lecturas',
    'Lecturas',
    'M4 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4zM20 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z',
  ],
  [
    'prefacios',
    'Prefacios',
    'M12 21c4.5-3 7-6.3 7-10a7 7 0 0 0-14 0c0 3.7 2.5 7 7 10zM12 7.5v6M9 10.5h6',
  ],
  [
    'plegarias',
    'Plegarias',
    'M12 3c-3 0-5 2-5 4.5h10C17 5 15 3 12 3zM7 7.5l1.6 9.5h6.8L17 7.5M9.5 21h5M12 17v4',
  ],
];
export function Navegacion({
  current,
  day,
  focus,
  home,
  toggle,
}: {
  current: string;
  day?: string;
  focus: boolean;
  home: boolean;
  toggle: () => void;
}) {
  return (
    <>
      <nav className="tabs" aria-label="Secciones">
        {tabs.map(([href, t, d]) => (
          <a
            href={'#' + href + (href === 'lecturas' && day ? '/' + day : '')}
            className={current === href ? 'on' : ''}
            aria-current={current === href ? 'page' : undefined}
            key={href}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={d} />
            </svg>
            <span>{t}</span>
          </a>
        ))}
        <Indicador active={current} focus={focus} />
      </nav>
      <div className="modo">
        <button
          className="enmisa"
          id="focus"
          onClick={toggle}
          aria-pressed={focus}
          hidden={home && !focus}
          aria-label={focus ? 'Salir del modo En Misa' : 'En Misa'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3c1.6 2.2 2.4 3.8 2.4 5a2.4 2.4 0 0 1-4.8 0c0-1.2.8-2.8 2.4-5zM9.5 12h5v9h-5zM7 21h10" />
          </svg>
          <span>
            En Misa<small hidden={!focus}> · Salir</small>
          </span>
        </button>
      </div>
    </>
  );
}
