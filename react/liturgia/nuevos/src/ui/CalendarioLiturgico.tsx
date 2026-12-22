import { useMemo, useRef, useState } from 'react';
import { calendarioCEE } from '../reglas';
import { Selector } from '../../esencial/menus/Menus';
import { adjacent, dateKey, formatDate, fromDate, fullDate } from '../lectura/utilidades.js';
import { diaLiturgico, coloresMuestra, nombreColor, versionCalendario, type DiaLiturgico } from '../calendario';
import { audio, type Days } from '../modelo';
import { cicloDe, obraDe } from '../ciclos';
import { preferred } from '../dias';
import { buscarSantos, enlaceDelDia, indiceAnual, santosDe } from '../santoral';
import { Icon } from './elementos';

type Vista = '' | 'celebraciones' | 'santoral';
type Props = {
  fecha: string; vista: string; today: string; days: Days; source: string;
  go: (path: string) => void; escuchar: (id: string) => void; sonando: boolean; parar: () => void;
};
const vistas: [Vista,string][] = [['','Mes'],['celebraciones','Celebraciones'],['santoral','Santoral']];
const tiempos = { adviento:'Adviento', navidad:'Navidad', cuaresma:'Cuaresma', triduo:'Triduo pascual',
  pascua:'Pascua', ordinario:'Tiempo ordinario' };
const mayus = (s:string) => s.charAt(0).toUpperCase()+s.slice(1);
const url = (fecha:string, vista:Vista='') => 'calendario/' + fecha + (vista ? '--' + vista : '');
const dentro = (d:string) => d >= '1900-01-01' && d <= '2099-12-31';
const nombreMes = (fecha:string) => mayus(fromDate(fecha).toLocaleDateString('es-ES',{month:'long'}));
const mostrar = (s:string) => s.replace(/,? conm\.$/i,'');
const infoColor = (dia:DiaLiturgico) => 'Color litúrgico ' + nombreColor(dia.color);

function Resplandor() {
  return <svg className="cl-icono" aria-hidden="true" viewBox="0 0 32 32" fill="none"
    stroke="currentColor" strokeLinecap="round" strokeWidth="1.85">
    <path d="M16 9v14m-5-9h10" strokeWidth="2.35"/>
    {Array.from({length:16},(_,i)=><path key={i} d={i%2?'M16 4v1.5':'M16 1.8v4'}
      transform={'rotate(' + i*22.5 + ' 16 16)'}/>)}
  </svg>;
}

export function AccesoSantoral({fecha}:{fecha:string}) {
  const santos = santosDe(fecha);
  return <a className="cl-acceso" href={'#'+url(fecha,'santoral')}>
    <Resplandor/>
    <span><small>Santoral</small>{santos[0]?.nombre}</span>
    {santos.length>1 && <b aria-label={'y '+(santos.length-1)+' más'}>+{santos.length-1}</b>}
    <Icon name="chevron-right"/>
  </a>;
}

function Muestra({color}:{color:string}) {
  return <span className="es-color" aria-hidden="true">{coloresMuestra(color).map(c=><i key={c} className={c}/>)}</span>;
}
function mesDe(mes:string) {
  const primero=mes+'-01', inicio=(fromDate(primero).getDay()+6)%7;
  const ultimo=fromDate(primero);
  ultimo.setMonth(ultimo.getMonth()+1,0);
  const celdas=Math.max(35,Math.ceil((inicio+ultimo.getDate())/7)*7);
  const dias = [];
  for(let i=-inicio; i<celdas-inicio; i++) {
    const fecha=adjacent(primero,i);
    dias.push({fecha, propio:fecha.startsWith(mes), n:Number(fecha.slice(8)), dia:diaLiturgico(fecha)});
  }
  return dias;
}
const especial = (d:DiaLiturgico, f:string) => !!d.rango || !!d.opciones?.some(x=>!/^Santa María en Sábado/i.test(x.t))
  || fromDate(f).getDay()===0 || d.tiempo==='triduo' || /ceniza|santo$|octava|fieles difuntos/i.test(d.titulo);

