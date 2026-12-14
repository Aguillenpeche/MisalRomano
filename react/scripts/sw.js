'use strict';
const base = self.registration.scope;
const prefix = 'misal-react:' + base + ':';
const name = prefix + '__HASH__';
const files = __FILES__;
const urls = files.map((f) => new URL(f, base).href);
async function install() {
  const cache = await caches.open(name);
  await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
}
self.addEventListener('install', (event) =>
  event.waitUntil(install().then(() => self.skipWaiting())),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(prefix) && k !== name)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('message', (event) => {
  if (event.data !== 'ready' || !event.ports[0]) return;
  event.waitUntil(
    (async () => {
      let ready = false;
      try {
        const cache = await caches.open(name);
        const saved = new Set((await cache.keys()).map((r) => r.url));
        if (!urls.every((url) => saved.has(url))) await install();
        ready = true;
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
  if (!portada && !urls.includes(href)) return;
  // La página y las imágenes de arranque se piden primero a la red: iOS guarda la imagen
  // de arranque al añadir la app, y una copia antigua de la caché la dejaba en blanco.
  const fresca = portada || href === base || href.endsWith('.html');
  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(name);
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
