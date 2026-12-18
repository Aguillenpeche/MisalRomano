import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('La versión elegida sobrevive al cierre y solo se cambia por una descarga completa y confirmada', async () => {
  const scope = 'https://ejemplo.test/app/';
  const prefijo = 'app:' + scope + ':';
  const memoria = new Map();
  const caches = {
    keys: async () => [...memoria.keys()],
    delete: async (k) => memoria.delete(k),
    async open(k) {
      if (!memoria.has(k)) memoria.set(k, new Map());
      const c = memoria.get(k);
      return {
        match: async (url) => c.get(url)?.clone(),
        put: async (url, valor) => c.set(url, valor),
        keys: async () => Array.from(c.keys(), (url) => ({ url })),
      };
    },
  };
  let ventanas = [{}];
  const self = { registration: { scope }, clients: { claim() {}, matchAll: async () => ventanas }, addEventListener() {} };
  const codigo = readFileSync('dist/sw.js', 'utf8');
  function iniciar(numero) {
    // Se vuelve a ejecutar el servicio desde cero, manteniendo solo las cachés del navegador.
    const crear = runInNewContext(codigo + '\ngestionarVersiones', { self, URL, Response, caches });
    return crear(prefijo, prefijo + numero, [scope, scope + numero + '.js']);
  }
  async function preparar(numero) {
    const cache = await caches.open(prefijo + numero);
    for (const url of [scope, scope + numero + '.js']) await cache.put(url, new Response(numero));
  }
  async function preguntar(servicio, version) {
    let respuesta, tarea;
    servicio.mensaje({
      data: version ? { tipo: 'instalar-version', version } : { tipo: 'consultar-version' },
      ports: [{ postMessage: (valor) => { respuesta = valor; } }],
      waitUntil: (p) => { tarea = p; },
    });
    await tarea;
    return respuesta;
  }
  await preparar('a');
  const primera = iniciar('a');
  await primera.activar();
  assert.equal((await preguntar(primera)).version, undefined);
  await preparar('b');
  const segunda = iniciar('b');
  await segunda.activar();
  assert.equal((await preguntar(segunda)).version, prefijo + 'b');
  const reabierta = iniciar('b');
  assert.equal((await reabierta.elegida()).nombre, prefijo + 'a');
  assert.equal((await preguntar(reabierta)).version, prefijo + 'b');
  await preparar('c');
  const tercera = iniciar('c');
  await tercera.activar();
  assert.ok(memoria.has(prefijo + 'a'));
  assert.ok(!memoria.has(prefijo + 'b'));
  assert.equal((await preguntar(tercera, prefijo + 'b')).ok, false);
  memoria.get(prefijo + 'c').delete(scope);
  assert.equal((await preguntar(tercera, prefijo + 'c')).ok, false);
  assert.equal((await tercera.elegida()).nombre, prefijo + 'a');
  await preparar('c');
  assert.equal((await preguntar(tercera, prefijo + 'c')).ok, true);
  assert.equal((await iniciar('c').elegida()).nombre, prefijo + 'c');
  assert.equal((await preguntar(iniciar('c'))).version, undefined);
  // Con la app abierta no cambia sola; al abrirla desde cero, sin ventanas, usa la versión nueva completa.
  await preparar('d');
  const cuarta = iniciar('d');
  await cuarta.activar();
  await cuarta.alAbrir();
  assert.equal((await cuarta.elegida()).nombre, prefijo + 'c');
  ventanas = [];
  await cuarta.alAbrir();
  assert.equal((await cuarta.elegida()).nombre, prefijo + 'd');
  memoria.get(prefijo + 'd').delete(scope);
  await preparar('e');
  const quinta = iniciar('e');
  memoria.get(prefijo + 'e').delete(scope);
  await quinta.alAbrir();
  assert.equal((await quinta.elegida()).nombre, prefijo + 'd');
});
