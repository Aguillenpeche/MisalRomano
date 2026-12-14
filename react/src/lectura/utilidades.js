const $ = (s, p = document) => p.querySelector(s),
  $$ = (s, p = document) => Array.from(p.querySelectorAll(s)),
  el = (id) => document.getElementById(id);
const plain = (s) =>
  String(s || '')
    .replace(/\u00ad/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[℣℟]\s*/, '')
    .trim();
const fold = (s) =>
  plain(s)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const clamp = (v, l, h) => Math.max(l, Math.min(v, h));
const pad = (n) => String(n).padStart(2, '0');
const dateKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const now = () => dateKey(new Date());
const fromDate = (key) => new Date(key + 'T12:00:00');
const adjacent = (k, n) => {
  let d = fromDate(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};
const formatDate = (k, year = false) => {
  const s = fromDate(k).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: year ? 'numeric' : undefined,
  });
  return s[0].toUpperCase() + s.slice(1);
};
const fullDate = (k) =>
  /^\d{4}-\d\d-\d\d$/.test(k || '') && Number.isFinite(+fromDate(k)) && dateKey(fromDate(k)) === k;
export { $, $$, el, plain, fold, clamp, dateKey, now, fromDate, adjacent, formatDate, fullDate };
