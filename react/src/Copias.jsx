import React, { useEffect, useRef, useState } from 'react';

import { Calendario, OpcionCalendario } from './ui/Calendario';
import { Icon } from './ui/elementos';
import { agruparPorFecha } from './historial.js';
import { adjacent, formatDate, now } from './lectura/utilidades.js';

const hora = new Intl.DateTimeFormat('es-ES', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const nombres = {
  automatica: 'Automática',
  anterior: 'Cambio anterior',
  manual: 'Manual',
  seguridad: 'Antes de restaurar',
};
function fechaDe(fila) {
  return fila.fecha
    ? new Date(fila.fecha).toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Archivo seleccionado';
}
function descargar({ datos, nombre }) {
  const blob = new Blob([JSON.stringify(datos)], { type: 'application/json' });
  if (blob.size > 7000000) throw Error();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  (document.querySelector('dialog[open]') || document.body).append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

export function Copias({ servicio, contenido }) {
  const [filas, poner] = useState([]);
  const [aviso, avisar] = useState('');
  const [estado, informar] = useState('');
  const [esperando, esperar] = useState(false);
  const [seleccion, elegir] = useState(null);
  const [dia, verDia] = useState(null);
  const [ultima, marcar] = useState(now);
  const archivo = useRef(null);
  const titulo = useRef(null);
  const ocupado = useRef(false);

  async function hacer(accion, mensaje) {
    if (ocupado.current) return;
    ocupado.current = true;
    esperar(true);
    informar('');
    try {
      await accion();
    } catch (e) {
      informar(e?.aviso || mensaje);
    } finally {
      ocupado.current = false;
      esperar(false);
    }
  }
  async function actualizar() {
    const lista = await servicio.listar();
    poner(lista.filas);
    avisar(lista.aviso || '');
  }
  const consultar = () =>
    hacer(
      actualizar,
      'No se pudo leer el historial. Comprueba el almacenamiento e inténtalo de nuevo.',
    );
  useEffect(() => {
    consultar();
  }, []);
  useEffect(() => {
    if (seleccion) {
      titulo.current?.focus({ preventScroll: true });
      titulo.current?.scrollIntoView({ block: 'center' });
    }
  }, [seleccion]);
  function crear() {
    hacer(async () => {
      await servicio.crear();
      ir(now());
      informar('Copia guardada en este dispositivo.');
      await actualizar();
    }, 'No se pudo crear la copia. Comprueba el espacio disponible.');
  }
  function restaurar() {
    hacer(async () => {
      await servicio.restaurar(seleccion);
      elegir(null);
      ir(now());
      informar('Copia restaurada. Para deshacer el cambio, elige «Antes de restaurar».');
      await actualizar();
    }, 'No se pudo restaurar. Revisa los datos y el espacio disponible.');
  }
  function recibir(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (file)
      hacer(
        async () => elegir(await servicio.archivo(file)),
        'El archivo no es válido para esta aplicación. Elige una copia de hasta 7 MB.',
      );
  }
  if (seleccion)
    return (
      <section className="historial" aria-busy={esperando}>
        <h3 ref={titulo} tabIndex={-1}>
          ¿Restaurar esta copia?
        </h3>
        <div className="hist-dato">
          <strong>{fechaDe(seleccion)}</strong>
          <span>{seleccion.tipo ? nombres[seleccion.tipo] : 'Archivo del Misal'}</span>
          <span>{seleccion.detalle}</span>
        </div>
        <p>
          Se sustituirán los marcadores, los ajustes, la preparación de la Misa y la última posición
          de lectura. Antes guardaremos una copia para poder volver atrás.
        </p>
        {estado && <p role="alert">{estado}</p>}
        <button type="button" className="hist-principal" disabled={esperando} onClick={restaurar}>
          {esperando ? 'Restaurando…' : 'Confirmar restauración'}
        </button>
        <button
          type="button"
          disabled={esperando}
          onClick={() => {
            elegir(null);
            informar('');
          }}
        >
          Cancelar
        </button>
      </section>
    );
  function ir(fecha) {
    informar('');
    if (fecha) marcar(fecha);
    verDia(fecha);
  }
  function revisar(fila) {
    hacer(async () => {
      const datos = await servicio.preparar(fila);
      elegir({ ...datos, fecha: fila.fecha, tipo: fila.tipo, dia: fila.dia });
    }, 'No se pudo abrir esta copia. Actualiza la lista o elige otra fecha.');
  }
  const grupos = agruparPorFecha(filas);
  const hoy = now();
  const ayer = adjacent(hoy, -1);
  const copias = grupos.get(dia) || [];
  return (
    <Calendario
      current={ultima}
      go={ir}
      label={dia ? 'Copias del ' + formatDate(dia, true) : 'Fechas de las copias'}
      busy={esperando}
      message={estado || aviso}
      refresh={consultar}
      refreshLabel="Actualizar lista"
      footer={
        <>
          <details className="ayuda-copias">
            <summary>
              <Icon name="chevron-right" /> Cómo se guardan las copias
            </summary>
            <p>{contenido}</p>
            <p>
              En este dispositivo se conservan 12 copias diarias, 12 manuales, el cambio anterior y
              3 previas a restaurar.
            </p>
            <p>
              Antes de borrar la app o cambiar de móvil, descarga una copia y guarda el archivo en
              un lugar privado.
            </p>
          </details>
          <div className="historial acciones-copias">
            <button type="button" className="hist-principal" disabled={esperando} onClick={crear}>
              Crear copia ahora
            </button>
            <div className="hist-archivos">
              <button
                type="button"
                disabled={esperando}
                onClick={() =>
                  hacer(
                    async () => descargar(await servicio.descargar()),
                    'No se pudo descargar la copia.',
                  )
                }
              >
                Descargar copia
              </button>
              <button type="button" disabled={esperando} onClick={() => archivo.current.click()}>
                Abrir archivo
              </button>
              <input
                hidden
                ref={archivo}
                aria-label="Seleccionar copia"
                type="file"
                accept=".json,application/json"
                onChange={recibir}
              />
            </div>
          </div>
        </>
      }
    >
      {estado && (
        <p className="aviso-copias" role="status">
          {estado}
        </p>
      )}
      {aviso && (
        <p className="aviso-copias" role="alert">
          {aviso}
        </p>
      )}
      {!dia && !filas.length && !aviso && (
        <p className="lead" role="status">
          {esperando ? 'Buscando copias…' : 'Todavía no hay copias.'}
        </p>
      )}
      {!dia ? (
        Array.from(grupos, ([fecha, filasDia]) => {
          const ultimaHora = hora.format(filasDia[0].fecha);
          const prefijo = fecha === hoy ? 'Hoy · ' : fecha === ayer ? 'Ayer · ' : '';
          return (
            <OpcionCalendario
              key={fecha}
              title={prefijo + formatDate(fecha, fecha.slice(0, 4) !== hoy.slice(0, 4))}
              current={fecha === ultima}
              detail={
                filasDia.length === 1
                  ? nombres[filasDia[0].tipo] + ' · ' + ultimaHora
                  : filasDia.length + ' copias · Última a las ' + ultimaHora
              }
              busy={esperando}
              action={() => ir(fecha)}
            />
          );
        })
      ) : (
        <>
          <button
            type="button"
            className="indice-link volver-fechas"
            onClick={() => ir(null)}
            disabled={esperando}
          >
            <Icon name="chevron-left" /> Todas las fechas
          </button>
          <h3 className="fecha-copias" aria-live="polite">
            {formatDate(dia, true)}
          </h3>
          {!copias.length && (
            <p role="status" className="lead">
              No hay copias de este día.
            </p>
          )}
          {copias.map((f) => (
            <OpcionCalendario
              key={f.id}
              title={hora.format(f.fecha) + ' · ' + nombres[f.tipo]}
              detail={f.detalle}
              busy={esperando}
              action={() => revisar(f)}
            />
          ))}
        </>
      )}
    </Calendario>
  );
}
