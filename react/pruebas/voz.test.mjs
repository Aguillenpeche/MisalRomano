import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { createPlayer } from '../src/lectura/voz.js';

function entorno(t, { elegida = '', apple = true, voces = [], hablar } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { document } = parseHTML(`<html><body>
    <div id="barra"></div><main class="pg on"><div id="lect">
    <section class="lx" id="primera"><h2>Primera lectura</h2><p class="tx">Texto de la primera.</p></section>
    <section class="lx" id="salmo"><h2>Salmo</h2><p class="tx">Respuesta del salmo.</p></section>
    <section class="lx" id="evangelio"><h2>Evangelio</h2><p class="tx">Texto del Evangelio.</p></section>
    </div></main></body></html>`);
  const page = document.querySelector('main');
  const nodos = [...page.querySelectorAll('h2, p')];
  for (const n of nodos) {
    n.getClientRects = () => [{}];
    n.getBoundingClientRect = () => ({ top: 150, bottom: 220 });
  }
  Object.defineProperty(document.getElementById('barra'), 'offsetHeight', { value: 40 });
  const frases = [], estados = [], avisos = [], acciones = [];
  let cancelando = false;
  const synth = {
    paused: false,
    speaking: false,
    getVoices: () => voces,
    speak(u) {
      acciones.push('leer');
      frases.push(u);
      if (cancelando) {
        acciones.push('perdida');
        return;
      }
      if (hablar) return hablar(u, frases.length, synth);
      this.speaking = true;
      u.onstart?.();
    },
    cancel() {
      acciones.push('cancelar');
      this.speaking = false;
      cancelando = true;
      const anterior = frases.at(-1);
      setTimeout(() => {
        cancelando = false;
        anterior?.onerror?.({ error: 'canceled' });
        anterior?.onend?.();
      }, 80);
    },
    pause() {
      this.paused = true;
    },
    resume() {
      this.paused = false;
    },
  };
  globalThis.document = document;
  globalThis.innerHeight = 800;
  globalThis.window = {
    speechSynthesis: synth,
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
  };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.innerHeight;
  });
  const player = createPlayer({
    continuous: apple,
    preferences: () => ({ voice: elegida, rate: 1.2 }),
    notice: (s) => avisos.push(s),
    onState: (s) => estados.push(s),
    previewStatus() {},
    scrollInto() {},
    currentPage: () => page,
  });
  return { player, synth, frases, nodos, estados, avisos, acciones, avanzar: (n = 350) => t.mock.timers.tick(n) };
}

test('El primer toque funciona aunque todavía no figure la voz guardada', (t) => {
  const { player, frases, avisos } = entorno(t, { elegida: 'es-antigua' });
  player.play();
  assert.equal(frases[0]?.lang, 'es-ES');
  assert.equal(frases[0].voice, undefined);
  assert.equal(frases[0].rate, 1.2);
  assert.ok(avisos.length);
});

test('Avanzar y volver con una cancelación asíncrona conserva la voz y sigue leyendo', (t) => {
  const voz = { lang: 'es-ES', voiceURI: 'es-1' };
  const { player, frases, acciones, estados, avanzar } = entorno(t, { elegida: 'es-1', voces: [voz] });
  player.play();
  player.move(1);
  avanzar();
  assert.equal(acciones.includes('perdida'), false);
  assert.equal(frases.at(-1).text, 'Texto de la primera.');
  player.move(-1);
  avanzar();
  assert.equal(frases.at(-1).text, 'Primera lectura');
  assert.equal(estados.at(-1), 'playing');
  assert.ok(frases.every((x) => x.voice === voz));
  assert.equal(acciones.includes('perdida'), false);
});

test('Varias pulsaciones rápidas solo reproducen el último destino', (t) => {
  const { player, frases, avanzar, acciones } = entorno(t);
  player.play();
  player.move(1);
  player.move(1);
  player.move(-1);
  player.move(1);
  avanzar();
  assert.equal(frases.length, 2);
  assert.equal(frases[1].text, 'Salmo');
  assert.deepEqual(acciones, ['leer', 'cancelar', 'leer']);
});

