import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './menus.css';

const trazos = {
  libro: 'M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
  voz: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  copia: 'M8 3h12v14h-4m0-10H4v14h12z',
  actualizar: 'M3 11a9 9 0 0 1 16-5l2 3m0-6v6h-6m6 4a9 9 0 0 1-16 5l-2-3m0 6v-6h6',
  instalar: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  calendario: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h.1m3.9 0h.1m3.9 0h.1M8 17h.1m3.9 0h.1',
  reloj: 'M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 8v5l3 2M10 1h4m4 5 2-2',
  ondas: 'M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4',
  nota: 'M13 4H4v16h16v-9M9 15l1-4L19 2l3 3-9 9z',
  auriculares: 'M3 15v-3a9 9 0 0 1 18 0v3M3 15a2 2 0 0 1 2-2h2v7H5a2 2 0 0 1-2-2Zm18 0a2 2 0 0 0-2-2h-2v7h2a2 2 0 0 0 2-2Z',
  ajustes: 'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  der: 'M9 18l6-6-6-6',
  cerrar: 'M6 6l12 12M6 18L18 6',
  visto: 'M4 13l5 5L20 6',
};
type Simbolo = keyof typeof trazos;
type Accion = () => void;
export type Fondo = 'auto' | 'blanco' | 'claro' | 'noche';
export function Icono({ nombre }: { nombre: Simbolo }) {
  return <svg className="em-icono" aria-hidden="true" viewBox="0 0 24 24"><path d={trazos[nombre]} /></svg>;
}

export function BotonAa({ abierto, abrir, clase = '' }: { abierto: boolean; abrir: Accion; clase?: string }) {
  return <button type="button" className={'aa em-aa ' + clase} aria-label="Tamaño de letra y fondo"
    aria-expanded={abierto} aria-haspopup="dialog" onClick={abrir}>Aa</button>;
}

// El diálogo nativo se ocupa del foco, el teclado y el fondo inerte.
export function Hoja({ titulo, cerrar, children }: { titulo: string; cerrar: Accion; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const d = ref.current!, raiz = document.documentElement;
    const previo = raiz.style.overflow;
    d.showModal();
    d.querySelector('h2')?.focus({preventScroll:true});
    raiz.style.overflow = 'hidden';
    return () => { raiz.style.overflow = previo; d.close(); };
  }, []);
  return <dialog className="em-menu em-hoja" ref={ref} aria-labelledby={id}
    onCancel={e => { e.preventDefault(); cerrar(); }}
    onClick={e => { if (e.target === e.currentTarget) cerrar(); }}>
    <div className="em-superficie">
      <div className="em-titulo">
        <h2 id={id} tabIndex={-1}>{titulo}</h2>
        <button type="button" aria-label="Cerrar ventana" onClick={cerrar}><Icono nombre="cerrar" /></button>
      </div>
      <div className="em-contenido">{children}</div>
    </div>
  </dialog>;
}

export function Selector<T extends string | number | boolean>({ titulo, valor, opciones, cambiar, desactivado }:
  { titulo: string; valor: T; opciones: [T,string][]; cambiar: (v:T) => void; desactivado?: boolean }) {
  return <div className="em-selector" role="group" aria-label={titulo}>
    {opciones.map(([v,t]) => <button key={String(v)} type="button" aria-pressed={valor===v}
      disabled={desactivado} onClick={() => cambiar(v)}>{t}</button>)}
  </div>;
}

export function Enlace({ texto, abrir }: { texto: string; abrir: Accion }) {
  return <button type="button" className="em-enlace" onClick={abrir}>{texto}<Icono nombre="der" /></button>;
}

