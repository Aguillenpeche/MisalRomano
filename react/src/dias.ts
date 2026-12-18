import { useCallback, useEffect, useRef, useState } from 'react';
import { now } from './lectura/utilidades.js';
import { feed, merge, chooseDay, resultadoLecturas } from './lectura/lecturas.js';
import { keep, read, type Days, type Position, type Day } from './modelo';

export function useDays(notify: (text: string) => void) {
  const [today, setToday] = useState<string>(now);
  const [days, setDays] = useState<Days>(() => read('dias', {}));
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  const updated = useRef(0);
  const refresh = useCallback(
    async (manual = false, fecha = now(), source = 'mcd') => {
      if (request.current) return;
      const controller = (request.current = new AbortController());
      const timeout = setTimeout(() => controller.abort(), 11000);
      setLoading(true);
      try {
        const response = await fetch(import.meta.env.VITE_LECTURAS_URL || feed, {
          cache: 'no-store',
          credentials: 'omit',
          signal: controller.signal,
        });
        if (!response.ok) throw Error('Lecturas no disponibles');
        const data = await response.json();
        const saved = read<Days>('dias', {});
        merge(saved, data, true, read<Position[]>('marcas', []));
        updated.current = Date.now();
        if (!controller.signal.aborted) {
          const stored = keep('dias', saved);
          setDays((current) => (JSON.stringify(saved) === JSON.stringify(current) ? current : saved));
          if (!stored) notify('No hay espacio para guardar las lecturas sin conexión.');
          else if (manual) notify(resultadoLecturas(data.dias, saved, fecha, source));
        }
      } catch {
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
  return { today, days, loading, refresh };
}
export function preferred(days: Days, date: string, source: string): Day | undefined {
  return chooseDay(days, date, source) ?? undefined;
}
