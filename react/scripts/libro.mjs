// Fuente única del Ordinario, los prefacios y las plegarias. No se ejecutan
// los scripts del documento original ni se admite HTML desde la red.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { plain } from '../src/lectura/utilidades.js';
import { routeInfo } from '../src/lectura/rutas.js';

const original = readFileSync('../index.html', 'utf8');
const out = 'src/generado/';
mkdirSync(out, { recursive: true });
for (const name of readdirSync('..').filter((x) => /^icon-.+\.png$/.test(x)))
  copyFileSync('../' + name, 'public/' + name);
copyFileSync(
  'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  out + 'manrope.woff2',
);
const signos = [...original.matchAll(/base64,([A-Za-z0-9+/=]{20000,})/g)]
  .map((m) => Buffer.from(m[1], 'base64'))
  .find((b) => b.toString('ascii', 0, 4) === 'wOFF' && b.length === 16636);
if (!signos) throw Error('No se encuentra la fuente de los signos litúrgicos');
writeFileSync(out + 'signos.woff', signos);

const { document } = parseHTML(original);
const tags = new Set(
  'a h1 h2 p nav section div header img b span small li ul ol br details summary'.split(' '),
);
function node(n) {
  if (n.nodeType === 3) return n.nodeValue;
  if (n.nodeType !== 1) return null;
  const tag = n.localName;
  if (!tags.has(tag)) throw Error('Elemento desconocido en el Misal: ' + tag);
  const props = {};
  for (const { name, value } of n.attributes) {
    if (name === 'class') props.className = value;
    else if (name === 'href' && /^#[\w/-]+$/.test(value)) props.href = value;
    else if (name === 'src' && /^data:image\/svg\+xml;base64,[\w+/=]+$/.test(value)) props.src = value;
    else if (name === 'style' && /^background:#[a-f\d]{6}$/i.test(value))
      props.style = { background: value.slice(11) };
    else if (/^(id|title|aria-label|aria-hidden|data-epub|alt)$/.test(name)) props[name] = value;
    else throw Error('Atributo desconocido en el Misal: ' + name);
  }
  if (n.matches('span.m[title]')) {
    props.role = 'img';
    props['aria-label'] = props.title;
  }
  return [tag, props, children(n)];
}
function children(el) {
  return Array.from(el.childNodes, node).filter((x) => x !== null);
}
const chapters = {},
  prefaces = [],
  prayers = [];
const home = Array.from(document.querySelectorAll('#p-index .list a.row'), (n) => {
  const href = n.getAttribute('href').slice(1);
  // El resumen de la portada original tiene un límite de caracteres.
  const sections = Array.from(
    document.querySelectorAll('#p-' + href + ' .mini:not(.pfb) a'),
    (a) => a.textContent,
  );
  return {
    href,
    title: n.querySelector('.t').firstChild.textContent,
    number: n.querySelector('.n')?.textContent || '',
    hint: sections.join(' · ') || n.querySelector('small')?.textContent || '',
  };
});
for (const [key, route] of Object.entries(routeInfo)) {
  if (['lecturas','index','guia','ciclos','celebracion'].includes(key)) continue;
  const page = document.getElementById('p-' + key);
  if (!page) throw Error('Falta el capítulo ' + key);
  const title =
    (/^pe0[1-4]$/.test(key) ? 'Plegaria ' : '') +
    (plain(page.querySelector('.ph h1')?.textContent) || route.t);
  if (/^pe\d/.test(key)) prayers.push({ href: key, label: title });
  for (const box of page.querySelectorAll('.pref'))
    prefaces.push({ label: plain(box.querySelector('h2').textContent), href: key + '/' + box.id });
  const texts = page.querySelectorAll('p.tx,p.vr,p.rub,p.note,.bul li,p.psub,h2');
  texts.forEach((element, i) => {
    if (!element.id) element.id = 't-' + key + '-' + i;
  });
  chapters[key] = { title, body: children(page) };
}
if (!home.length || prefaces.length !== 93 || prayers.length !== 10) throw Error('Libro incompleto');
writeFileSync(out + 'libro.json', JSON.stringify({ chapters, prefaces, prayers, home }));
console.log(
  'Misal preparado ·',
  Object.keys(chapters).length,
  'secciones ·',
  prefaces.length,
  'prefacios ·',
  prayers.length,
  'plegarias',
);
