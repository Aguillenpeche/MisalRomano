import { useState } from 'react';
import { prefix, type Prefs } from '../src/modelo';
import { Fila, Grupo, Interruptor, Selector } from './menus/Menus';

export function AjustesMisa({ prefs, change, calendario }: {
  prefs: Prefs; change:(prefs:Partial<Prefs>)=>void; calendario:()=>void;
}) {
  return <Grupo titulo="Misa">
    <div className="em-campo">Fuente de las lecturas
      <Selector<'mcd'|'cr'> titulo="Fuente de las lecturas" valor={prefs.source}
        opciones={[['mcd','Misa de cada día'],['cr','Ciudad Redonda']]}
        cambiar={source => change({source})}/>
    </div>
    <Interruptor texto="Propio de la misa" detalle="Antífonas y oraciones del día" activo={prefs.mostrarPropio}
      cambiar={mostrarPropio => change({mostrarPropio})}/>
    <Fila icono="calendario" texto="Calendario litúrgico" abrir={calendario}/>
  </Grupo>;
}

export function InicioIos() {
  const html = document.documentElement;
  const [mostrar, cambiar] = useState(html.dataset.inicioIos !== 'directo');
  const [error, indicarError] = useState(false);
  if (!html.dataset.inicioIos) return null;
  function alternar(valor:boolean) {
    try {
      if (valor) localStorage.removeItem(prefix + 'sin-logo-extra');
      else localStorage.setItem(prefix + 'sin-logo-extra', '1');
      html.dataset.inicioIos = valor ? 'logo' : 'directo';
      cambiar(valor);
      indicarError(false);
    } catch { indicarError(true); }
  }
  return <Grupo titulo="Inicio">
    <Interruptor texto="Logotipo al abrir" activo={mostrar} cambiar={alternar}/>
    {error && <p className="em-nota" role="alert">No se ha podido guardar el cambio.</p>}
  </Grupo>;
}
