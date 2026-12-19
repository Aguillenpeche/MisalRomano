import { useEffect, useRef, useState } from 'react';
import { version } from '../../package.json';
import { Icon } from './elementos';

type Props = { comprobar: () => Promise<string>; cerrar: () => void };
export function Version({ comprobar, cerrar }: Props) {
  const [estado, cambiar] = useState('buscando');
  const [intento, repetir] = useState(0);
  const acciones = useRef({ comprobar, cerrar });
  acciones.current = { comprobar, cerrar };
  useEffect(() => {
    let activa = true;
    cambiar('buscando');
    acciones.current
      .comprobar()
      .then((resultado) => {
        if (!activa) return;
        if (resultado === 'ofrecida') acciones.current.cerrar();
        else cambiar(resultado);
      })
      .catch(() => {
        if (activa) cambiar('error');
      });
    return () => {
      activa = false;
    };
  }, [intento]);
  const actual = estado === 'al-dia';
  const buscando = estado === 'buscando';
  return (
    <div className="version-misal">
      <div className="simbolo-version">
        <Icon name={actual ? 'check' : 'refresh-cw'} />
      </div>
      <strong role="status">
        {buscando
          ? 'Buscando actualizaciones…'
          : actual
            ? 'Tienes la última versión'
            : 'No se pudo comprobar la versión'}
      </strong>
      <p>Misal Romano · {version}</p>
      {!actual && !buscando && (
        <>
          <p>Comprueba la conexión e inténtalo de nuevo.</p>
          <button type="button" className="btn full principal" onClick={() => repetir((i) => i + 1)}>
            Reintentar
          </button>
        </>
      )}
      <button type="button" className={'btn full' + (actual ? ' principal' : '')} onClick={cerrar}>
        Cerrar ventana
      </button>
    </div>
  );
}
