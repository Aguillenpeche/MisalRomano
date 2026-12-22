import { useEffect, useState } from 'react';
import { Hoja } from './Menus';

// Solo para los servicios que mantienen una versión elegida en cada instalación.
function consultar(sw: ServiceWorker, version?:string) {
  return new Promise<{version?:string; ok?:boolean}>((resolve,reject) => {
    const { port1, port2 } = new MessageChannel();
    const limite = window.setTimeout(() => {port1.close(); reject();}, 8500);
    port1.onmessage = e => { clearTimeout(limite); port1.close(); resolve(e.data); };
    sw.postMessage(version ? {tipo:'instalar-version',version} : {tipo:'consultar-version'}, [port2]);
  });
}
async function comprobar() {
  const registro = await navigator.serviceWorker?.getRegistration();
  if (!registro || registro.scope!==new URL('./',location.href).href) throw Error();
  await registro.update();
  const nuevo = registro.installing || registro.waiting;
  if (nuevo) await new Promise<void>((resolve, reject) => {
    function fin() { clearTimeout(limite); nuevo!.removeEventListener('statechange', cambio); }
    function cambio() {
      if (nuevo!.state==='activated') {fin();resolve();}
      else if(nuevo!.state==='redundant') {fin();reject();}
    }
    const limite=window.setTimeout(() => {fin();reject();},30000);
    nuevo.addEventListener('statechange', cambio);
    cambio();
  });
  const sw = registro.active;
  if (!sw) throw Error();
  const {version} = await consultar(sw);
  if (!version) return null;
  return async () => {
    if(registro.active!==sw || !(await consultar(sw,version)).ok) throw Error();
    location.reload();
  };
}

export function VersionElegida({ cerrar, ocupada=false }: { cerrar:()=>void; ocupada?:boolean }) {
  const [estado, escribir] = useState('Buscando actualizaciones…');
  const [intento, repetir] = useState(0);
  const [instalar, ofrecer] = useState<null|(()=>Promise<void>)>(null);
  const [fallo, error] = useState(false);
  useEffect(() => {
    let activa = true;
    escribir('Buscando actualizaciones…');error(false);
    comprobar().then(fn => {
      if(!activa) return;
      escribir(fn ? 'Hay una actualización disponible.' : 'Tienes la última versión.');
      ofrecer(() => fn);
    }).catch(() => {
      if(activa) {escribir('No se pudo comprobar la versión. Revisa la conexión.');error(true);}
    });
    return () => {activa = false;};
  }, [intento]);
  return <Hoja titulo="Actualizaciones" cerrar={cerrar}>
    <p className="em-nota" role="status">{estado}</p>
    {instalar && (ocupada ? <p className="em-nota">Detén el audio antes de actualizar la app.</p>
      : <button className="em-principal" onClick={async () => {
        ofrecer(null); escribir('Actualizando…');
        try {await instalar();} catch {escribir('No se pudo actualizar.'); error(true);}
      }}>Actualizar ahora</button>)}
    {fallo && <button className="em-principal" onClick={() => repetir(i=>i+1)}>Reintentar</button>}
  </Hoja>;
}
