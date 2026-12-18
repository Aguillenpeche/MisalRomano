'use strict';
const base = self.registration.scope;
const prefix = 'misal-react:' + base + ':';
const name = prefix + '__HASH__';
const files = __FILES__;
const urls = files.map((f) => new URL(f, base).href);
const versiones = gestionarVersiones(prefix, name, urls);
async function install() {
  const cache = await caches.open(name);
  await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
}
self.addEventListener('install', (event) =>
  event.waitUntil(install().then(() => self.skipWaiting())),
);
self.addEventListener('activate', (e) => e.waitUntil(versiones.activar()));
self.addEventListener('message', (event) => {
  if (versiones.mensaje(event)) return;
  if (event.data !== 'ready' || !event.ports[0]) return;
  event.waitUntil(
    (async () => {
      let ready = false;
      try {
        const actual = await versiones.elegida();
        ready = await versiones.completa(actual);
        if (!ready && actual.nombre === name) {
          await install();
          ready = true;
        }
      } catch {}
      event.ports[0].postMessage(ready);
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(base))
    return;
  const url = new URL(event.request.url);
  url.hash = '';
  url.search = '';
  // Un único registro en la caché para la ruta original y la actual.
  const portada = /^arranque-(?:blanco-)?(\d+x\d+)\.png$/.exec(url.href.slice(base.length));
  const href = portada
    ? base + 'arranque-blanco-' + portada[1] + '.png'
    : url.href === base + 'index.html' ? base : url.href;
  // Los paquetes de una versión aplazada pueden tener otros nombres.
  if (!portada && !urls.includes(href) && !href.startsWith(base + 'assets/')) return;
  // Solo las imágenes de arranque de iOS se renuevan siempre desde la red.
  const fresca = !!portada;
  const abrir = event.request.mode === 'navigate';
  event.respondWith(
    (async () => {
      try {
        if (abrir) await versiones.alAbrir();
        const cache = await caches.open((await versiones.elegida()).nombre);
        if (fresca) {
          try {
            const red = await Promise.race([
              fetch(href, { cache: 'no-cache', credentials: 'omit' }),
              new Promise((_, fallo) => setTimeout(() => fallo(Error('lenta')), 3500)),
            ]);
            if (red.ok) {
              try {
                await cache.put(href, red.clone());
              } catch {}
              return red;
            }
          } catch {}
        }
        const saved = await cache.match(href);
        if (saved) return saved;
        const reply = portada
          ? await fetch(url.href, { cache: 'reload', credentials: 'omit' })
          : await fetch(event.request);
        if (reply.ok)
          try {
            await cache.put(href, reply.clone());
          } catch {}
        return reply;
      } catch {
        return fetch(portada ? href : event.request);
      }
    })(),
  );
});

// El navegador puede activar un servicio nuevo en cuanto se cierran las ventanas.
// La versión que se abre se elige aparte, también tras cerrar la app o reiniciar iOS.
function gestionarVersiones(prefijo, nombre, archivos, lector = '') {
  const publicada = { nombre, archivos, lector };
  const registro = prefijo + 'seleccion';
  const clave = self.registration.scope + '__version-local__';
  let seleccion;

  async function guardar(version) {
    const cache = await caches.open(registro);
    await cache.put(clave, new Response(JSON.stringify(version)));
    seleccion = Promise.resolve(version);
    return version;
  }

  async function leer() {
    const cache = await caches.open(registro);
    const guardada = await cache.match(clave);
    if (guardada) {
      const datos = await guardada.json().catch(() => null);
      if (datos?.nombre?.startsWith(prefijo) && Array.isArray(datos.archivos) &&
          (await caches.keys()).includes(datos.nombre)) return datos;
    }
    // Primer uso o almacenamiento eliminado por el dispositivo.
    return guardar(publicada);
  }

  function elegida() {
    if (!seleccion) seleccion = leer().catch((error) => {
      seleccion = null;
      throw error;
    });
    return seleccion;
  }

  async function activar() {
    const anterior = await elegida();
    const conservar = [registro, nombre, lector, anterior.nombre, anterior.lector];
    const obsoletas = (await caches.keys()).filter((k) => k.startsWith(prefijo) && !conservar.includes(k));
    await Promise.all(obsoletas.map((k) => caches.delete(k)));
    await self.clients.claim();
  }

  async function completa(version) {
    const cache = await caches.open(version.nombre);
    const disponibles = new Set((await cache.keys()).map((r) => r.url));
    return version.archivos.every((url) => disponibles.has(url));
  }

  async function responder(datos) {
    const actual = await elegida();
    if (datos.tipo === 'instalar-version') {
      // Una confirmación pendiente no autoriza otra publicación posterior.
      if (datos.version !== nombre || !(await completa(publicada))) return { ok: false };
      await guardar(publicada);
      return { ok: true };
    }
    if (actual.nombre !== nombre && await completa(publicada)) return { version: nombre };
    return {};
  }

  // Al abrir la app desde cero, sin ninguna ventana suya abierta, se pasa a la versión
  // publicada si ya está completa. Con la app abierta se sigue preguntando antes de cambiar.
  async function alAbrir() {
    try {
      const actual = await elegida();
      if (actual.nombre === nombre) return;
      const abiertas = await self.clients.matchAll({ type: 'window' });
      if (abiertas.length === 0 && (await completa(publicada))) await guardar(publicada);
    } catch {}
  }

  function mensaje(e) {
    if (!['consultar-version', 'instalar-version'].includes(e.data?.tipo) || !e.ports[0]) return false;
    e.waitUntil(responder(e.data).catch(() => ({ ok: false })).then((datos) => e.ports[0].postMessage(datos)));
    return true;
  }
  return { activar, elegida, completa, mensaje, alAbrir };
}
