import { changePage, reveal, toggleDetails } from './transiciones';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { book, keep, parseRoute, read, routes, type Route, type Position } from './modelo';
import { plain, formatDate, clamp } from './lectura/utilidades.js';
import { createMotion } from './lectura/movimiento.js';
import { prepareText } from './lectura/texto.js';

type Mode = 'first' | 'tab' | 'back' | 'forward';
const page = () => document.querySelector<HTMLElement>('.pg.on')!;
const mini = () => page()?.querySelector<HTMLElement>('nav.mini:not(.pfb)');
const bar = () => document.getElementById('barra')!;
const motion = createMotion(window, page, () => window.dispatchEvent(new Event('scroll')));
const positions = new Map<string, number>();
const expanded = new Set<number>();
history.scrollRestoration = 'manual';

export function scrollInto(element: HTMLElement, animate = false) {
  const details = element.closest('details');
  if (details) details.open = true;
  const box = element.getBoundingClientRect();
  const previous = element.previousElementSibling?.getBoundingClientRect();
  const gap = previous?.height ? clamp(box.top - previous.bottom, 0, 18) : 18;
  motion.move(
    Math.ceil(scrollY + box.top - bar().offsetHeight - (mini()?.offsetHeight || 0) - gap),
    animate,
  );
}
const nodes = () =>
  Array.from(
    page().querySelectorAll<HTMLElement>(
      'h2[id],p.tx[id],p.vr[id],p.cita[id],p.rub[id],p.note[id],.bul li[id]',
    ),
  );
function atTop(points: HTMLElement[]) {
  if (scrollY < 12 || !points.length) return;
  const edge = bar().offsetHeight + (mini()?.offsetHeight || 0) + 18;
  let l = 0,
    r = points.length;
  while (l < r) {
    const i = (l + r) >> 1;
    if (points[i].getBoundingClientRect().bottom < edge) l = i + 1;
    else r = i;
  }
  return points[l] ?? points.at(-1);
}

function point({ key, day }: Route, points: HTMLElement[]): Position {
  const node = atTop(points);
  const title =
    key === 'guia' ? 'Santa Misa' : key === 'lecturas' ? formatDate(day) : book.chapters[key]?.title;
  const dated = key === 'guia' || key === 'c03';
  let h = node?.closest('.lx,.pref')?.querySelector('h2') ?? (node?.matches('h2') ? node : null);
  if (node && !h)
    for (const e of page().querySelectorAll<HTMLElement>('h2[id]'))
      if (e.compareDocumentPosition(node) & 4) h = e;
  const extra = plain(h?.textContent);
  const text = node === h ? '' : plain(node?.textContent);
  return {
    label: extra && extra !== title ? title + ' · ' + extra : title,
    href: dated
      ? key + '/' + day + (node?.id ? '--' + node.id : '')
      : key + (node?.id ? '/' + node.id : key === 'lecturas' ? '/' + day : ''),
    snippet: text.length > 110 ? text.slice(0, 110) + '…' : text,
  };
}

