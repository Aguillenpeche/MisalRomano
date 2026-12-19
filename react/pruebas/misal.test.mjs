import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { parseHTML } from 'linkedom';
import { routeInfo } from '../src/lectura/rutas.js';
import { merge, chooseDay, psalm } from '../src/lectura/lecturas.js';
import { speechSession, createPlayer } from '../src/lectura/voz.js';
import { configurarGestos } from '../src/lectura/gestos.js';
const source = readFileSync('../index.html', 'utf8');
const { document } = parseHTML(source);
const { chapters, home, prayers, prefaces } = JSON.parse(
  readFileSync('src/generado/libro.json', 'utf8'),
);
const value = (n) => (typeof n === 'string' ? n : n[2].map(value).join(''));

test('Los 36 apartados conservan íntegramente el texto de la edición original', () => {
  assert.equal(Object.keys(chapters).length, 36);
  for (const [id, page] of Object.entries(chapters)) {
    const original = document.getElementById('p-' + id);
    assert.equal(page.body.map(value).join(''), original.textContent, id);
  }
  assert.equal(prayers.length, 10);
  assert.equal(prefaces.length, 93);
  assert.equal(home.length, 9);
  assert.ok(home.find((x) => x.href === 'c03').hint.endsWith('Oración de los fieles'));
  assert.ok(home.find((x) => x.href === 'c05').hint.endsWith('Oración después de la comunión'));
});

test('Cada acceso y cada marcador tienen un destino único', () => {
  const ids = new Map(),
    links = [...home, ...prayers, ...prefaces].map((l) => l.href);
  for (const [id, page] of Object.entries(chapters)) {
    function check(node) {
      if (typeof node === 'string') return;
      const [, attrs, children] = node;
      if (attrs.href) links.push(attrs.href.slice(1));
      if (attrs.id) {
        assert(!ids.has(attrs.id), attrs.id);
        ids.set(attrs.id, id);
      }
      children.forEach(check);
    }
    page.body.forEach(check);
  }
  for (const link of links) {
    const [page, anchor] = link.split('/');
    assert.ok(Object.hasOwn(routeInfo, page), link);
    if (anchor && page !== 'lecturas') assert.equal(ids.get(anchor), page, link);
  }
});

test('El Misal empieza con Misa de cada día y respeta la selección de Ciudad Redonda', () => {
  const date = '2026-12-15';
  const cr = { titulo: 'Ciudad Redonda', lecturas: [{ tipo: 'Salmo', texto: ['Uno'] }] };
  const mcd = { titulo: 'Misa de cada día', lecturas: [{ tipo: 'Salmo', texto: ['Dos'] }] };
  const items = { [date]: { ...cr, mcd } };
  assert.equal(chooseDay(items, date), mcd);
  assert.equal(chooseDay(items, date, 'cr'), items[date]);
  assert.equal(chooseDay({ [date]: cr }, date), cr);
  assert.equal(chooseDay({ [date]: { ...cr, mcd: { lecturas: [] } } }, date).titulo, cr.titulo);
  assert.equal(document.querySelector('#lectfb a.btn').getAttribute('href'), 'https://www.misadecadadia.es/read.html');
});

test('Las lecturas conservan la segunda fuente y las fechas con marcador', () => {
  const day = { titulo: 'Día', lecturas: [{ tipo: 'Salmo', texto: ['Texto'] }] };
  const items = { '2024-01-01': day };
  const dias = Object.fromEntries(
    Array.from({ length: 65 }, (_, i) => [
      new Date(2026, 1, i + 1, 12).toISOString().slice(0, 10),
      day,
    ]),
  );
  dias['2026-02-01'] = { ...day, mcd: { ...day, titulo: 'Otra fuente' } };
  const marks = [{ href: 'lecturas/2024-01-01' }, { href: 'lecturas/l-2026-02-01-0' }];
  merge(items, { dias }, true, marks);
  merge(items, { dias: { '2026-02-01': day } }, true, marks);
  assert.equal(chooseDay(items, '2026-02-01', 'mcd').titulo, 'Otra fuente');
  assert.equal(chooseDay(items, '2024-01-01', 'cr').titulo, 'Día');
  assert.equal(chooseDay(items, '2023-01-01', 'cr'), null);
  assert.deepEqual(psalm([{ r: 'El Señor' }, 'es mi pastor.']), [{ r: 'El Señor\nes mi pastor.' }]);
});

test('El móvil puede desplazar la página sin ampliar ni seleccionar los menús', () => {
  const win = new EventTarget();
  configurarGestos(win);
  for (const [type, count, allow] of [
    ['touchstart', 1, true],
    ['touchmove', 2, false],
    ['gesturestart', 2, false],
    ['selectstart', 1, false],
    ['click', 1, true],
  ]) {
    const e = new Event(type, { cancelable: true });
    e.touches = Array(count);
    assert.equal(win.dispatchEvent(e), allow);
  }
  win.tagName = 'INPUT';
  assert.equal(win.dispatchEvent(new Event('selectstart', { cancelable: true })), true);
});
test('En iPhone las dos frases se envían juntas y con la misma voz', (t) => {
  const selected = { name: 'Voz A', voiceURI: 'voz-a', lang: 'es-ES' },
    sent = [];
  class Phrase {
    constructor(text) {
      this.text = text;
    }
  }
  const synth = { getVoices: () => [selected], speak: (x) => sent.push(x), resume() {}, cancel() {} };
  globalThis.window = { speechSynthesis: synth, SpeechSynthesisUtterance: Phrase };
  t.after(() => delete globalThis.window);
  const player = createPlayer({
    preferences: () => ({ voice: 'voz-a', rate: 1 }),
    continuous: true,
    previewStatus: () => {},
  });
  player.testVoice();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].voice, selected);
  assert.equal(sent[0].text, 'El Señor esté con vosotros. Y con tu espíritu.');
  assert.equal(speechSession(synth, 'no-descargada', Phrase), null);
});

