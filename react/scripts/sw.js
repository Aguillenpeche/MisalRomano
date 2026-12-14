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
  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(name);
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
