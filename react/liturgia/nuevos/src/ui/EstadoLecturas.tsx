import { useState } from 'react';
import { Icon } from './elementos';
import type { RecargarLecturas } from '../dias';
import type { DiaLiturgico } from '../calendario';
import { calendarioCEE } from '../reglas';

type Props = {
  fecha: string;
  dia: DiaLiturgico;
  loading: boolean;
  refresh: RecargarLecturas;
  calendario?: () => void;
  hoy?: () => void;
};

// Solo se rotulan series ordinarias. Se conserva el orden de las citas de la CEE.
function rotulos(citas: string[]) {
  if (![3, 4].includes(citas.length) || !/^(?:Mt|Mc|Lc|Jn)\b/.test(citas.at(-1)!)) return [];
  const salmo = /^Sal\b/.test(citas[1]) ? 'Salmo' : 'Cántico';
  return citas.length === 4
    ? ['1.ª lectura', salmo, '2.ª lectura', 'Evangelio']
    : ['1.ª lectura', salmo, 'Evangelio'];
}

export function EstadoLecturas({ fecha, dia, loading, refresh, calendario, hoy }: Props) {
  const [mensaje, informar] = useState('');
  const citas = dia.citas || [];
  const hay = citas.length > 0;
  const etiquetas = rotulos(citas);
  const linea = hay ? 'Texto completo pendiente' : 'Vuelve a intentarlo más tarde';
  const fuente = fecha >= '2026-11-29' && fecha <= '2027-12-31'
    ? calendarioCEE : 'https://www.conferenciaepiscopal.es/liturgia-en-espanol/';
  return (
    <div className="el-lecturas">
      <div className="el-cabecera">
        <span className="el-simbolo"><Icon name={hay ? 'book-open' : 'clock-3'} /></span>
        <div className="el-texto">
          <strong>{hay ? 'Citas bíblicas' : 'Lecturas pendientes'}</strong>
          <div className="el-estado">
            <span aria-hidden="true">{linea}</span>
            <span role="status" aria-atomic="true">{loading ? 'Comprobando…' : mensaje || linea}</span>
          </div>
        </div>
        <button type="button" className="el-actualizar" aria-label="Actualizar lecturas"
          title="Actualizar lecturas" disabled={loading} aria-busy={loading}
          onClick={() => refresh(informar)}>
          <Icon name="refresh-cw" />
        </button>
      </div>
      {hay && <ul className="el-citas" aria-label="Citas del día">
        {citas.map((c, i) => <li key={i}>
          {etiquetas[i] && <span>{etiquetas[i]}</span>}
          <b>{c}</b>
        </li>)}
      </ul>}
      {calendario && <div className="el-pie">
        {!hay && <button type="button" className="el-fecha" onClick={calendario}>
          <Icon name="calendar-days"/> Elegir otra fecha
        </button>}
        {hay && dia.fuente === 'cee' && <a href={fuente} target="_blank" rel="noopener noreferrer"
          aria-label="Calendario Litúrgico-Pastoral de la Conferencia Episcopal Española">Calendario de la CEE
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 19 18 6M6 6h12v12"/>
          </svg>
        </a>}
        {hoy && <button type="button" onClick={hoy}>Hoy</button>}
      </div>}
    </div>
  );
}