test('El manifiesto y la caché se limitan a esta edición, también sin conexión', async () => {
  const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.name, 'Misal Romano');
  assert.equal(manifest.short_name, 'Misal');
  assert.equal(manifest.id, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  const scope = 'https://ejemplo.test/MisalRomano/react/';
  const events = {},
    cached = new Set(),
    deleted = [];
  const cache = {
    addAll: (requests) =>
      requests.forEach((req) => {
        assert(req.url.startsWith(scope));
        const file = req.url.slice(scope.length) || 'index.html';
        assert(existsSync('dist/' + file), file);
        cached.add(req.url);
      }),
    keys: () => Array.from(cached, (url) => new Request(url)),
    match: (url) => (cached.has(url) ? 'local' : null),
    put: (url) => assert.equal(url, scope + '__version-local__'),
  };
  const self = {
    registration: { scope },
    clients: { claim() {} },
    skipWaiting() {},
    addEventListener: (k, fn) => (events[k] = fn),
  };
  const old = 'misal-react:' + scope + ':old';
  const caches = {
    open: () => cache,
    keys: () => [old, 'misa1-original', 'misal-movil:prueba', 'cesta-clara'],
    delete: (key) => deleted.push(key),
  };
  runInNewContext(readFileSync('dist/sw.js', 'utf8'), { URL, Request, Response, self, caches });
  let pending;
  const waitUntil = (p) => (pending = p);
  events.install({ waitUntil });
  await pending;
  events.activate({ waitUntil });
  await pending;
  assert.deepEqual(deleted, [old]);
  assert(cached.has(scope));
  const html = readFileSync('dist/index.html', 'utf8');
  assert.match(html, /name="apple-mobile-web-app-title" content="Misal"/);
  for (const m of html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g))
    assert(cached.has(scope + m[1]), m[1]);
  for (const f of ['', 'index.html', 'manifest.webmanifest', 'icon-192.png']) {
    let reply;
    events.fetch({ request: new Request(scope + f), respondWith: (v) => (reply = v) });
    assert.equal(await reply, 'local');
  }
  events.fetch({
    request: new Request(scope + '../lecturas.json'),
    respondWith: () => assert.fail('Las lecturas las gestiona la aplicación'),
  });
});

test('La aplicación original respeta la caché y la navegación de esta edición', async () => {
  const events = {},
    deleted = [];
  const scope = 'https://ejemplo.test/MisalRomano/';
  const self = {
    registration: { scope },
    clients: { claim() {} },
    addEventListener: (k, fn) => (events[k] = fn),
  };
  const caches = {
    keys: async () => ['misa1-anterior', 'misal-react:ejemplo', 'cesta-clara'],
    delete: (k) => deleted.push(k),
  };
  runInNewContext(readFileSync('../sw.js', 'utf8'), { self, caches, URL, location: new URL(scope) });
  let pending;
  events.activate({ waitUntil: (p) => (pending = p) });
  await pending;
  assert.deepEqual(deleted, ['misa1-anterior']);
  for (const path of ['react/', 'react/assets/app.js', 'react/manifest.webmanifest']) {
    events.fetch({
      request: new Request(scope + path),
      respondWith: () => assert.fail('La app original capturó ' + path),
    });
  }
});

test('Consultar y cerrar el Misal en silencio no pide el sintetizador ni con una voz guardada', (t) => {
  let solicitudes = 0;
  globalThis.window = {
    get speechSynthesis() {
      solicitudes++;
      return { getVoices: () => [], cancel: () => assert.fail('Orden de parada sin lectura') };
    },
  };
  t.after(() => delete globalThis.window);
  for (const voice of ['', 'guardada']) {
    const player = createPlayer({ preferences: () => ({ voice }) });
    player.stopPreview();
    player.pause();
    player.stop();
    assert.equal(player.busy(), false);
  }
  assert.equal(solicitudes, 0);
});

test('Solo se cancela la prueba de voz que se está reproduciendo', (t) => {
  const partes = [];
  let cancelaciones = 0;
  globalThis.window = {
    SpeechSynthesisUtterance: class {},
    speechSynthesis: {
      resume() {},
      speak: (x) => partes.push(x),
      cancel: () => cancelaciones++,
    },
  };
  t.after(() => delete globalThis.window);
  const player = createPlayer({
    continuous: true,
    preferences: () => ({ voice: '', rate: 1 }),
    previewStatus() {},
  });
  player.testVoice();
  assert.ok(player.busy());
  partes[0].onend();
  player.stop();
  assert.equal(cancelaciones, 0);
  player.testVoice();
  player.stop();
  partes[1].onend();
  player.stop();
  assert.equal(cancelaciones, 1);
  assert.equal(player.busy(), false);
});
