import { useState } from 'react';
import { read } from '../src/modelo';
import { Grupo, Icono } from './menus/Menus';
import type { Actualizados, ParteActualizable } from '../src/dias';
import './actualizaciones.css';

type Parte = Exclude<ParteActualizable, 'todo'>;
const filas: [Parte, string, 'calendario' | 'libro' | 'nota'][] = [
  ['calendario', 'Calendario litúrgico', 'calendario'],
  ['lecturas', 'Lecturas', 'libro'],
  ['aleluya', 'Aleluya y secuencia', 'nota'],
];

function cuando(iso?: string) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return 'Sin actualizar en este dispositivo';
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
    <>
      <Grupo titulo="Actualizaciones">
        {filas.map(([parte, texto, icono]) => (
          <button key={parte} className="em-fila" type="button" disabled={!!ocupado}
            aria-busy={ocupado === parte} onClick={() => void pulsar(parte)}>
            <Icono nombre={icono} />
            <span>{texto}<small>{ocupado === parte ? 'Actualizando…' : cuando(marcas[parte])}</small></span>
            <Icono nombre="actualizar" />
          </button>
        ))}
        <button className="em-fila" type="button" disabled={!!ocupado} onClick={version}>
          <Icono nombre="instalar" />
          <span>La aplicación<small>Textos del Misal y oraciones del día</small></span>
          <Icono nombre="der" />
        </button>
      </Grupo>
      <button type="button" className="em-principal em-act-todo" disabled={!!ocupado}
        aria-busy={ocupado === 'todo'} onClick={() => void pulsar('todo')}>
        {ocupado === 'todo' ? 'Actualizando todo…' : 'Actualizar todo'}
      </button>
      <p className="em-nota em-act-estado" role="status" aria-live="polite">{mensaje}</p>
    </>
  );
}
