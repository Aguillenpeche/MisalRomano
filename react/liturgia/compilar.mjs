import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { buildSync } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { prepararLibro } from './libro.mjs';

export async function compilarLiturgia(servicio) {
  const raiz = process.cwd();
  const temporal = mkdtempSync(resolve('.liturgia-'));
  const destino = resolve('dist/pruebas/liturgia');
  const origen = resolve('liturgia');
  const diaria = resolve('../_site/lecturas.json');
  try {
    for(const ruta of ['src','esencial','public','scripts','index.html','tsconfig.json','package.json','vite.config.ts'])
      cpSync(ruta,temporal+'/'+ruta,{recursive:true});
    symlinkSync(resolve('node_modules'),temporal+'/node_modules','dir');
    cpSync(origen+'/nuevos',temporal,{recursive:true});
    execFileSync('patch',['--batch','--forward','--fuzz=0','-p1','-i',origen+'/cambios.patch'],{cwd:temporal,stdio:'inherit'});
    prepararLibro(temporal);
    const modulo = temporal+'/esencial/compilar.mjs';
    const original = readFileSync(modulo,'utf8');
    if (!original.includes("const titulo = 'Misal Esencial';") || !original.includes("pkg.version += '-esencial.12'"))
      throw Error('Revisar la identidad de la prueba tras actualizar Esencial');
    writeFileSync(modulo, original.replace("const titulo = 'Misal Esencial';","const titulo = 'Misal Liturgia';")
      .replace("pkg.version += '-esencial.12'","pkg.version += '-liturgia.8'"));
    process.chdir(temporal);
    // Las pruebas y la compilación no escriben en las otras instalaciones.
    const { compilar }=await import(pathToFileURL(modulo).href);
    const motor=buildSync({stdin:{contents:"export * from './src/santoral';export * from './src/ciclos';export * from './src/ediciones';export * from './src/reglas';export * from './src/calendario';export * from './src/completar';export * from './src/lectura/lecturas.js';",resolveDir:temporal},
      bundle:true,platform:'node',format:'cjs',write:false});
    writeFileSync('motor.cjs',motor.outputFiles[0].contents);
    const {default:m}=await import(pathToFileURL(temporal+'/motor.cjs').href);
    const datos=existsSync(diaria)?JSON.parse(readFileSync(diaria,'utf8')).dias:{};
    const fechas=Object.fromEntries(Object.keys(datos||{}).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x)).sort().slice(-9).map(d=>{
      const o=m.obraDe(d);
      return [d,o?m.edicion(o,m.cicloDe(d)):null];
    }));
    writeFileSync('fechas.json',JSON.stringify(fechas));
    if(existsSync(origen+'/comprobar.mjs')){
      const { comprobar }=await import(pathToFileURL(origen+'/comprobar.mjs').href);
      await comprobar(m);
    }
    await compilar('salida',servicio);
    // Recurso diario, fuera de la caché del programa. La app conserva el último día bueno.
    writeFileSync('salida/aclamaciones.json','{"version":1,"dias":{}}\n');
    if(process.env.SIN_RED!=='1' && Object.keys(fechas).length) {
      try {
        execFileSync('python3',[origen+'/aclamaciones.py','salida/aclamaciones.json','fechas.json'],{timeout:49000,stdio:'inherit'});
      } catch (e) { console.warn('::warning::Sin suplemento diario. Se conservan las fuentes anteriores.',e.message); }
    }
    mkdirSync(dirname(destino),{recursive:true});
    if (existsSync(destino)) rmSync(destino,{recursive:true,force:true});
    renameSync('salida', destino);
    console.log('Misal Liturgia · ruta independiente preparada');
    if (process.argv[2] !== '--solo') {
      const { publicarV2 } = await import('../v2/compilar.mjs');
      await publicarV2(destino, servicio);
    }
  } finally {
    process.chdir(raiz);
    rmSync(temporal,{force:true,recursive:true});
  }
}

if (process.argv[2]==='--solo') await compilarLiturgia(()=>{});