test('Desde una lectura se puede ir a las dos contiguas y no salir por el final', (t) => {
  const { player, frases, avanzar } = entorno(t);
  player.play('salmo');
  assert.equal(frases[0].text, 'Salmo');
  player.move(-1);
  avanzar();
  assert.equal(frases.at(-1).text, 'Texto de la primera.');
  for (let i = 0; i < 4; i++) {
    player.move(1);
    avanzar();
  }
  const ultima = frases.at(-1);
  assert.equal(ultima.text, 'Texto del Evangelio.');
  player.move(1);
  avanzar();
  assert.equal(frases.at(-1), ultima);
  assert.ok(player.active());
  ultima.onend();
  avanzar();
  assert.equal(player.busy(), false);
});

test('Pausar, reanudar, saltar desde pausa y detener anulan las órdenes antiguas', (t) => {
  const { player, frases, avanzar, synth } = entorno(t);
  player.play();
  player.pause();
  assert.ok(synth.paused);
  player.move(1);
  avanzar();
  assert.ok(!synth.paused);
  assert.equal(frases.at(-1).text, 'Texto de la primera.');
  player.move(1);
  player.pause();
  avanzar(8000);
  assert.equal(frases.length, 2);
  player.pause();
  avanzar();
  assert.equal(frases.at(-1).text, 'Salmo');
  player.move(1);
  player.stop();
  avanzar(10000);
  assert.equal(frases.length, 3);
  assert.ok(!player.busy());
});

test('Si el motor no responde, intenta recuperar una vez y nunca se queda en reproducción ficticia', (t) => {
  const { player, frases, avisos, avanzar } = entorno(t, { hablar() {} });
  player.play();
  for (let n = 0; n < 30; n++) avanzar(500);
  assert.equal(frases.length, 2);
  assert.equal(frases[0].text, frases[1].text);
  assert.ok(!player.busy());
  assert.ok(avisos.length);
});

test('Cada fragmento conserva el texto, con o sin avisos de límite de palabra', (t) => {
  const { player, frases, avanzar, nodos } = entorno(t);
  nodos[1].textContent = 'Un pasaje de prueba con dos frases. La segunda es algo más larga. '.repeat(60).trim();
  player.play();
  for (let i = 0; player.busy() && i < 100; i++) {
    frases[i].onend();
    avanzar();
  }
  assert.ok(!player.busy());
  assert.ok(frases.every((x) => x.text.length <= 350));
  assert.equal(frases.map((x) => x.text).join(' '), nodos.map((x) => x.innerText).join(' '));
});

test('Si el teléfono ignora la pausa, corta el fragmento y lo recupera al reanudar', (t) => {
  const { player, synth, frases, avanzar, estados } = entorno(t);
  synth.pause = () => {};
  player.play();
  player.pause();
  avanzar(240);
  assert.equal(synth.speaking, false);
  assert.equal(estados.at(-1), 'paused');
  player.pause();
  avanzar();
  assert.equal(frases[0].text, frases[1].text);
  assert.equal(synth.speaking, true);
});

test('El aviso de un fallo tardío no puede cancelar otra frase ni una pausa', (t) => {
  const { player, frases, avanzar, estados } = entorno(t);
  player.play();
  frases[0].onend();
  avanzar();
  frases[0].onerror({ error: 'interrupted' });
  assert.equal(estados.at(-1), 'playing');
  player.pause();
  frases[1].onend();
  avanzar(5000);
  assert.equal(estados.at(-1), 'paused');
  assert.equal(frases.length, 2);
  player.pause();
  avanzar();
  assert.equal(frases[1].text, frases[2].text);
});

test('El menú que sigue al Evangelio no se anuncia como parte de las lecturas', (t) => {
  const { player, frases, nodos, avanzar } = entorno(t);
  const titulo = document.createElement('h2');
  titulo.textContent = 'Durante la Misa';
  titulo.getClientRects = () => [{}];
  titulo.getBoundingClientRect = nodos[0].getBoundingClientRect;
  document.querySelector('main').append(titulo);
  player.play();
  for (let i = 0; i < nodos.length; i++) {
    frases[i].onend();
    avanzar();
  }
  assert.equal(frases.length, nodos.length);
  assert.ok(!player.active());
});

test('El motor puede soltar la frase anterior antes de iniciar la siguiente', (t) => {
  const { player, frases, avanzar } = entorno(t);
  player.play();
  frases[0].onend();
  assert.equal(frases.length, 1);
  avanzar(80);
  assert.equal(frases.length, 2);
  frases[1].onend();
  player.stop();
  avanzar();
  assert.equal(frases.length, 2);
});