function trackSections() {
  const nav = mini();
  const rail = nav?.querySelector('ol');
  const links = Array.from(nav?.querySelectorAll('a') || []);
  const targets = links.map((a) => document.getElementById(a.hash.split('/').pop()!));
  const btn = document.getElementById('focus')!;
  btn?.classList.remove('retraido');
  let lastY = scrollY,
    selected = -1;
  return () => {
    const dy = scrollY - lastY;
    if (Math.abs(dy) > 6 || scrollY < 30) {
      btn?.classList.toggle(
        'retraido',
        dy > 0 && scrollY > 95 && scrollY + innerHeight < document.documentElement.scrollHeight - 60,
      );
      lastY = scrollY;
    }
    if (!nav || !rail || !links.length || motion.moving()) return;
    const limit = nav.getBoundingClientRect().bottom + 40;
    let active = 0;
    targets.forEach((n, i) => {
      if (n && n.getBoundingClientRect().top <= limit) active = i;
    });
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) active = links.length - 1;
    if (active === selected) return;
    selected = active;
    links.forEach((a, i) => {
      a.classList.toggle('on', i === active);
      if (i === active) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    const target = links[active].getBoundingClientRect(),
      r = rail.getBoundingClientRect();
    if (target.left < r.left + 8 || target.right > r.right - 8)
      rail.scrollTo({
        left: rail.scrollLeft + target.left - r.left - (rail.clientWidth - target.width) / 2,
        behavior: motion.quiet() ? 'auto' : 'smooth',
      });
  };
}

export function useNavigation(today: string, daily: unknown, source: string, onLeave: () => void) {
  const [visit, setVisit] = useState<{ hash: string; mode: Mode; top?: number }>(() => ({
    hash: location.hash,
    mode: 'first',
  }));
  const current = parseRoute(visit.hash, today);
  const { key, anchor, day, route, reading } = current;
  const last = useRef<Position | null>(read('ultima', null));
  const points = useRef<HTMLElement[]>([]);
  const previous = history.state?.from?.split('/')[0];
  const back =
    (/^p[ef]\d/.test(key) && previous === 'c04') || (key === 'lecturas' && previous === 'c03')
      ? [previous, 'Volver']
      : route.back;
  const title = key === 'lecturas' && day !== today ? 'Lecturas' : route.t;
  const dated = ['guia', 'lecturas', 'c03'].includes(key);
  const address = dated ? key + day : key;
  const getPoints = () => (key === 'guia' ? nodes() : points.current);
  const getPoint = () => point(current, getPoints());
  function save() {
    if (reading && getPoints().length) {
      last.current = { ...getPoint(), dia: today };
      keep('ultima', last.current);
      if (key === 'guia' && !page()?.hasAttribute('data-final')) {
        const node = atTop(getPoints());
        keep('punto-misa', {
          dia: today,
          fecha: day,
          href: last.current.href,
          top: node?.getBoundingClientRect().top ?? 0,
          width: innerWidth,
          scroll: scrollY,
        });
      }
    }
    positions.set(address, scrollY);
    history.replaceState({ ...history.state, top: scrollY }, '', location.href);
  }
  function go(path: string, mode: Exclude<Mode, 'first'> = 'forward') {
    if (
      key === 'c03' &&
      day !== today &&
      path.startsWith('c03/') &&
      !path.includes('--') &&
      !/^c03\/\d/.test(path)
    )
      path = 'c03/' + day + '--' + path.slice(4);
    if (!/^[a-z0-9/-]+$/i.test(path) || !Object.hasOwn(routes, path.split('/')[0])) return;
    motion.cancel();
    motion.clearSelection();
    save();
    onLeave();
    const target = parseRoute(path, today);
    const same = target.key === key && (!dated || target.day === day);
    if (!same) history.pushState({ from: key }, '', '#' + path);
    else history.replaceState({ ...history.state, top: null }, '', '#' + path);
    if (same) {
      const element = target.anchor && document.getElementById(target.anchor);
      if (element && page().contains(element)) scrollInto(element, true);
      else if (mode === 'tab' || !target.anchor) motion.move(0, true);
      setVisit({ hash: '#' + path, mode, top: undefined });
      return;
    }
    const restore = (mode === 'back' || mode === 'tab') && !target.anchor && target.key !== 'lecturas';
    const apply = () =>
      setVisit({ hash: '#' + path, mode, top: restore ? positions.get(target.key) : undefined });
    changePage(key === 'lecturas' && target.key === key && target.day < day ? 'back' : mode, apply);
  }
  function backToParent() {
    if (!back) return;
    if (previous === back[0] && window.top === window) {
      save();
      history.back();
    } else go(back[0], 'back');
  }
  function follow(e: MouseEvent) {
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      !(e.target instanceof Element)
    )
      return;
    const summary = e.target.closest<HTMLElement>('details.grp > summary,details.latin > summary');
    if (summary && toggleDetails(summary)) {
      e.preventDefault();
      return;
    }
    const a = e.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) {
      if (e.target.closest('main') && !e.target.closest('button,input,select,summary'))
        document.getElementById('focus')?.classList.remove('retraido');
      return;
    }
    e.preventDefault();
    if (a.classList.contains('back')) return backToParent();
    if (a.classList.contains('skip'))
      return document.getElementById('contenido')?.focus({ preventScroll: true });
    go(a.hash.slice(1), a.closest('.tabs') ? 'tab' : 'forward');
  }
  const life = useRef({ onLeave, save, backToParent });
  useLayoutEffect(() => {
    life.current = { onLeave, save, backToParent };
  });
  useEffect(() => {
    function pop() {
      if ((location.hash || '#index') === visit.hash && history.state?.top == null) return;
      motion.cancel();
      life.current.onLeave();
      const next = { hash: location.hash, mode: 'back' as const, top: history.state?.top };
      changePage('back', () => setVisit(next));
    }
    const hide = () => life.current.save();
    const visibility = () => {
      if (document.hidden) hide();
    };
    window.addEventListener('hashchange', pop);
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('hashchange', pop);
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [visit.hash]);
  useEffect(() => {
    if (
      !matchMedia('(display-mode: standalone)').matches &&
      !(navigator as Navigator & { standalone?: boolean }).standalone
    )
      return;
    let start: Touch | undefined;
    const down = (e: TouchEvent) => {
      start = undefined;
      if (
        e.touches.length === 1 &&
        e.touches[0].clientX < 24 &&
        !document.querySelector('dialog[open],#ajustes') &&
        !(e.target as Element).closest('nav.mini,button,select,input,summary')
      )
        start = e.touches[0];
    };
    const up = (e: TouchEvent) => {
      if (!start) return;
      const end = e.changedTouches[0];
      if (end.clientX - start.clientX > innerWidth * 0.3 && Math.abs(start.clientY - end.clientY) < 35)
        life.current.backToParent();
      start = undefined;
    };
    const cancel = () => {
      start = undefined;
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchend', up, { passive: true });
    window.addEventListener('touchcancel', cancel);
    return () => {
      window.removeEventListener('touchstart', down);
      window.removeEventListener('touchend', up);
      window.removeEventListener('touchcancel', cancel);
    };
  }, []);
  const content = key === 'lecturas' || key === 'guia' ? daily : null;
  const edition = key === 'lecturas' || key === 'guia' ? source : null;
  const lastVisit = useRef<typeof visit | null>(null);
  const previousPage = useRef('');
  useLayoutEffect(() => {
    document.body.classList.toggle('home', key === 'index');
    document.title = title + ' · Misal Romano';
    const section = page();
    // Al volver de un prefacio hay que desplegar sus grupos antes de restaurar la altura.
    const groups = section.querySelectorAll<HTMLDetailsElement>('details.grp');
    groups.forEach((g, i) => {
      g.open = expanded.has(i);
    });
    if (reading) prepareText(section);
    points.current = reading ? nodes() : [];
    const same = previousPage.current === address;
    let cancelled = false;
    if (!same || visit.mode === 'back' || lastVisit.current === visit) {
      const target = anchor ? document.getElementById(anchor) : null;
      const resume =
        key === 'guia' && !same && visit.mode !== 'back'
          ? read<{
              dia: string;
              fecha: string;
              href: string;
              top: number;
              width: number;
              scroll: number;
            } | null>('punto-misa', null)
          : null;
      const resumeId = resume?.href?.split('--')[1];
      const savedNode = resumeId ? document.getElementById(resumeId) : null;
      if (!same && visit.top != null) window.scrollTo(0, visit.top);
      else if (
        resume &&
        resume.dia === today &&
        resume.fecha === day &&
        (visit.mode === 'first' || !anchor || resumeId === anchor) &&
        (savedNode || !resumeId)
      ) {
        const restore = () => {
          if (savedNode)
            window.scrollBy(
              0,
              savedNode.getBoundingClientRect().top -
                (resume.width === innerWidth ? resume.top : bar().offsetHeight + 14),
            );
          else window.scrollTo(0, resume.scroll);
        };
        restore();
        const y = scrollY;
        void document.fonts.ready.then(() => {
          if (!cancelled && Math.abs(scrollY - y) < 2) restore();
        });
      } else if (target && section.contains(target)) {
        scrollInto(target, same);
        if (visit.mode === 'first' && !same) {
          const initial = scrollY;
          void document.fonts.ready.then(() => {
            if (!cancelled && target.isConnected && Math.abs(scrollY - initial) < 2) scrollInto(target);
          });
        }
      } else if (!same) window.scrollTo(0, 0);
      if (!same && visit.mode !== 'first' && !motion.quiet()) {
        reveal(section, visit.mode);
      }
    }
    const update = trackSections();
    previousPage.current = address;
    lastVisit.current = visit;
    let frame = 0,
      timer = 0;
    const scroll = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          update();
        });
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!document.querySelector('dialog[open]')) life.current.save();
      }, 240);
    };
    update();
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', scroll);
    return () => {
      cancelled = true;
      groups.forEach((g, i) => {
        if (g.open) expanded.add(i);
        else expanded.delete(i);
      });
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', scroll);
    };
  }, [address, visit, content, title, edition]);
  return { current, title, back, follow, go, last, point: getPoint, top: () => atTop(getPoints()) };
}