const fondos = [['auto','Auto'],['blanco','Blanco'],['claro','Claro'],['noche','Noche']] as const;
type Lectura = { tamano: number; fondo: Fondo; justificado: boolean };
const min = 18, max = 31, paso = 1;
type PropsAa = Lectura & {
  aplicar: (v: Lectura) => void; cerrar: Accion; mas: Accion; tituloVoz?: string;
};
export function PanelAa({ tamano, fondo, justificado, aplicar, cerrar, mas, tituloVoz='Interlineado y voz' }: PropsAa) {
  const id = useId();
  const [n, cambiar] = useState(tamano);
  const [color, elegir] = useState(fondo);
  const [alineacion, alinear] = useState(justificado);
  function guardar(siguiente: Accion) {
    if (n!==tamano || color!==fondo || alineacion!==justificado)
      aplicar({tamano:n, fondo:color, justificado:alineacion});
    siguiente();
  }
  return <Hoja titulo="Opciones de lectura" cerrar={cerrar}>
    <div className="em-medida"><label htmlFor={id}>Tamaño de letra</label><output htmlFor={id}>{n}</output></div>
    <div className="em-letra">
      <button type="button" onClick={() => cambiar(v => Math.max(min, v-paso))} aria-label="Reducir letra">A</button>
      <input id={id} type="range" min={min} max={max} step={paso} value={n} onChange={e => cambiar(+e.target.value)}
        style={{backgroundSize:((n-min)/(max-min)*100)+'% 4px,100% 4px'}} />
      <button type="button" onClick={() => cambiar(v => Math.min(max, v+paso))} aria-label="Aumentar letra">A</button>
    </div>
    <h3>Fondo</h3>
    <div className="em-fondos" role="group" aria-label="Fondo">
      {fondos.map(([f,texto]) => <button key={f} type="button" onClick={() => elegir(f)} aria-pressed={color===f}>
        <span aria-hidden="true" data-muestra={f}>{color===f ? <Icono nombre="visto"/> : 'Aa'}</span>{texto}
      </button>)}
    </div>
    <Selector<boolean> titulo="Alineación" valor={alineacion}
      opciones={[[false,'Izquierda'],[true,'Justificado']]} cambiar={alinear}/>
    <Enlace texto={tituloVoz} abrir={() => guardar(mas)} />
    <button type="button" className="em-principal" onClick={() => guardar(cerrar)}>Aplicar</button>
  </Hoja>;
}

// Conserva las escalas antiguas (por ejemplo, 1,08) si solo ha cambiado el fondo.
export function PanelLibro({ prefs, change, ...resto }: {
  prefs: {scale:number; theme:Fondo; align:string};
  change: (cambios:{scale:number; theme:Fondo; align:'justify'|'left'}) => void;
  cerrar: Accion; mas: Accion;
}) {
  const valor = Math.round(prefs.scale*20);
  return <PanelAa tamano={valor} fondo={prefs.theme} justificado={prefs.align==='justify'}
    aplicar={v => change({scale:valor===v.tamano ? prefs.scale : v.tamano/20,
      theme:v.fondo, align:v.justificado?'justify':'left'})} {...resto}/>;
}

export function Interlineado({ valor, cambiar }: { valor: number; cambiar: (v:number)=>void }) {
  return <>
    <h3>Interlineado</h3>
    <Selector titulo="Interlineado" valor={valor>=1.85?1.85:valor}
      opciones={[[1.45,'Compacto'],[1.62,'Normal'],[1.85,'Amplio']]} cambiar={cambiar}/>
  </>;
}

export function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId();
  return <section className="em-menu em-grupo" aria-labelledby={id}>
    <h2 id={id}>{titulo}</h2>
    <div className="em-lista">{children}</div>
  </section>;
}
export function Fila({ icono, texto, abrir, detalle }: {
  icono:Simbolo; texto:string; abrir:Accion; detalle?:string
}) {
  return <button className="em-fila" type="button" onClick={abrir}>
    <Icono nombre={icono}/><span>{texto}{detalle && <small>{detalle}</small>}</span><Icono nombre="der"/>
  </button>;
}
export function Interruptor({ texto, detalle, activo, cambiar }: {
  texto:string; detalle?:string; activo:boolean; cambiar:(activo:boolean)=>void
}) {
  const id = useId();
  return <label className="em-fila"><span>{texto}{detalle && <small id={id}>{detalle}</small>}</span>
    <input type="checkbox" role="switch" aria-label={texto} aria-describedby={detalle?id:undefined}
      checked={activo} onChange={e => cambiar(e.target.checked)}/>
  </label>;
}

export function AjustesLectura({ letra, voz, tituloVoz='Interlineado y voz', copias, actualizar, instalar, version, children }: {
  letra:Accion; voz:Accion; tituloVoz?:string; copias?:Accion; actualizar?:Accion; instalar?:Accion;
  version:string; children?:ReactNode;
}) {
  return <div className="em-menu em-ajustes">
    <Grupo titulo="Lectura">
      <Fila icono="libro" texto="Letra y fondo" abrir={letra}/>
      <Fila icono="voz" texto={tituloVoz} abrir={voz}/>
      {copias && <Fila icono="copia" texto="Copias de seguridad" abrir={copias}/>}
      {actualizar && <Fila icono="actualizar" texto="Buscar actualizaciones" abrir={actualizar}/>}
      {instalar && <Fila icono="instalar" texto="Instalación y uso sin conexión" abrir={instalar}/>}
    </Grupo>
    <p className="em-pie">Esencial · {version} · Los datos de esta prueba se guardan por separado en este dispositivo.</p>
    {children}
  </div>;
}
