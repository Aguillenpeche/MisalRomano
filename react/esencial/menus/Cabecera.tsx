import type { ComponentProps, ReactNode } from 'react';
import { BotonAa } from './Menus';
import './cabecera.css';

type Props = {
  clase: string;
  marca?: ReactNode;
  volver?: ReactNode;
  titulo?: ReactNode;
  aa?: ComponentProps<typeof BotonAa>;
  accion?: ReactNode;
  enUso?: boolean;
  children?: ReactNode;
};

// Distribución de Sagrada Biblia. La posición de Aa se mantiene al cambiar de vista.
export function CabeceraComun({ clase, marca, volver, titulo, aa, accion, enUso, children }: Props) {
  return (
    <header id="barra" className={'em-cabecera ' + clase} data-en-uso={enUso ? 'si' : undefined}>
      <div className="em-fila">
        {marca ? <span className="em-marca">{marca}</span> : <>{volver}{titulo}</>}
        <div className="em-acciones">
          {aa ? <BotonAa {...aa} /> : <span aria-hidden="true" />}
          {accion ?? <span aria-hidden="true" />}
        </div>
      </div>
      {children}
    </header>
  );
}
