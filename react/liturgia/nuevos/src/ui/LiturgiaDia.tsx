import type { Day, Reading } from '../modelo';
import { diaLiturgico } from '../calendario';
import { cicloDe, edicion, obraDe } from '../ciclos';
import { enlacePdf } from '../leccionario';
import { calendarioCEE, enlaceEspecial, propioEspecial, sinAleluya } from '../reglas';

export function Pendiente({ fecha, dia }: { fecha: string; dia: Day }) {
  if (dia.lecturas.some(l => /^(aleluya|aclamación|versículo antes del evangelio)$/i.test(l.tipo))) return null;
  const obra = obraDe(fecha);
  const enlace = obra ? enlacePdf(edicion(obra,cicloDe(fecha))) :
    'https://oracionyliturgia.archimadrid.org/' + fecha.replaceAll('-','/') + '/';
  return (
    <aside className="liturgia-aviso">
      <strong>{sinAleluya(fecha) ? 'Aclamación antes del Evangelio' : 'Aleluya'}</strong>
      <span>El versículo de este día no está disponible en la descarga.</span>
      <a target="_blank" rel="noreferrer" href={enlace}>{obra ? 'Consultar el Leccionario de la CEE' : 'Ver las lecturas de Madrid'}</a>
    </aside>
  );
}

export function FuenteVersiculo({ parte }: { parte: Reading }) {
  if (!parte.fuente) return null;
  return <a className="liturgia-ref" href={parte.fuente} target="_blank" rel="noreferrer">
    {parte.fuente.includes('conferenciaepiscopal.es/') ? 'Leccionario de la CEE' : 'Archidiócesis de Madrid'}
  </a>;
}

export function PrefacioDelDia({ fecha }: { fecha:string }) {
  const d=diaLiturgico(fecha);
  const nombre=propioEspecial(fecha,d);
  if (!nombre) return null;
  const magdalena=d.titulo.startsWith('Santa María Magdalena');
  return <div className="liturgia-aviso">
    <strong>{nombre}</strong>
    {!magdalena && <span>El texto de este prefacio aún no está disponible en la aplicación.</span>}
    <a target="_blank" rel="noreferrer" href={enlaceEspecial(fecha,d)}>
      {magdalena?'Leer el prefacio en la CEE':'Consultar las indicaciones de la CEE'}
    </a>
  </div>;
}

export function Indicaciones({ fecha }: { fecha:string }) {
  const d=diaLiturgico(fecha);
  if (!/^Santa Lucía,/.test(d.titulo)) return null;
  return <aside className="liturgia-aviso">
    <strong>Memoria de santa Lucía</strong>
    <span>Colecta propia. Para las demás oraciones se emplea el común de mártires o el de vírgenes. El texto propio está pendiente de verificación.</span>
    <a href={fecha.startsWith('2027') ? calendarioCEE : 'https://www.conferenciaepiscopal.es/liturgia-en-espanol/'} target="_blank" rel="noreferrer">Calendario de la CEE</a>
  </aside>;
}
