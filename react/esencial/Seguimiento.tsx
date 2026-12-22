import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { audio, keep, type Position } from '../src/modelo';
import { Icon } from '../src/ui/elementos';
import { Dialogo } from '../src/ui/dialogos';
import type { useVoice } from '../src/ui/voz';

export type Mandos = {
  barra: HTMLElement | null;
  aa: boolean;
  opciones: () => void;
  volver: () => void;
  voz: ReturnType<typeof useVoice>;
  escuchar: () => void;
  guardar: () => void;
  marcas: Position[];
  punto: () => Position;
};
type Item = { id: string; nombre: string; bloque: number; opcional?: boolean };
const nombres = [
  'Ritos iniciales',
  'Liturgia de la Palabra',
  'Liturgia eucarística',
  'Rito de la Comunión',
  'Conclusión',
];
export function Seguimiento({
  root,
  fecha,
  solo,
  alternar,
  entradas,
  ir,
  abrir,
  abierto,
  cerrar,
  mandos,
}: {
  root: RefObject<HTMLDivElement | null>;
  fecha: string;
  solo: boolean;
  alternar: (solo: boolean) => void;
  entradas: string[][][];
  ir: (id: string) => void;
  abrir: () => void;
  abierto: boolean;
  cerrar: () => void;
  mandos: Mandos;
}) {
  const { barra, aa, opciones, volver, voz, escuchar, guardar, marcas, punto } = mandos;
  const [posicion, situar] = useState('ritos');
  const [marcado, marcar] = useState(false);
  const foco = useRef<HTMLButtonElement>(null);
  const partes: Item[] = entradas.flatMap((g, bloque) =>
    g.map(([id, nombre, op]) => ({ id, nombre, bloque, opcional: !!op })),
  );
  const pasos = partes.filter((p) => !p.opcional);
  const idx = Math.max(
    0,
    pasos.findIndex((p) => p.id === posicion),
  );
  const actual = pasos[idx];
  const antes = pasos[idx - 1],
    despues = pasos[idx + 1];
  const sonando = voz.playback === 'playing',
    activo = voz.playback !== 'idle';
  const anterior = activo ? 'Párrafo anterior' : antes ? 'Anterior · ' + antes.nombre : 'Anterior';
  const siguiente = activo
    ? 'Párrafo siguiente'
    : despues
      ? 'Siguiente · ' + despues.nombre
      : 'Siguiente';
  const reproducir = sonando ? 'Pausar' : activo ? 'Reanudar' : 'Escuchar';
  const claves = pasos.map((p) => p.id).join('|');

  // Mantener sincronizados el título, el índice y las flechas, tanto al deslizar
  // como al saltar de sección o al cambiar el tamaño de letra.
  useLayoutEffect(() => {
    if (!barra || !root.current) return;
    const anclas = pasos.map((p) => ({ p, n: document.getElementById(p.id) })).filter((a) => a.n);
    let frame = 0,
      timer = 0;
    const medir = () => {
      frame = 0;
      const limite = barra.offsetHeight + 36;
      let valor: Item | undefined = anclas[0]?.p;
      for (const { p, n } of anclas) {
        if (n!.getBoundingClientRect().top > limite) break;
        valor = p;
      }
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) valor = anclas.at(-1)?.p;
      if (valor) situar(valor.id);
    };
    const marcarPunto = () => {
      const href = marcas.length ? punto().href : '';
      marcar(marcas.some((m) => m.href === href));
    };
    const medirLuego = () => {
      if (!frame) frame = requestAnimationFrame(medir);
      clearTimeout(timer);
      timer = window.setTimeout(marcarPunto, 145);
    };
    const cambios = new ResizeObserver(medirLuego);
    cambios.observe(root.current);
    cambios.observe(barra);
    medir();
    marcarPunto();
    window.addEventListener('scroll', medirLuego, { passive: true });
    return () => {
      cambios.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      window.removeEventListener('scroll', medirLuego);
    };
  }, [barra, claves, solo, marcas, fecha]);
  useLayoutEffect(() => {
    keep('momento', { fecha, nombre: actual.nombre });
  }, [fecha, actual.nombre]);
  useLayoutEffect(() => {
    if (!abierto) return;
    const frame = requestAnimationFrame(() => {
      const boton = foco.current,
        caja = boton?.closest('dialog');
      if (!caja || !boton) return;
      const y = boton.getBoundingClientRect().top - caja.getBoundingClientRect().top;
      if (y > caja.clientHeight - 85) caja.scrollTop += y - caja.clientHeight * 0.43;
    });
    return () => cancelAnimationFrame(frame);
  }, [abierto]);
  function desplazar(n: -1 | 1) {
    if (activo) voz.player.move(n);
    else {
      const paso = pasos[idx + n];
      if (paso) ir(paso.id);
    }
  }
  return (
    <>
      {barra &&
        createPortal(
          <>
            <div className="es-timon">
              <button onClick={volver} aria-label="Volver a la portada">
                <Icon name="chevron-left" />
              </button>
              <button className="es-actual" onClick={abrir} aria-haspopup="dialog">
                <small>
                  {actual.nombre === nombres[actual.bloque] ? 'Santa Misa' : nombres[actual.bloque]}
                </small>
                <span>
                  <b>{actual.nombre}</b>
                  <Icon name="chevron-down" />
                </span>
              </button>
              <button
                className="aa"
                onClick={opciones}
                aria-label="Ajustes de lectura"
                aria-expanded={aa}
                aria-controls="ajustes"
              >
                Aa
              </button>
            </div>
            <div className="es-lectura" role="group" aria-label="Texto de la Misa">
              <button aria-pressed={!solo} onClick={() => solo && alternar(false)}>
                Texto completo
              </button>
              <button aria-pressed={solo} onClick={() => !solo && alternar(true)}>
                Solo respuestas
              </button>
            </div>
          </>,
          barra,
        )}
      {createPortal(
        <nav className="es-mando" aria-label="Seguir la Misa">
          <div className="es-recorrido" aria-hidden="true">
            {nombres.map((n, i) => (
              <i key={n} className={i === actual.bloque ? 'aqui' : i < actual.bloque ? 'pasado' : ''} />
            ))}
          </div>
          <div className="es-controles">
            <button onClick={abrir} aria-label="Ir a un momento" aria-haspopup="dialog">
              <Icon name="list" />
              Índice
            </button>
            <button aria-label={anterior} disabled={!activo && !antes} onClick={() => desplazar(-1)}>
              <Icon name={activo ? 'skip-back' : 'chevron-left'} />
              Anterior
            </button>
            {audio && (
              <button className="es-play" onClick={escuchar} aria-label={reproducir}>
                <Icon name={sonando ? 'pause' : 'play'} />
              </button>
            )}
            <button aria-label={siguiente} disabled={!activo && !despues} onClick={() => desplazar(1)}>
              <Icon name={activo ? 'skip-forward' : 'chevron-right'} />
              Siguiente
            </button>
            {activo ? (
              <button onClick={voz.player.stop} aria-label="Detener la lectura">
                <Icon name="square" />
                Detener
              </button>
            ) : (
              <button
                onClick={guardar}
                aria-pressed={marcado}
                aria-label={marcado ? 'Quitar marcador' : 'Guardar marcador'}
              >
                <Icon name={marcado ? 'bookmark-check' : 'bookmark'} />
                {marcado ? 'Guardado' : 'Guardar'}
              </button>
            )}
          </div>
        </nav>,
        document.body,
      )}
      {abierto &&
        createPortal(
          <Dialogo name="momentos" close={cerrar}>
            <div className="es-indice">
              {nombres.map((titulo, i) => (
                <section key={titulo}>
                  <h3>
                    <span>0{i + 1}</span>
                    {titulo}
                  </h3>
                  <div>
                    {partes
                      .filter((p) => p.bloque === i)
                      .map((p) => (
                        <button
                          key={p.id}
                          onClick={() => ir(p.id)}
                          aria-current={actual.id === p.id ? 'location' : undefined}
                          ref={actual.id === p.id ? foco : undefined}
                        >
                          {p.nombre}
                          {actual.id === p.id && <Icon name="check" />}
                        </button>
                      ))}
                  </div>
                </section>
              ))}
              <button
                className="es-reinicio"
                onClick={() => {
                  cerrar();
                  voz.player.stop();
                  window.scrollTo(0, 0);
                }}
              >
                Volver al inicio de la Misa
              </button>
            </div>
          </Dialogo>,
          document.body,
        )}
    </>
  );
}
