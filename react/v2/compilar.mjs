// Se ejecuta en la copia de trabajo ya verificada del Misal litúrgico.
// Cada publicación usa su propio manifiesto, su propio ámbito y su propia caché.
import { readFileSync, writeFileSync, copyFileSync, renameSync, rmSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const leer = archivo => readFileSync(archivo, 'utf8');

function editar(archivo, cambios, nuevo = archivo) {
  let texto = leer(archivo);
  for (const [antes, despues] of cambios) {
    assert(texto.includes(antes), 'Revisar el origen de ' + archivo);
    texto = texto.replaceAll(antes, despues);
  }
  writeFileSync(nuevo, texto);
}

export async function publicarV2(anterior, servicio) {
  const salida = 'salida-v2';
  const destinoFinal = resolve(anterior, '../../v2');
  editar('esencial/compilar.mjs', [
    ["const titulo = 'Misal Liturgia';", "const titulo = 'Misal Romano';"],
    ["pkg.version += '-liturgia.8'", "pkg.version = '2.0.2'"],
    ["'../../../lecturas.json'", "'../../lecturas.json'"],
    ['.replace(\'<head>\', \'<head>\\n    <meta name="robots" content="noindex,nofollow" />\')', ''],
  ], 'esencial/publicacion.mjs');
  // Solo en la copia de la versión 2, después de compilar las otras ediciones.
  for (const nombre of ['Desenfoque.tsx', 'desenfoque.css'])
    copyFileSync(new URL('./' + nombre, import.meta.url), 'esencial/menus/' + nombre);
  editar('esencial/main.tsx', [
    ["import { version } from '../package.json';",
      "import { version } from '../package.json';\nimport { useAjusteMenus } from './menus/Desenfoque';"],
    ['function App() {', 'function App() {\n  const ajusteMenus = useAjusteMenus();'],
    ['<Actualizaciones estado=', '{ajusteMenus}\n              <Actualizaciones estado='],
  ]);
  editar('esencial/menus/Menus.tsx', [
    ['<div className="em-superficie">', '<span className="color-estado-dialogo" aria-hidden="true"/>\n    <div className="em-superficie">'],
    ['Esencial · {version} · Los datos de esta prueba se guardan por separado en este dispositivo.', 'Versión {version}'],
  ]);
  editar('src/actualizaciones.js', [
    ['<strong id="actualizar-titulo"', '<span class="color-estado-dialogo" aria-hidden="true"></span>\n    <strong id="actualizar-titulo"'],
  ]);
  editar('esencial/menus/Voz.tsx', [
    ['Detener prueba', 'Detener la voz'], ['prueba «Leer pantalla»', 'elige «Leer pantalla»'],
    ['Probar Leer pantalla', 'Escuchar Leer pantalla'], ['Probar la voz', 'Escuchar la voz'],
  ]);
  editar('src/ui/Ciclos.tsx', [['Prueba con otro nombre', 'Busca otro nombre']]);
  editar('src/ui/Prefacios.tsx', [['Prueba con el nombre', 'Busca por el nombre']]);
  editar('src/ui/dialogos.tsx', [['Prueba con menos palabras', 'Busca con menos palabras']]);
  editar('src/ui/CalendarioLiturgico.tsx', [['Prueba solo con el nombre', 'Busca solo por el nombre']]);
  const {compilar} = await import(pathToFileURL(resolve('esencial/publicacion.mjs')).href);
  await compilar(salida, servicio);
  const manifiesto = JSON.parse(leer(salida+'/manifest.webmanifest'));
  assert.equal(manifiesto.name, 'Misal Romano');
  for(const k of ['id','start_url','scope']) assert.equal(manifiesto[k], './');
  assert(leer(salida+'/index.html').includes('<title>Misal Romano</title>'));
  const js = readdirSync(salida+'/assets').filter(f=>f.endsWith('.js')).map(f=>leer(salida+'/assets/'+f)).join('\n');
  assert(js.includes('2.0.2') && js.includes('../../lecturas.json'));
  assert(js.includes('Desenfocar el fondo') && js.includes('desenfoqueMenus'));
  const css = readdirSync(salida+'/assets').filter(f=>f.endsWith('.css')).map(f=>leer(salida+'/assets/'+f)).join('\n');
  assert(css.includes('data-em-desenfoque') && css.includes('backdrop-filter:blur(8px)'));
  assert(!/Esencial ·|Misal Liturgia|de esta prueba|Prueba privada|\.{2}\/\.{2}\/\.{2}\/lecturas\.json/.test(js));
  // El suplemento se renueva a diario sin invalidar la instalación sin conexión.
  copyFileSync(anterior+'/aclamaciones.json', salida+'/aclamaciones.json');
  rmSync(destinoFinal, {recursive:true, force:true});
  renameSync(salida, destinoFinal);
  console.log('Misal Romano 2.0.2 · /react/v2/ · comprobado');
  await publicarCristal(anterior, servicio);
}

async function publicarCristal(anterior, servicio) {
  const salida = 'salida-liquid-glass';
  const destino = resolve(anterior, '../liquid-glass');
  for (const nombre of ['MenuCristal.jsx', 'cristal.css'])
    copyFileSync(new URL('./' + nombre, import.meta.url), 'esencial/menus/' + nombre);
  editar('esencial/Portada.tsx', [['const enlaces = [', 'export const enlaces = [']]);
  editar('esencial/main.tsx', [
    ["import { Portada, Misal, Cabecera, Navegacion } from './Portada';",
      "import { Portada, Misal, Cabecera } from './Portada';\nimport { NavegacionCristal as Navegacion } from './menus/MenuCristal';"],
  ]);
  editar('src/ui/CalendarioLiturgico.tsx', [
    ['      <a href={enlaceDelDia(fecha)}', '      {local && <a href={enlaceDelDia(fecha)}'],
    ["        {local ? 'Calendario de la diócesis de Pamplona' : 'Más en Vatican News'}",
      '        Calendario de la diócesis de Pamplona'],
    ['      </a>\n      <button className="cl-celebracion"', '      </a>}\n      <button className="cl-celebracion"'],
  ]);
  editar('esencial/publicacion.mjs', [
    ["const titulo = 'Misal Romano';", "const titulo = 'Misal de pruebas';"],
    ["pkg.version = '2.0.2'", "pkg.version = '2.0.3-pruebas.2'"],
    ["'../../lecturas.json'", "'../../../lecturas.json'"],
    [
      ".replace('./src/main.tsx', './esencial/main.tsx')",
      ".replace('./src/main.tsx', './esencial/main.tsx')\n              .replace('<head>', '<head>\\n    <meta name=\"robots\" content=\"noindex,nofollow\" />')",
    ],
  ], 'esencial/prueba-cristal.mjs');
  const { compilar } = await import(pathToFileURL(resolve('esencial/prueba-cristal.mjs')).href);
  await compilar(salida, servicio);
  const manifiesto = JSON.parse(leer(salida + '/manifest.webmanifest'));
  assert.equal(manifiesto.name, 'Misal de pruebas');
  for (const clave of ['id', 'start_url', 'scope']) assert.equal(manifiesto[clave], './');
  const js = readdirSync(salida + '/assets').filter(f => f.endsWith('.js')).map(f => leer(salida + '/assets/' + f)).join('\n');
  assert(js.includes('2.0.3-pruebas.2') && js.includes('setPointerCapture') && !js.includes('Más en Vatican News'));
  copyFileSync(anterior + '/aclamaciones.json', salida + '/aclamaciones.json');
  rmSync(destino, { recursive: true, force: true });
  renameSync(salida, destino);
  console.log('Misal de pruebas · /react/pruebas/liquid-glass/ · comprobado');
}
