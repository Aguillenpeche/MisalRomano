// Se ejecuta después de cerrar las dos ediciones existentes y sus listas de caché.
import { arranqueEsencial } from './menus/Arranque.mjs';
import { resolve } from 'node:path';
import { build } from 'vite';
import { readFileSync, copyFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const titulo = 'Misal Esencial';

export async function compilar(dir, servicio) {
  execFileSync(
    process.execPath,
    ['node_modules/typescript/bin/tsc', '--project', 'esencial/tsconfig.json'],
    { stdio: 'inherit' },
  );
  await build({
    define: { 'import.meta.env.VITE_LECTURAS_URL': JSON.stringify('../../../lecturas.json') },
    plugins: [
      arranqueEsencial({
        blanco: ['#fff1ed', '#fff'], claro: ['#faeae3', '#faf5eb'], noche: ['#2b1d24', '#151519'],
      }),
      {
        name: 'misal-esencial',
        enforce: 'pre',
        resolveId(source, importer) {
          if (source === './transiciones' && importer === resolve('src/navegacion.ts'))
            return resolve('esencial/transiciones.ts');
        },
        load(id) {
          if (id !== resolve('package.json')) return;
          const pkg = JSON.parse(readFileSync(id, 'utf8'));
          pkg.version += '-esencial.10';
          return JSON.stringify(pkg);
        },
        transformIndexHtml: {
          order: 'pre',
          handler: (html) =>
            html
              .replace('./src/main.tsx', './esencial/main.tsx')
              .replace('<head>', '<head>\n    <meta name="robots" content="noindex,nofollow" />')
              .replace('name="theme-color" content="#ffffff"', 'name="theme-color" content="#fff1ed"')
              .replace(
                "fondo === 'noche' ? '#0e151f' : fondo === 'claro' ? '#faf6ef' : '#ffffff'",
                "fondo === 'noche' ? '#2b1d24' : fondo === 'claro' ? '#faeae3' : '#fff1ed'",
              )
              .replace('<title>La Santa Misa</title>', '<title>' + titulo + '</title>')
              .replace(
                'name="apple-mobile-web-app-title" content="Misal"',
                'name="apple-mobile-web-app-title" content="' + titulo + '"',
              )
              .replace('background-color: var(--paper, #fff);', 'background-color: var(--cielo, #fff);'),
        },
      },
    ],
    build: { outDir: dir, emptyOutDir: true, copyPublicDir: false },
  });
  for (const f of readdirSync('public').filter((f) =>
    /^(?:vino-|icon-).*\.png$|^licencias\.txt$/.test(f),
  ))
    copyFileSync('public/' + f, dir + '/' + f);
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  Object.assign(manifest, {
    name: titulo,
    short_name: titulo,
    theme_color: '#fff1ed',
    id: './',
    start_url: './',
    scope: './',
  });
  manifest.shortcuts[1] = { name: 'Seguir la Santa Misa', url: './#guia' };
  writeFileSync(dir + '/manifest.webmanifest', JSON.stringify(manifest, null, 2) + '\n');
  servicio(dir);
}
