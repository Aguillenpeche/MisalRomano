import type { Preferencia } from './fondo';
import rawBook from './generado/libro.json?raw';
import { defaultSource } from './lectura/lecturas.js';
import { routeInfo } from './lectura/rutas.js';
import { fullDate, fold, plain } from './lectura/utilidades.js';
import { SCREEN_READER } from './lectura/voz.js';

export type NodeData =
  | string
  | [string, { id?: string; className?: string; [key: string]: unknown }, NodeData[]];
export type Page = { title: string; body: NodeData[] };
export type Link = { label: string; href: string };
export type Position = Link & { snippet?: string; dia?: string };
export type Plan = { day: string; pf: string; pe: string };
export type Verse = string | { r: string };
export type Reading = { tipo: string; cita?: string; texto: Verse[]; fin?: string };
export type Day = { titulo?: string; lecturas: Reading[] };
export type Days = Record<string, Day & { mcd?: Day }>;
export type Prefs = {
  theme: Preferencia;
  align: 'left' | 'justify';
  line: number;
  scale: number;
  voice: string;
  rate: number;
  source: 'cr' | 'mcd';
  mostrarPropio: boolean;
};
export type DialogName =
  | 'version'
  | 'elegirPF'
  | 'elegirPE'
  | 'momentos'
  | 'more'
  | 'copias'
  | 'calendar'
  | 'search'
  | 'plan'
  | 'saved'
  | 'advanced'
  | 'screen'
  | 'install'
  | 'jump';
export const book: {
  chapters: Record<string, Page>;
  prefaces: Link[];
  prayers: Link[];
  home: { href: string; number: string; title: string; hint: string }[];
} = JSON.parse(rawBook);
export const routes: Record<string, { t: string; cur: string; back: string[] | null }> = routeInfo;
export function parseRoute(hash: string, today: string) {
  const [name, fragment = ''] = hash.replace(/^#/, '').split('/');
  const key = Object.hasOwn(routes, name) ? name : 'index';
  const dated = /^(guia|c03)$/.test(key) && /^(\d{4}-\d\d-\d\d)(?:--|$)/.test(fragment);
  const anchor = dated ? fragment.slice(12) : fragment;
  const date = fragment.match(/\d{4}-\d\d-\d\d/)?.[0];
  const day = (dated || key === 'lecturas') && date && fullDate(date) ? date : today;
  const legacy = key === 'lecturas' && /^lx\d+$/.test(anchor);
  const target = legacy
    ? 'l-' + day + '-' + (Number(anchor.slice(2)) - 1)
    : /^[a-z0-9-]+$/i.test(anchor)
      ? anchor
      : '';
  return {
    key,
    anchor: target,
    day,
    route: routes[key],
    reading: key === 'guia' || key === 'lecturas' || /^(c|pe|pf)\d\d$/.test(key),
  };
}
export type Route = ReturnType<typeof parseRoute>;
export const prefix = 'misal-react-1:' + new URL('./', location.href).pathname + ':';
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(prefix + key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
export function keep(key: string, value: unknown) {
  try {
    const texto = JSON.stringify(value);
    if (localStorage.getItem(prefix + key) === texto) return true;
    localStorage.setItem(prefix + key, texto);
    if (['ajustes', 'marcas', 'ultima', 'preparacion'].includes(key))
      window.dispatchEvent(new Event('misal-guardado'));
    return true;
  } catch {
    return false;
  }
}
export const apple =
  /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    ? 'iPad'
    : /iPhone|iPod/.test(navigator.userAgent)
      ? 'iPhone'
      : '';
// Comprobar la disponibilidad sin crear el lector de voz de WebKit.
export const hasSpeech = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
export const audio = Boolean(hasSpeech || apple);
export const defaults: Prefs = {
  theme: 'auto',
  align: 'justify',
  source: defaultSource,
  mostrarPropio: true,
  scale: 1,
  line: 1.62,
  rate: 1,
  voice: !hasSpeech && apple ? SCREEN_READER : '',
};
export function choice(plan: Plan) {
  return [
    book.prefaces.find((x) => x.href === plan.pf),
    book.prayers.find((x) => x.href === plan.pe),
  ].filter((x): x is Link => !!x);
}
export type Hit = Link & { text: string; norm: string };
function textOf(node: NodeData): string {
  return typeof node === 'string' ? node : node[0] === 'br' ? ' ' : node[2].map(textOf).join('');
}
let catalog: Hit[] | undefined;
export function searchIndex() {
  if (catalog) return catalog;
  const pool: Hit[] = [];
  for (const [key, { body, title }] of Object.entries(book.chapters)) {
    if (!/\d\d$/.test(key)) continue;
    pool.push({ href: key, label: title, text: title, norm: fold(title) });
    let section = '';
    const visit = (node: NodeData) => {
      if (typeof node === 'string') return;
      const [tag, attrs, children] = node;
      if (tag === 'h2') section = plain(textOf(node));
      if (attrs.id && ['p', 'h2', 'li'].includes(tag)) {
        const text = plain(textOf(node));
        if (text)
          pool.push({
            href: key + '/' + attrs.id,
            label: title + (section && section !== text ? ' · ' + section : ''),
            text,
            norm: fold(text),
          });
      }
      children.forEach(visit);
    };
    body.forEach(visit);
  }
  catalog = pool;
  return pool;
}
