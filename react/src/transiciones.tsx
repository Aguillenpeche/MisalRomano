import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import './transiciones.css';

type Direction = 'forward' | 'back' | 'tab';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let pending: ViewTransition | undefined;
const ease = 'cubic-bezier(.22,.75,.22,1)';

function interrupt() {
  pending?.skipTransition();
}
for (const type of ['pointerdown', 'wheel', 'keydown', 'touchstart'])
  window.addEventListener(type, interrupt, { passive: true, capture: true });
reduced.addEventListener('change', interrupt);

// El navegador limita las dos imágenes al área visible. Las barras tienen
// una capa fija propia, incluso al pasar de un capítulo largo a la portada.
export function changePage(direction: Direction, update: () => void) {
  const root = document.documentElement;
  if (
    reduced.matches ||
    document.hidden ||
    !document.startViewTransition ||
    document.querySelector('dialog[open],#ajustes')
  ) {
    update();
    return;
  }
  if (pending) interrupt();
  root.dataset.paso = direction;
  let transition: ViewTransition;
  try {
    transition = document.startViewTransition(() => flushSync(update));
  } catch {
    delete root.dataset.paso;
    update();
    return;
  }
  pending = transition;
  function clear() {
    if (pending !== transition) return;
    pending = undefined;
    delete root.dataset.paso;
  }
  transition.ready.catch(() => {}); // Interrumpir una transición es una acción normal.
  transition.finished.then(clear, clear);
}

// Alternativa para navegadores sin capturas y para los saltos desde un menú.
export function reveal(section: HTMLElement, direction: Direction) {
  if (reduced.matches || document.documentElement.dataset.paso) return;
  const from =
    direction === 'tab' ? 'translateY(7px)' : `translateX(${direction === 'back' ? -30 : 30}px)`;
  section.animate?.(
    [
      { opacity: 0, transform: from },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 340, easing: ease },
  );
}

// Mantener solo el panel que sale durante su último fotograma. Reabrirlo
// cancela la retirada pendiente y evita que se cierre el nuevo panel.
export function Presencia({ children }: { children: ReactElement | false | null | undefined }) {
  const [saved, save] = useState<ReactElement | null>(null);
  useLayoutEffect(() => {
    if (children) {
      if (children !== saved) save(children);
      return;
    }
    if (!saved) return;
    if (reduced.matches) {
      save(null);
      return;
    }
    const timeout = window.setTimeout(() => save(null), 215);
    return () => clearTimeout(timeout);
  }, [children, saved]);
  if (!children && !saved) return null;
  return (
    <div
      className={children ? 'emergente' : 'emergente saliendo'}
      inert={!children}
      onAnimationEnd={(e) => {
        if (!children && e.animationName === 'retirar-panel') save(null);
      }}
      onClickCapture={(e) => {
        if (!children) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {children || saved}
    </div>
  );
}

export function Indicador({ active, focus }: { active: string; focus: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const line = ref.current!;
    const tab = line.parentElement!.querySelector<HTMLElement>('a.on');
    if (!tab) return;
    const move = () => {
      if (!tab.offsetWidth) return;
      const width = Math.min(46, Math.round(tab.offsetWidth * 0.78));
      line.style.width = width + 'px';
      line.style.transform = `translateX(${Math.round(tab.offsetLeft + (tab.offsetWidth - width) / 2)}px)`;
    };
    move();
    const resize = new ResizeObserver(move);
    resize.observe(tab);
    resize.observe(line.parentElement!);
    return () => resize.disconnect();
  }, [active, focus]);
  return <span aria-hidden="true" className="indicador" ref={ref} />;
}

const disclosure = new WeakMap<HTMLDetailsElement, Animation>();
export function toggleDetails(summary: HTMLElement) {
  const details = summary.closest('details');
  if (!details || reduced.matches || !details.animate) return false;
  const start = details.getBoundingClientRect().height;
  const prior = disclosure.get(details);
  const opening = prior ? details.dataset.abriendo !== 'true' : !details.open;
  prior?.cancel();
  details.open = opening;
  const end = details.getBoundingClientRect().height;
  details.open = true;
  details.dataset.abriendo = String(opening);
  const animation = details.animate(
    [
      { height: start + 'px', overflow: 'hidden' },
      { height: end + 'px', overflow: 'hidden' },
    ],
    {
      easing: ease,
      duration: opening ? 310 : 225,
    },
  );
  disclosure.set(details, animation);
  animation.onfinish = () => {
    if (disclosure.get(details) !== animation) return;
    disclosure.delete(details);
    delete details.dataset.abriendo;
    details.open = opening;
    window.dispatchEvent(new Event('scroll'));
  };
  return true;
}
