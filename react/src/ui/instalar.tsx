import { buscarActualizacion, vigilarActualizaciones } from '../actualizaciones.js';
import { useEffect, useRef, useState } from 'react';
import { formatDate } from '../lectura/utilidades.js';
import { Button } from './elementos';
type Prompt = Event & { prompt: () => Promise<void> };
// Recuperar en segundo plano la URL que conservan las instalaciones de iOS
// anteriores al fondo blanco. El servicio comparte la imagen con la URL nueva.
function prepararArranque() {
  if (!navigator.serviceWorker.controller) return;
  if (!/iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
  const enlaces = document.querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-startup-image"]');
  for (const enlace of enlaces) {
    if (!matchMedia(enlace.media).matches) continue;
    const anterior = new URL(enlace.href);
    anterior.pathname = anterior.pathname.replace('/arranque-blanco-', '/arranque-');
    anterior.search = '';
    fetch(anterior, { cache: 'reload', credentials: 'omit' }).catch(() => {});
    break;
  }
}

export function useInstall(vozEnUso: () => boolean) {
  const [status, setStatus] = useState('Preparando la copia en el dispositivo…');
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const registro = useRef<ServiceWorkerRegistration | null>(null);
  const [installed, setInstalled] = useState(
    () =>
      !!(navigator as Navigator & { standalone?: boolean }).standalone ||
      matchMedia('(display-mode: standalone)').matches,
  );
  useEffect(() => {
    const offer = (e: Event) => {
      e.preventDefault();
      setPrompt(e as Prompt);
    };
    const done = () => {
      setPrompt(null);
      setInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', done);
    const service = navigator.serviceWorker;
    let salir: (() => void) | undefined;
    let vigente = true;
    const register = async () => {
      if (!service || !window.isSecureContext || import.meta.env.DEV) {
        setStatus(
          'Abre la versión publicada desde Safari o Chrome para guardar el misal sin conexión.',
        );
        return;
      }
      try {
        service.addEventListener('controllerchange', prepararArranque);
        prepararArranque();
        const registration = await service.register('./sw.js', { scope: './', updateViaCache: 'none' });
        if (!vigente) return;
        registro.current = registration;
        salir = vigilarActualizaciones(registration, 'Misal Romano', vozEnUso);
        const check = async () => {
          if (registration.active?.state !== 'activated') return;
          const channel = new MessageChannel();
          channel.port1.onmessage = (e) => {
            setStatus(
              e.data
                ? 'Misal guardado para leer sin conexión.'
                : 'No se pudo completar la descarga. Abre otra vez con conexión.',
            );
            channel.port1.close();
          };
          registration.active.postMessage('ready', [channel.port2]);
        };
        const installing = registration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'redundant' && !registration.active)
            setStatus('Descarga incompleta. Abre otra vez con conexión.');
          void check();
        });
        if (registration.active) void check();
        else await service.ready.then(check);
      } catch {
        setStatus('No se pudo confirmar la copia sin conexión. Vuelve a abrir la app con internet.');
      }
    };
    void register();
    return () => {
      vigente = false;
      salir?.();
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', done);
      service?.removeEventListener('controllerchange', prepararArranque);
    };
  }, [vozEnUso]);
  return {
    status,
    prompt,
    installed,
    buscar: () => buscarActualizacion(registro.current, 'Misal Romano') as Promise<string>,
    install: async () => {
      if (prompt) {
        setPrompt(null);
        await prompt.prompt();
      }
    },
  };
}

export function Instalar({
  app,
  latest,
  close,
}: {
  app: ReturnType<typeof useInstall>;
  latest?: string;
  close: () => void;
}) {
  return (
    <>
      {app.installed ? (
        <p className="lead">El misal se está usando como aplicación.</p>
      ) : (
        <>
          {app.prompt && (
            <Button action={app.install} icon="download" style="btn principal full">
              Instalar en el dispositivo
            </Button>
          )}
          <p className="smalltitle">iPhone y iPad</p>
          <p className="lead">
            En Safari, pulsa Compartir y elige «Añadir a pantalla de inicio». Si aparece «Abrir como app
            web», déjalo activado. Pulsa «Añadir».
          </p>
          <p className="smalltitle">Android</p>
          <p className="lead">
            En el menú de Chrome selecciona «Instalar aplicación» o «Añadir a pantalla de inicio».
          </p>
        </>
      )}
      <p role="status" className="mensaje">
        {app.status}
      </p>
      <p className="lead">
        Puedes consultar el Ordinario, los prefacios y las plegarias sin cobertura tras la primera
        descarga. Las lecturas guardadas siguen disponibles. Para consultar las antífonas y oraciones del día y los documentos de la CEE necesitas conexión.
      </p>
      <p className="lead">
        {latest
          ? 'Última fecha guardada con lecturas · ' + formatDate(latest, true)
          : 'Sin lecturas diarias guardadas.'}
      </p>
      <p className="lead">
        Los marcadores y los ajustes se guardan en este dispositivo, por separado de la edición
        original.
      </p>
      <Button style="btn principal full" action={close} icon="check">
        Entendido
      </Button>
    </>
  );
}
