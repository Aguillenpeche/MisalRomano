// Un solo desplazamiento a la vez. Un toque o la rueda devuelven el control al lector.
export function createMotion(view, currentPage, settled) {
  let frame = null;
  let fade = null;
  const quiet = () => view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moving = () => frame !== null;
  function cancel() {
    if (moving()) view.cancelAnimationFrame(frame);
    frame = null;
    fade?.cancel();
    fade = null;
  }
  function clearSelection() {
    const selection = view.getSelection?.();
    if (selection && !selection.isCollapsed) selection.removeAllRanges();
  }
  function move(top, animate = false) {
    cancel();
    const maxY = Math.max(0, view.document.documentElement.scrollHeight - view.innerHeight);
    const end = Math.max(0, Math.min(top, maxY));
    const start = view.scrollY,
      distance = end - start;
    if (!animate || quiet() || Math.abs(distance) < 5) {
      view.scrollTo(0, end);
      return;
    }
    // Saltos de varias pantallas: cambiar de punto cuando la tinta está
    // atenuada. La barra fija permanece fuera de la transición.
    if (Math.abs(distance) > 1.15 * view.innerHeight) {
      const section = currentPage();
      const begin = view.performance.now();
      fade = section.animate?.([{ opacity: 1 }, { opacity: 0.09, offset: 0.3 }, { opacity: 1 }], {
        duration: 315,
        easing: 'linear',
      });
      const jump = (now) => {
        if (now - begin < 92) {
          frame = view.requestAnimationFrame(jump);
          return;
        }
        frame = null;
        if (section !== currentPage()) return;
        view.scrollTo(0, end);
        settled();
      };
      frame = view.requestAnimationFrame(jump);
      return;
    }
    const duration = Math.min(415, 240 + Math.abs(distance) * 0.22);
    const begin = view.performance.now();
    function step(now) {
      const t = Math.min((now - begin) / duration, 1);
      const eased = 1 - (1 - t) ** 3 * (1 + 2.4 * t);
      view.scrollTo(0, start + distance * eased);
      frame = t < 1 ? view.requestAnimationFrame(step) : null;
      if (!moving()) settled();
    }
    frame = view.requestAnimationFrame(step);
  }
  for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown'])
    view.addEventListener(type, cancel, { passive: true });
  return { move, cancel, clearSelection, quiet, moving };
}