function Dia({fecha, guardado}: {fecha:string; guardado:boolean}) {
  const dia = diaLiturgico(fecha), obra=obraDe(fecha);
  const pendiente = !guardado && !obra;
  const liturgia = obra?.n===93 ? 'Pasión del Señor' : obra?.n===95 ? 'Vigilia pascual' :
    dia.sinMisa ? '' : 'Seguir la Misa';
  return <div className="cl-detalle">
    <div aria-live="polite" aria-atomic="true" key={fecha} className="cl-cambio">
      <div className="cl-fecha"><time dateTime={fecha}>{formatDate(fecha)}</time>
        <span className="cl-color" aria-label={infoColor(dia)}><Muestra color={dia.color}/>{mayus(nombreColor(dia.color))}</span>
      </div>
      <h2>{dia.titulo}</h2>
      <div className="cl-meta">{[dia.rango && mayus(dia.rango), tiempos[dia.tiempo], 'Ciclo '+cicloDe(fecha),
        dia.fuente==='calculo' && 'Fecha calculada'].filter(Boolean).join(' · ')}</div>
    </div>
    <div className="cl-acciones">
      {liturgia && <a href={'#guia/'+fecha}><Icon name={obra?.n===93?'cross':'book-open'}/>{liturgia}</a>}
      <a href={'#lecturas/'+fecha}
        aria-label={guardado ? 'Lecturas guardadas' : pendiente && dia.citas?.length
          ? 'Ver citas bíblicas. Texto completo pendiente' : undefined}>
        {pendiente && !dia.citas?.length ? (
          <><Icon name="clock-3"/><span>Lecturas<small>Pendientes</small></span></>
        ) : (
          <>{pendiente ? 'Ver citas' : 'Lecturas'}<Icon name="chevron-right"/></>
        )}
      </a>
    </div>
    <AccesoSantoral fecha={fecha}/>
    {!!dia.opciones?.length && <div className="cl-opciones">
      {dia.opciones.map(o=><div key={o.t}><span>{mayus(o.r || 'Conmemoración')}</span> {mostrar(o.t)}</div>)}
    </div>}
  </div>;
}

function Santoral({fecha, ir, escuchar, sonando, parar, dias}:{fecha:string; ir:(f:string,v:Vista)=>void;
  escuchar:Props['escuchar'];sonando:boolean;parar:()=>void;dias:()=>void}) {
  const [buscar,setBuscar]=useState('');
  const input=useRef<HTMLInputElement>(null);
  const anio=fecha.slice(0,4), fuente=versionCalendario();
  const indice=useMemo(()=>indiceAnual(anio),[anio,fuente]);
  const resultados=useMemo(()=>buscarSantos(indice,buscar),[indice,buscar]);
  const santos=santosDe(fecha), local=fecha.endsWith('-07-07');
  const dia=diaLiturgico(fecha);
  function actualizar(s:string) { if(sonando) parar(); setBuscar(s); }
  return <div className="cl-santos">
    <div className="cl-buscar">
      <Icon name="search"/>
      <input type="search" autoComplete="off" autoCorrect="off" spellCheck={false} ref={input}
        value={buscar} onChange={e=>actualizar(e.currentTarget.value)}
        placeholder={'Buscar un santo en '+anio} aria-label={'Buscar un santo en '+anio}
        onKeyDown={e=>{ if(e.key==='Escape') actualizar(''); }}/>
      {buscar && <button aria-label="Borrar búsqueda" onClick={()=>{actualizar('');input.current?.focus();}}><Icon name="x"/></button>}
    </div>
    {buscar.trim() ? <div className="cl-resultados">
      <div role="status">{resultados.length ? resultados.length + (resultados.length===1?' resultado':' resultados') :
        'No hay coincidencias en '+anio+'. Prueba solo con el nombre.'}</div>
      {resultados.map(r=><button key={r.fecha+r.nombre}
        onClick={()=>{actualizar('');ir(r.fecha,'santoral');window.scrollTo(0,0);}}>
        <span><small>{formatDate(r.fecha)}</small>{r.nombre}</span><Icon name="chevron-right"/>
      </button>)}
    </div> : <div className="cl-cambio" key={fecha}>
      <div className="cl-titular">
        <time dateTime={fecha}>{formatDate(fecha)}</time>
        {audio && <button onClick={()=>sonando?parar():escuchar('cl-santos')} aria-label={sonando?'Detener santoral':'Escuchar santoral'}>
          <Icon name={sonando?'square':'volume-2'}/>
        </button>}
      </div>
      <div id="cl-santos">
        {santos.map(s=><article key={s.nombre}>
          <Resplandor/>
          <div>
            {s.origen==='cee' && <small>{[s.grado && mayus(s.grado), 'CEE'].filter(Boolean).join(' · ')}</small>}
            {s.origen==='local' && <small>Calendario local · Pamplona</small>}
            <h2>{s.nombre}</h2>
            {s.nota && <p className="tx">{s.nota}</p>}
          </div>
        </article>)}
      </div>
      <a href={enlaceDelDia(fecha)} className="cl-fuente" target="_blank" rel="noopener noreferrer">
        {local ? 'Calendario de la diócesis de Pamplona' : 'Más en Vatican News'}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 19 18 6M6 6h12v12"/></svg>
      </a>
      <button className="cl-celebracion" onClick={dias}>
        <Muestra color={dia.color}/><span><small>Liturgia del día · {mayus(nombreColor(dia.color))}</small>{dia.titulo}</span>
        <Icon name="chevron-right"/>
      </button>
      <div className="cl-nota">El santoral es una selección de santos y beatos.{' '}
        {dia.fuente==='calculo' ? 'La liturgia de esta fecha es orientativa.' :
          <>La Misa sigue el <a href={fecha>='2026-11-29' && fecha<='2027-12-31' ? calendarioCEE :
            'https://www.conferenciaepiscopal.es/liturgia-en-espanol/'} target="_blank" rel="noopener noreferrer">calendario de la CEE</a>.</>}
      </div>
    </div>}
  </div>;
}

