import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMotion } from '../src/lectura/movimiento.js';

function reader(reduced = false) {
  let tick;
  let time = 0;
  let finished = 0;
  const events = {};
  const view = {
    scrollY: 0,
    innerHeight: 700,
    document: { documentElement: { scrollHeight: 3500 } },
    performance: { now: () => time },
    matchMedia: () => ({ matches: reduced }),
    addEventListener(type, cb) {
      events[type] = cb;
    },
    scrollTo(x, y) {
      this.scrollY = y;
    },
    requestAnimationFrame(fn) {
      tick = fn;
      return 1;
    },
    cancelAnimationFrame() {
      tick = null;
    },
  };
  const page = { animate: () => ({ cancel() {} }) };
  const motion = createMotion(
    view,
    () => page,
    () => finished++,
  );
  return {
    motion,
    view,
    events,
    finished: () => finished,
    step(ms) {
      time += ms;
      const fn = tick;
      tick = null;
      fn?.(time);
    },
  };
}

test('El desplazamiento corto llega al destino de forma progresiva', () => {
  const { motion, view, step, finished } = reader();
  motion.move(540, true);
  step(85);
  assert(view.scrollY > 0 && view.scrollY < 540);
  const mid = view.scrollY;
  step(85);
  assert(view.scrollY > mid && view.scrollY < 540);
  step(300);
  assert.equal(view.scrollY, 540);
  assert.equal(motion.moving(), false);
  assert.equal(finished(), 1);
});

test('Un toque interrumpe el salto largo, sin arrastrar la posición a otra página', () => {
  const { motion, events, view, step, finished } = reader();
  motion.move(1800, true);
  step(40);
  events.touchstart();
  step(200);
  assert.equal(view.scrollY, 0);
  assert.equal(finished(), 0);
  motion.move(2600, true);
  step(35);
  assert.equal(view.scrollY, 0);
  step(100);
  assert.equal(view.scrollY, 2600);
  assert.equal(finished(), 1);
});

test('Reducir movimiento evita las animaciones y respeta los límites de la página', () => {
  const { motion, view } = reader(true);
  motion.move(4000, true);
  assert.equal(view.scrollY, 2800);
  assert.equal(motion.moving(), false);
  motion.move(-1, true);
  assert.equal(view.scrollY, 0);
});
