import { useMemo, useState } from 'react';
import { coloresMuestra, diaLiturgico, nombreColor, versionCalendario } from '../calendario';
import { dateKey, formatDate, fromDate, fullDate } from '../lectura/utilidades.js';
import { formularios, propioDe, obraDe } from '../ciclos';
import { preferred } from '../dias';
import type { Days } from '../modelo';
import type { EstadoCalendario } from '../ediciones';
import { Icon, Tool } from './elementos';

type Props = {
  current: string;
  today: string;
  days: Days;
  source: string;
  mostrarPropio: boolean;
  go: (path: string) => void;
  refresh: (fecha: string) => Promise<string | undefined>;
  loading: boolean;
  estadoCEE: EstadoCalendario;
};

function Muestra({ color }: { color: string }) {
  return (
    <span aria-hidden="true" className="muestra">
      {coloresMuestra(color).map((c) => (
        <span className={c} key={c} />
      ))}
    </span>
  );
}

export function Mes({
  current,
  today,
  days,
  source,
  mostrarPropio,
  go,
  refresh,
  loading,
  estadoCEE,
}: Props) {
  const [picked, setPicked] = useState(current);
  const [resultado, setResultado] = useState<{ fecha: string; texto: string }>();
  const { hasta, comprobado, hora, fallo, temporal } = estadoCEE;
  const fechaVisible = (f: string) => f.split('-').reverse().join('/');
  const cuando = comprobado === today ? 'hoy' : 'el ' + fechaVisible(comprobado);
  const ultima = comprobado
    ? 'Comprobado ' + cuando + (hora ? ' a las ' + hora : '')
    : loading
      ? 'Comprobando el calendario…'
      : 'Pendiente de comprobación';
  async function actualizar() {
    setResultado(undefined);
    const texto = await refresh(picked);
    if (texto) setResultado({ fecha: picked, texto });
  }
  const [agenda, setAgenda] = useState(false);
  const month = picked.slice(0, 7);
  const first = fromDate(month + '-01');
  const mes = first.toLocaleDateString('es-ES', { month: 'long' });
  const label = mes[0].toUpperCase() + mes.slice(1) + ' de ' + first.getFullYear();
  const calendario = versionCalendario();
  const dates = useMemo(() => {
    const d = fromDate(month + '-01');
    const arr = [];
    while (dateKey(d).startsWith(month)) {
      const key = dateKey(d);
      arr.push({ key, info: diaLiturgico(key), n: d.getDate() });
      d.setDate(d.getDate() + 1);
    }
    return arr;
  }, [month, calendario]);
  function move(n: number) {
    const d = fromDate(month + '-01');
    d.setMonth(d.getMonth() + n + 1, 0);
    d.setDate(Math.min(fromDate(picked).getDate(), d.getDate()));
    if (d.getFullYear() >= 1900 && d.getFullYear() <= 2099) setPicked(dateKey(d));
  }
  const info = diaLiturgico(picked);
  const available = !!preferred(days, picked, source) || !!obraDe(picked);
  const n = propioDe(picked);
  return (
    <div className="mensual">
      <div className="mes-contenido">
        <section className="estado-cee" aria-label="Actualización del calendario">
          <div className="vigencia-cee">
            <strong>
              CEE · Hasta el <time dateTime={hasta}>{fechaVisible(hasta)}</time>
            </strong>
            <span>{hasta < today ? 'Vencido' : 'Automático'}</span>
          </div>
          <div className="ultima-cee">{ultima}</div>
          <button
            type="button"
            className="btn actualizar-cee"
            disabled={loading}
            onClick={actualizar}
            aria-label="Actualizar calendario y lecturas"
            aria-busy={loading}
          >
            <Icon name="refresh-cw" />
            {loading ? 'Actualizando…' : 'Actualizar calendario y lecturas'}
          </button>
          <div role="status" aria-live="polite" className="resultado-cee">
            {resultado?.fecha === picked
              ? resultado.texto
              : fallo
                ? 'No se pudo comprobar. Se conserva el calendario disponible.'
                : temporal
                  ? 'Calendario disponible solo en esta sesión.'
                  : ''}
          </div>
        </section>
        <div className="mes-cab">
          <Tool icon="chevron-left" label="Mes anterior" action={() => move(-1)} />
          <label className="fecha-mes">
            {label}
            <Icon name="chevron-down" />
            <input
              aria-label="Ir a una fecha"
              type="date"
              min="1900-01-01"
              max="2099-12-31"
              value={picked}
              onChange={(e) => {
                if (fullDate(e.target.value) && e.target.validity.valid) setPicked(e.target.value);
              }}
            />
          </label>
          <Tool icon="chevron-right" label="Mes siguiente" action={() => move(1)} />
        </div>
        {agenda ? (
          <div className="mes-agenda" key={month} role="group" aria-label={label}>
            {dates
              .filter(
                ({ info, key }) => info.rango || info.opciones?.length || fromDate(key).getDay() === 0,
              )
              .map(({ key, info, n }) => (
                <button
                  key={key}
                  onClick={() => {
                    setPicked(key);
                    setAgenda(false);
                  }}
                >
                  <b>{n}</b>
                  <Muestra color={info.color} />
                  <span>
                    {info.titulo}
                    <small>{info.rango || (fromDate(key).getDay() === 0 ? 'Domingo' : '')}</small>
                    {info.opciones?.map((x) => (
                      <small key={x.t}>
                        {x.t} · {x.r}
                      </small>
                    ))}
                  </span>
                  {!!preferred(days, key, source) && <Icon name="check" />}
                </button>
              ))}
          </div>
        ) : (
          <div className="mes-dias" role="group" aria-label={label}>
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
              <span key={d} aria-hidden="true">
                {d}
              </span>
            ))}
            {dates.map(({ key, info, n }) => {
              const ready = !!preferred(days, key, source);
              const description = [
                formatDate(key),
                info.titulo,
                info.rango,
                nombreColor(info.color),
                ready ? 'Lecturas guardadas' : 'Sin descargar',
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPicked(key)}
                  data-date={key}
                  title={description}
                  aria-label={description}
                  aria-pressed={picked === key}
                  aria-current={key === today ? 'date' : undefined}
                  style={n === 1 ? { gridColumnStart: 1 + ((first.getDay() + 6) % 7) } : undefined}
                >
                  {n}
                  <Muestra color={info.color} />
                  {ready && <Icon name="check" />}
                </button>
              );
            })}
          </div>
        )}
        <div className="mes-leyenda">
          <button onClick={() => setAgenda(!agenda)}>
            <Icon name={agenda ? 'calendar-days' : 'list'} />
            {agenda ? 'Calendario' : 'Celebraciones'}
          </button>
          <span>
            <Icon name="check" /> Guardadas
          </span>
          <button
            onClick={() => {
              setPicked(today);
              setAgenda(false);
            }}
          >
            Hoy
          </button>
        </div>
        <div className="detalle-dia" aria-live="polite">
          <div>
            {formatDate(picked)}
            {info.rango && <strong> · {info.rango}</strong>}
          </div>
          <h3>{info.titulo}</h3>
          <div className="color-linea">
            <Muestra color={info.color} />
            {nombreColor(info.color)}
            {info.fuente === 'calculo' ? ' · Calendario calculado' : ''}
          </div>
          {info.opciones?.map((x) => (
            <p key={x.t}>
              {x.t} · {x.r}
            </p>
          ))}
          {!available && (
            <p>
              {info.citas?.length
                ? 'Solo hay citas bíblicas para este día.'
                : 'Las lecturas aún no están disponibles.'}
            </p>
          )}
        </div>
      </div>
      <div className="botones-mes" role="group" aria-label={'Acciones del ' + formatDate(picked)}>
        <button type="button" className="btn principal" onClick={() => go('lecturas/' + picked)}>
          <Icon name="book-open" />
          {available ? 'Ver lecturas' : info.citas?.length ? 'Ver citas' : 'Ver el día'}
        </button>
        {mostrarPropio && n !== undefined && formularios[n] && (
          <button
            type="button"
            className="iniciar-guia acceso-propio"
            onClick={() => go('guia/' + picked + '--cabecera-propio')}
          >
            <Icon name="cross" />
            {n === 93 ? 'Pasión del Señor' : n === 95 ? 'Vigilia pascual' : 'Seguir la Misa'}
          </button>
        )}
      </div>
    </div>
  );
}