export function Calendario({fecha,vista,today,days,source,go,escuchar,parar,sonando}:Props) {
  const modo:Vista = vista==='celebraciones' || vista==='santoral' ? vista : '';
  const mes=fecha.slice(0,7), edicion=versionCalendario();
  const fechas=useMemo(()=>mesDe(mes),[mes,edicion]);
  const [reset,reiniciar]=useState(0);
  const inicio=useRef<{x:number;y:number}|null>(null);
  const fin=useRef(0);
  const cambiar=(d:string,v:Vista=modo) => {if(dentro(d) && fullDate(d)) go(url(d,v));};
  const santos=modo==='santoral';
  const avanzar=(n:number)=>{
    if(santos) return cambiar(adjacent(fecha,n));
    const d=fromDate(mes+'-01');
    d.setMonth(d.getMonth()+n+1,0);
    d.setDate(Math.min(d.getDate(),Number(fecha.slice(-2))));
    cambiar(dateKey(d));
  };
  const unidad=santos?'Día':'Mes';
  const actual=nombreMes(fecha);
  return <div className="cl-pagina">
    <Selector<Vista> titulo="Vista del calendario" valor={modo} opciones={vistas}
      cambiar={v=>cambiar(fecha,v)}/>
    <div className="cl-mes">
      <label className="cl-periodo">
        <span>{actual}</span><em>{fecha.slice(0,4)}</em><Icon name="chevron-down"/>
        <input type="date" onChange={e=>cambiar(e.currentTarget.value)} value={fecha} min="1900-01-01"
          max="2099-12-31" aria-label="Ir a una fecha"/>
      </label>
      <button className="cl-hoy" onClick={()=>{reiniciar(n=>n+1);cambiar(today,modo==='celebraciones'?'':modo);}}>Hoy</button>
      <button disabled={santos ? fecha==='1900-01-01' : mes==='1900-01'} aria-label={unidad+' anterior'} onClick={()=>avanzar(-1)}><Icon name="chevron-left"/></button>
      <button disabled={santos ? fecha==='2099-12-31' : mes==='2099-12'} aria-label={unidad+' siguiente'} onClick={()=>avanzar(1)}><Icon name="chevron-right"/></button>
    </div>
    {!modo ? <>
      <div className="cl-tablero" onTouchStart={e=>{
        const t=e.touches[0];
        inicio.current=e.touches.length===1 && t.clientX>24 && t.clientX<innerWidth-24 ? {x:t.clientX,y:t.clientY}:null;
      }} onTouchCancel={()=>{ inicio.current=null; }} onTouchEnd={e=>{
        const a=inicio.current; inicio.current=null;
        if(!a || !e.changedTouches.length) return;
        const t=e.changedTouches[0], dx=t.clientX-a.x;
        if(Math.abs(dx)>46 && Math.abs(dx)>Math.abs(t.clientY-a.y)*1.5) {
          fin.current=performance.now()+240; avanzar(dx<0?1:-1);
        }
      }}>
        <div className="cl-semana" aria-hidden="true">
          {['L','M','X','J','V','S','D'].map(d=><span key={d}>{d}</span>)}
        </div>
        <div role="group" aria-label={actual+' de '+fecha.slice(0,4)} className="cl-grilla cl-cambio" key={mes}>
          {fechas.map(({fecha:d,n,dia,propio})=>{
            const guardado=!!preferred(days,d,source);
            return <button key={d} data-date={d} disabled={!dentro(d)} className={propio?'':'cl-otro'}
              aria-pressed={d===fecha} aria-current={d===today?'date':undefined}
              aria-label={[formatDate(d,true), dia.titulo,dia.rango,infoColor(dia),guardado && 'Lecturas guardadas'].filter(Boolean).join('. ')}
              onClick={()=>{if(performance.now()>fin.current)cambiar(d);}}>
              <b>{n}</b>{propio && <Muestra color={dia.color}/>}
            </button>;
          })}
        </div>
      </div>
      <Dia fecha={fecha} guardado={!!preferred(days,fecha,source)}/>
    </> : santos ? <Santoral key={fecha+reset} fecha={fecha} ir={cambiar} sonando={sonando} escuchar={escuchar} parar={parar}
      dias={()=>cambiar(fecha,'')}/> :
    <div key={mes} className="cl-lista cl-cambio">
      {fechas.filter(f=>f.propio && especial(f.dia,f.fecha)).map(({fecha:d,dia,n})=>
        <button key={d} data-date={d} onClick={()=>cambiar(d,'')} aria-current={d===today?'date':undefined}>
          <time dateTime={d}><small>{formatDate(d).slice(0,3)}</small>{n}</time>
          <Muestra color={dia.color}/>
          <span>
            <small>{mayus(dia.rango || tiempos[dia.tiempo])} · {mayus(nombreColor(dia.color))}</small>
            {dia.titulo}
            {dia.opciones?.filter(o=>!/^Santa María en Sábado/i.test(o.t)).map(o=><em key={o.t}>{mostrar(o.t)}</em>)}
          </span>
          <Icon name="chevron-right"/>
        </button>
      )}
    </div>}
  </div>;
}
