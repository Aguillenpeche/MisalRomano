import { useEffect, useState, type ReactNode } from 'react';
import { Hoja, Icono, Interlineado, Selector } from './Menus';

type AjustesVoz = { line: number; rate: number; voice: string };
type Props = {
  prefs: AjustesVoz;
  cambiar: (v: Partial<AjustesVoz>) => void;
  cerrar: () => void;
  probar: () => void;
  velocidades?: [number,number,number];
  pantalla?: {id:string; equipo:string};
  prueba?: {playing:boolean; error:string};
  children?:ReactNode;
};
function vocesDisponibles() {
  const opciones = new Map<string,string>();
  if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
    opciones.set('', 'Voz del teléfono');
    for (const voz of speechSynthesis.getVoices()) {
      if (/^es(?:[-_]|$)/i.test(voz.lang))
        opciones.set(voz.voiceURI || 'nombre:'+voz.lang+':'+voz.name, voz.name+' · '+voz.lang);
    }
  }
  return opciones;
}
export function PanelVoz({ prefs, cambiar, cerrar, probar, velocidades=[.8,1,1.2], pantalla, prueba, children }:Props) {
  const [voces, poner] = useState(vocesDisponibles);
  useEffect(() => {
    const actualizar = () => poner(vocesDisponibles());
    window.speechSynthesis?.addEventListener?.('voiceschanged', actualizar);
    actualizar();
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', actualizar);
  }, []);
  const nativa = pantalla?.id === prefs.voice;
  const falta = !!prefs.voice && !nativa && !voces.has(prefs.voice);
  return <Hoja titulo="Interlineado y voz" cerrar={cerrar}>
    <Interlineado valor={prefs.line} cambiar={line => cambiar({line})}/>
    {voces.size>0 || pantalla ? <>
      <h3>Voz en español</h3>
      <select aria-label="Voz" value={prefs.voice} onChange={e => cambiar({voice:e.target.value})}>
        {Array.from(voces, ([id,texto]) => <option value={id} key={id}>{texto}</option>)}
        {pantalla && <option value={pantalla.id}>Leer pantalla ({pantalla.equipo})</option>}
        {falta && <option value={prefs.voice}>Voz guardada · no disponible</option>}
      </select>
      {nativa ? <p className="em-nota">En Ajustes → Accesibilidad → Lectura y voz, activa «Leer pantalla». Al abrir el texto, desliza dos dedos desde arriba.</p>
        : falta ? <p className="em-nota">Espera a que se cargue tu voz o elige otra.</p>
        : pantalla && !prefs.voice ? <p className="em-nota">Si no escuchas la voz elegida, prueba «Leer pantalla».</p> : null}
      <h3>Velocidad</h3>
      <Selector titulo="Velocidad" valor={prefs.rate} desactivado={nativa}
        opciones={[[velocidades[0],'Lenta'],[velocidades[1],'Normal'],[velocidades[2],'Rápida']]}
        cambiar={rate => cambiar({rate})} />
      {prueba?.error && <p className="em-nota" role="status">{prueba.error}</p>}
      <button type="button" className="em-principal" onClick={probar}><Icono nombre="voz"/>
        {prueba?.playing ? 'Detener prueba' : nativa ? 'Probar Leer pantalla' : 'Probar la voz'}
      </button>
    </> : <p className="em-nota">Este navegador no dispone de lectura en voz alta.</p>}
    {children}
  </Hoja>;
}
