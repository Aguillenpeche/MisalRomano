import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Icon } from './elementos';

type Row = {
  title: string;
  detail: string;
  current?: boolean;
} & ({ href: string } | { action: () => void; busy: boolean });

// Las lecturas conservan sus enlaces y las copias se revisan dentro del diálogo.
export function OpcionCalendario(props: Row) {
  const row = (
    <>
      <span>
        {props.title}
        <small>{props.detail}</small>
      </span>
      <Icon name="chevron-right" />
    </>
  );
  const current = props.current ? 'date' : undefined;
  return 'href' in props ? (
    <a className="day-option" aria-current={current} href={props.href}>
      {row}
    </a>
  ) : (
    <button
      className="day-option"
      aria-current={current}
      type="button"
      disabled={props.busy}
      onClick={props.action}
    >
      {row}
    </button>
  );
}

type CalendarProps = {
  current: string;
  label: string;
  go: (date: string) => void;
  refresh: () => void;
  refreshLabel: string;
  refreshing?: boolean;
  busy?: boolean;
  message?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function Calendario({
  current,
  label,
  go,
  refresh,
  refreshLabel,
  refreshing = false,
  busy = false,
  message,
  children,
  footer,
}: CalendarProps) {
  const [picked, setPicked] = useState(current);
  const list = useRef<HTMLDivElement>(null);
  const endPosition = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    // Si llegan más fechas, conserva el final salvo que el lector se haya desplazado.
    if (refreshing) {
      endPosition.current =
        el.scrollTop > 0 && el.scrollHeight - el.clientHeight - el.scrollTop < 2 ? el.scrollTop : null;
    } else if (el.scrollTop === endPosition.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [refreshing]);
  useLayoutEffect(() => {
    setPicked(current);
    if (list.current) list.current.scrollTop = 0;
  }, [current, label]);
  useLayoutEffect(() => {
    if (message && list.current) list.current.scrollTop = 0;
  }, [message]);
  function update(e: MouseEvent<HTMLButtonElement>) {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      e.currentTarget
        .querySelector('svg')
        ?.animate?.([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], {
          duration: 480,
          easing: 'cubic-bezier(.22,.75,.22,1)',
        });
    }
    refresh();
  }
  return (
    <>
      <form
        id="calendario-form"
        onSubmit={(e) => {
          e.preventDefault();
          go(picked);
        }}
      >
        <label htmlFor="pickday">Ir a una fecha</label>
        <div className="selector-dia">
          <div className="campo-fecha">
            <input
              type="date"
              id="pickday"
              disabled={busy}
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
          <button type="submit" disabled={busy}>
            Ir
          </button>
        </div>
      </form>
      <div ref={list} className="dias-calendario" role="region" aria-label={label} aria-busy={busy}>
        {children}
        <button type="button" className="btn full" disabled={busy || refreshing} onClick={update}>
          <Icon name="refresh-cw" /> {refreshLabel}
        </button>
        {footer}
      </div>
    </>
  );
}
