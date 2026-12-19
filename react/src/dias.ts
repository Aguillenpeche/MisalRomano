import { useCallback, useEffect, useRef, useState } from 'react';
import { cargar } from './propio';
import { formularios, propioDe } from './ciclos';
import { now } from './lectura/utilidades.js';
import { feed, merge, chooseDay, resultadoLecturas } from './lectura/lecturas.js';
import { keep, read, type Days, type Position, type Day } from './modelo';

import { calendarioRemoto } from './ediciones';

const calendario = calendarioRemoto(read('calendario-cee', null), (datos) =>
  keep('calendario-cee', datos),
);

export function useDays(notify: (text: string) => void, mostrarPropio: boolean) {
  const [today, setToday] = useState<string>(now);
  const [days, setDays] = useState<Days>(() => read('dias', {}));
  const [loading, setLoading] = useState(false);
  const [estadoCEE, setEstadoCEE] = useState(calendario.estado);
  const request = useRef<AbortController | null>(null);
  const updated = useRef(0);
  const refresh = useCallback(
    async (manual = false, fecha = now(), source = 'mcd', desdeCalendario = false) => {
      if (request.current) return;
      const controller = (request.current = new AbortController());
      const timeout = setTimeout(() => controller.abort(), 11000);
      setLoading(true);
      try {
        const consulta = calendario(now(), manual, controller.signal).then((estado) => {
          if (request.current === controller) setEstadoCEE(calendario.estado());
          return estado;
        });
        let mensaje = 'No se pudieron actualizar las lecturas. Se conservan las guardadas.';
        try {
          const respuesta = await fetch(import.meta.env.VITE_LECTURAS_URL || feed, {
            cache: 'no-store',
            credentials: 'omit',
            signal: controller.signal,
          });
          if (!respuesta.ok) throw Error('Lecturas no disponibles');
          const data = await respuesta.json();
          if (request.current !== controller || controller.signal.aborted) return;
          const saved = read<Days>('dias', {});
          merge(saved, data, true, read<Position[]>('marcas', []));
          updated.current = Date.now();
          const stored = keep('dias', saved);
          setDays((current) => (JSON.stringify(saved) === JSON.stringify(current) ? current : saved));
          if (!stored) {
            mensaje = 'No hay espacio para guardar las lecturas sin conexión.';
            if (!manual) notify(mensaje);
          } else if (manual) mensaje = resultadoLecturas(data.dias, saved, fecha, source);
        } catch {
          /* El calendario puede seguir disponible aunque falten las lecturas. */
        }
        const estado = await consulta;
        if (manual && request.current === controller) {
          if (desdeCalendario) return estado + ' ' + mensaje;
          notify(mensaje);
        }
      } catch {
        if (desdeCalendario) return 'Se conservan el calendario y las lecturas guardadas.';
        if (manual) notify('No se pudo actualizar. Se conservan las lecturas guardadas.');
      } finally {
        clearTimeout(timeout);
        if (controller === request.current) {
          request.current = null;
          setLoading(false);
        }
      }
    },
    [notify],
  );
  useEffect(() => {
    const resume = () => {
      if (document.hidden) return;
      const current = now();
      if (current !== today) setToday(current);
      if (current !== today || Date.now() - updated.current > 15 * 60 * 1000) void refresh();
    };
    const online = () => void refresh();
    if (!updated.current) online();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', online);
    const interval = setInterval(resume, 60000);
    return () => {
      request.current?.abort();
      request.current = null;
      clearInterval(interval);
      window.removeEventListener('online', online);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [today, refresh]);
  useEffect(() => {
    if (!mostrarPropio) return;
    const n = propioDe(today);
    if (n !== undefined && formularios[n]) void cargar(n).catch(() => {});
  }, [mostrarPropio, today]);
  return { today, days, loading, refresh, estadoCEE };
}
export function preferred(days: Days, date: string, source: string): Day | undefined {
  return chooseDay(days, date, source) ?? undefined;
}
