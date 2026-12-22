import { useState } from 'react';
import { read } from '../src/modelo';
import { Icon } from '../src/ui/elementos';
import type { Actualizados, ParteActualizable } from '../src/dias';
import './actualizaciones.css';

const filas: [Exclude<ParteActualizable, 'todo'>, string, string, string][] = [
  ['calendario', 'Calendario litúrgico', 'Celebraciones y colores de la CEE', 'calendar-days'],
  ['lecturas', 'Lecturas', 'Primera lectura, salmo, segunda lectura y Evangelio', 'book-open'],
  ['aleluya', 'Aleluya', 'Versículo antes del Evangelio y secuencia', 'book-marked'],
];

function cuando(iso?: string) {
  if (!iso) return 'Sin actualizar en este dispositivo';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Sin actualizar en este dispositivo';
  const hora = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const hoy = new Date().toDateString() === d.toDateString();
  return 'Actualizado ' + (hoy ? 'hoy' : 'el ' + d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })) + ' a las ' + hora;
}

export function Actualizaciones({
  fecha,
  actualizar,
  version,
}: {
  fecha: string;
  actualizar: (parte: ParteActualizable, fecha: string) => Promise<string>;
  version: () => void;
}) {
  const [ocupado, setOcupado] = useState<ParteActualizable | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [marcas, setMarcas] = useState<Actualizados>(() => read<Actualizados>('actualizado', {}));
  async function pulsar(parte: ParteActualizable) {
    if (ocupado) return;
    setOcupado(parte);
    setMensaje(parte === 'todo' ? 'Actualizando todo…' : 'Actualizando…');
    try {
      setMensaje(await actualizar(parte, fecha));
    } catch {
      setMensaje('No se pudo actualizar. Se conserva lo guardado.');
    } finally {
      setMarcas(read<Actualizados>('actualizado', {}));
      setOcupado(null);
    }
  }
  return (
    <section className="es-extra es-actualizar" aria-label="Actualizar">
      <h2>Actualizar</h2>
      {filas.map(([parte, titulo, detalle, icono]) => (
        <button key={parte} type="button" disabled={!!ocupado} aria-busy={ocupado === parte}
          onClick={() => void pulsar(parte)}>
          <Icon name={icono} />
          <span>
            {titulo}
            <small>{ocupado === parte ? 'Actualizando…' : cuando(marcas[parte])}</small>
            <small className="es-act-detalle">{detalle}</small>
          </span>
        </button>
      ))}
      <button type="button" disabled={!!ocupado} onClick={version}>
        <Icon name="download" />
        <span>
          La aplicación
          <small className="es-act-detalle">Textos del Misal, oraciones del día y calendario de partida</small>
        </span>
      </button>
      <button type="button" className="es-act-todo" disabled={!!ocupado} aria-busy={ocupado === 'todo'}
        onClick={() => void pulsar('todo')}>
        <Icon name="refresh-cw" />
        <span>{ocupado === 'todo' ? 'Actualizando todo…' : 'Actualizar todo'}</span>
      </button>
      <p role="status" aria-live="polite" className="es-act-estado">{mensaje}</p>
    </section>
  );
}
