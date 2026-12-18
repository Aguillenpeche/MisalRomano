import { useMemo, useState } from "react";
import { coloresMuestra, diaLiturgico, nombreColor } from "../calendario";
import {
  dateKey,
  formatDate,
  fromDate,
  fullDate,
} from "../lectura/utilidades.js";
import { preferred } from "../dias";
import type { Days } from "../modelo";
import { Icon, Tool } from "./elementos";

type Props = {
  current: string;
  today: string;
  days: Days;
  source: string;
  go: (path: string) => void;
  refresh: (fecha: string) => void;
  loading: boolean;
  message: string;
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
  go,
  refresh,
  loading,
  message,
}: Props) {
  const [picked, setPicked] = useState(current);
  const [consulted, setConsulted] = useState("");
  const [agenda, setAgenda] = useState(false);
  const month = picked.slice(0, 7);
  const first = fromDate(month + "-01");
  const mes = first.toLocaleDateString("es-ES", { month: "long" });
  const label =
    mes[0].toUpperCase() + mes.slice(1) + " de " + first.getFullYear();
  const dates = useMemo(() => {
    const d = fromDate(month + "-01");
    const arr = [];
    while (dateKey(d).startsWith(month)) {
      const key = dateKey(d);
      arr.push({ key, info: diaLiturgico(key), n: d.getDate() });
      d.setDate(d.getDate() + 1);
    }
    return arr;
  }, [month]);
  function move(n: number) {
    const d = fromDate(month + "-01");
    d.setMonth(d.getMonth() + n + 1, 0);
    d.setDate(Math.min(fromDate(picked).getDate(), d.getDate()));
    if (d.getFullYear() >= 1900 && d.getFullYear() <= 2099)
      setPicked(dateKey(d));
  }
  const info = diaLiturgico(picked);
  const available = !!preferred(days, picked, source);
  return (
    <div className="mensual">
      <div className="mes-cab">
        <Tool
          icon="chevron-left"
          label="Mes anterior"
          action={() => move(-1)}
        />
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
              if (fullDate(e.target.value) && e.target.validity.valid)
                setPicked(e.target.value);
            }}
          />
        </label>
        <Tool
          icon="chevron-right"
          label="Mes siguiente"
          action={() => move(1)}
        />
      </div>
      {agenda ? (
        <div className="mes-agenda" key={month} role="group" aria-label={label}>
          {dates
            .filter(
              ({ info, key }) =>
                info.rango ||
                info.opciones?.length ||
                fromDate(key).getDay() === 0,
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
                  <small>
                    {info.rango ||
                      (fromDate(key).getDay() === 0 ? "Domingo" : "")}
                  </small>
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
          {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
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
              ready ? "Lecturas guardadas" : "Sin descargar",
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <button
                key={key}
                type="button"
                onClick={() => setPicked(key)}
                data-date={key}
                title={description}
                aria-label={description}
                aria-pressed={picked === key}
                aria-current={key === today ? "date" : undefined}
                style={
                  n === 1
                    ? { gridColumnStart: 1 + ((first.getDay() + 6) % 7) }
                    : undefined
                }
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
          <Icon name={agenda ? "calendar-days" : "list"} />
          {agenda ? "Calendario" : "Celebraciones"}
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
          {info.fuente === "calculo" ? " · Calendario calculado" : ""}
        </div>
        {info.opciones?.map((x) => (
          <p key={x.t}>
            {x.t} · {x.r}
          </p>
        ))}
        {consulted === picked && message ? (
          <p role="status">{message}</p>
        ) : (
          !available && (
            <p>
              {info.citas?.length
                ? "Solo hay citas bíblicas para este día."
                : "Las lecturas aún no están disponibles."}
            </p>
          )
        )}
      </div>
      <div className="botones-mes">
        <button
          className="btn principal"
          onClick={() => go("lecturas/" + picked)}
        >
          <Icon name="book-open" />
          {available
            ? "Ver lecturas"
            : info.citas?.length
              ? "Ver citas"
              : "Ver el día"}
        </button>
        <button
          className="btn"
          aria-label="Actualizar lecturas"
          disabled={loading}
          onClick={() => {
            setConsulted(picked);
            refresh(picked);
          }}
        >
          <Icon name="refresh-cw" />
          {loading ? "Cargando…" : "Actualizar"}
        </button>
      </div>
    </div>
  );
}
