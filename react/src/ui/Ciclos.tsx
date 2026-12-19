import { useState } from 'react';
import { adjacent, fold } from '../lectura/utilidades.js';
import {
  buscarObra,
  cicloDe,
  edicion,
  formularios,
  obraDe,
  obras,
  propioDe,
  type Ciclo,
  type Obra,
} from '../ciclos';
import { enlacePdf, useLecturaCee } from '../leccionario';
import { enlacePropio, partes, usePropio, type Pieza } from '../propio';
import { Icon } from './elementos';
import { diaLiturgico } from '../calendario';

const letras: Ciclo[] = ['A', 'B', 'C'];
const secciones = [...new Set(obras.map((x) => x.grupo))];
function url(o: Obra, c: Ciclo) {
  return '#celebracion/' + c + '-' + o.id;
}
export function tituloPropio(d: string) {
  const n = propioDe(d);
  return obraDe(d)?.nombre ?? (n !== undefined ? formularios[n]?.santo : undefined);
}
export function EnlaceCiclos({ fecha }: { fecha: string }) {
  return (
    <a className="row ir-ciclos" href={'#ciclos/' + cicloDe(fecha)}>
      <span className="n">
        <Icon name="book-open" />
      </span>
      <span className="t">
        Ciclos A, B y C<small>Domingos, solemnidades y fiestas</small>
      </span>
      <span className="ch" aria-hidden="true">
        ›
      </span>
    </a>
  );
}
export function AccesoPropio({ today }: { today: string }) {
  const manana = adjacent(today, 1);
  const fechas = [today];
  if (new Date(today).getUTCDay() === 6 && propioDe(today) !== 95 && obraDe(manana))
    fechas.push(manana);
  return (
    <section className="muestra-propio" aria-label="Propio de la misa">
      <div className="cabecera-lista">
        <h2 className="lh">Propio de la misa</h2>
        <span className="sello-ciclo">Ciclo {cicloDe(today)}</span>
      </div>
      <div className="list">
        {fechas.map((d) => {
          const n = propioDe(d);
          if (n === undefined || !formularios[n]) return null;
          const t = tituloPropio(d) || diaLiturgico(d).titulo;
          const destino =
            n === 93 || n === 95 ? url(obraDe(d)!, cicloDe(d)) : '#guia/' + d + '--cabecera-propio';
          return (
            <a key={d} className="row acceso-fecha" href={destino}>
              <span className="fecha-muestra">
                {Number(d.slice(8))}
                <small>
                  {new Date(d + 'T12:00:00')
                    .toLocaleDateString('es-ES', { month: 'short' })
                    .replace('.', '')}
                </small>
              </span>
              <span className="t">
                {t}
                <small>
                  {d !== today
                    ? 'Misa del domingo'
                    : n === 95
                      ? 'Celebración de la noche santa'
                      : n === 93
                        ? 'Celebración de la Pasión'
                        : fechas.length > 1 && !diaLiturgico(today).rango
                          ? 'Misa de la mañana'
                          : 'Misa de hoy'}
                </small>
              </span>
              <span className="ch" aria-hidden="true">
                ›
              </span>
            </a>
          );
        })}
        <EnlaceCiclos fecha={today} />
      </div>
    </section>
  );
}
function Letras({ valor, elegir }: { valor: Ciclo; elegir: (c: Ciclo) => void }) {
  return (
    <div className="abc-letras" role="group" aria-label="Ciclo de lecturas">
      {letras.map((c) => (
        <button type="button" key={c} aria-pressed={valor === c} onClick={() => elegir(c)}>
          Ciclo {c}
        </button>
      ))}
    </div>
  );
}
let ultimaConsulta = { texto: '', grupo: '' };
export function Ciclos({
  today,
  ancla,
  go,
}: {
  today: string;
  ancla: string;
  go: (x: string) => void;
}) {
  const ciclo = letras.find((c) => c === ancla) ?? cicloDe(today);
  const [buscar, cambiar] = useState(ultimaConsulta.texto);
  const [grupo, abrir] = useState(ultimaConsulta.grupo);
  const consulta = fold(buscar);
  const visibles = obras.filter(
    (o) =>
      !consulta ||
      fold(
        o.nombre +
          ' ' +
          o.grupo +
          ' ' +
          (o.n === 185
            ? 'cuerpo y sangre'
            : o.n === 87
              ? 'domingo de ramos'
              : o.n === 103
                ? 'divina misericordia'
                : ''),
      ).includes(consulta),
  );
  return (
    <div className="abc">
      <div className="abc-cab">
        <span className="abc-et">Leccionario · España</span>
        <h1>Ciclos de la misa</h1>
      </div>
      <Letras valor={ciclo} elegir={(c) => go('ciclos/' + c)} />
      <label className="abc-buscar">
        <Icon name="search" />
        <input
          type="search"
          autoComplete="off"
          placeholder="Buscar celebración"
          aria-label="Buscar celebración"
          value={buscar}
          onChange={(e) => {
            cambiar(e.target.value);
            ultimaConsulta.texto = e.target.value;
          }}
        />
      </label>
      {!visibles.length && <p className="abc-info">No hay coincidencias. Prueba con otro nombre.</p>}
      <div className="abc-grupos">
        {secciones.map((sec) => {
          const opciones = visibles.filter((o) => o.grupo === sec);
          if (!opciones.length) return null;
          const abierto = !!consulta || grupo === sec;
          return (
            <section key={sec}>
              {!consulta ? (
                <button
                  className="abc-grupo"
                  aria-expanded={abierto}
                  onClick={() => {
                    const nuevo = abierto ? '' : sec;
                    abrir(nuevo);
                    ultimaConsulta.grupo = nuevo;
                  }}
                >
                  <span>{sec}</span>
                  <Icon name="chevron-down" />
                </button>
              ) : (
                <h2 className="abc-grupo">{sec}</h2>
              )}
              {abierto && (
                <div className="abc-opciones">
                  {opciones.map((o) => (
                    <a className="abc-fila" key={o.id} href={url(o, ciclo)}>
                      <span>{o.nombre}</span>
                      <Icon name="chevron-right" />
                    </a>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <p className="abc-info">
        Hoy corresponde el ciclo {cicloDe(today)}. El ciclo que elijas aquí solo se aplica a la
        consulta.
      </p>
    </div>
  );
}
export function Documento({ obra, ciclo, solo = false }: { obra: Obra; ciclo: Ciclo; solo?: boolean }) {
  const ed = edicion(obra, ciclo);
  const { lineas, error, reintentar } = useLecturaCee(ed);
  return (
    <section className="abc-doc" aria-label="Leccionario de la CEE">
      <div className="abc-fuente">
        <span>{obra.lecturas.IV ? 'Leccionario IV' : 'Leccionario I · Ciclo ' + ciclo}</span>
        <a href={enlacePdf(ed)} target="_blank" rel="noreferrer">
          PDF de la CEE ↗
        </a>
      </div>
      {!lineas && (
        <div className="abc-estado" role="status">
          {error ? (
            <>
              <p>El texto no se ha podido comprobar. Puedes abrir el PDF original.</p>
              <button onClick={reintentar}>Reintentar</button>
            </>
          ) : (
            <p>Consultando el Leccionario…</p>
          )}
        </div>
      )}
      {!lineas && (
        <ul className="abc-citas">
          {ed.citas.map((r, j) => (
            <li key={j}>{r}</li>
          ))}
        </ul>
      )}
      {lineas?.map(({ tipo, texto }, j) => {
        if (solo && !['parte', 'respuesta'].includes(tipo)) return null;
        if (j === 0 && tipo === 'titulo') return null;
        const id = 'cee-' + obra.id + '-' + j;
        if (tipo === 'parte' || tipo === 'titulo')
          return (
            <h3 key={j} className={'cee-' + tipo} id={id}>
              {texto}
            </h3>
          );
        return (
          <p id={id} key={j} className={'tx cee-' + tipo}>
            {texto}
          </p>
        );
      })}
    </section>
  );
}
function Fragmento({ n, pieza }: { n: number; pieza?: Pieza }) {
  if (!pieza?.texto) return null;
  return (
    <section className="abc-pieza" id={'prop-' + n}>
      <h2>{partes[n][1]}</h2>
      {pieza.cita && <p className="abc-ref">{pieza.cita}</p>}
      <p className={'tx propio-texto' + ([0, 3].includes(n) ? ' antifona' : '')}>{pieza.texto}</p>
      {pieza.alternativas?.map((op, i) => (
        <details key={i}>
          <summary>O bien{op.cita ? ' · ' + op.cita : ''}</summary>
          <p className="tx">{op.texto}</p>
        </details>
      ))}
    </section>
  );
}
export function AvisoPropio({ form }: { form: ReturnType<typeof usePropio> }) {
  if (!form.fuente || form.datos) return null;
  return (
    <div className="nota-propio abc-estado" role="status">
      {form.error ? (
        <>
          <p>El propio no se ha podido comprobar.</p>
          <button onClick={form.reintentar}>Reintentar</button>
          <a target="_blank" rel="noreferrer" href={enlacePropio(form.fuente)}>
            Consultar la fuente
          </a>
        </>
      ) : (
        'Consultando el propio de la misa…'
      )}
    </div>
  );
}
export function Celebracion({
  ancla,
  activo,
  go,
}: {
  ancla: string;
  activo: boolean;
  go: (x: string) => void;
}) {
  const [c, id] = ancla.split('-');
  const obra = buscarObra(id);
  const ciclo = letras.find((l) => l === c) ?? 'A';
  if (!obra)
    return (
      <div className="abc">
        <a href="#ciclos">Elegir celebración</a>
      </div>
    );
  return <Ficha obra={obra} ciclo={ciclo} activo={activo} go={go} />;
}
function Ficha({
  obra,
  ciclo,
  activo,
  go,
}: {
  obra: Obra;
  ciclo: Ciclo;
  activo: boolean;
  go: (x: string) => void;
}) {
  const form = usePropio(obra.n, activo && obra.id !== 'ssdrprocesion', ciclo);
  const parte = (n: number) => <Fragmento n={n} pieza={form.datos?.[n]} />;
  const [seccion, elegir] = useState<'todo' | 'propio' | 'lecturas'>('todo');
  const propio = activo && obra.id !== 'ssdrprocesion';
  const seleccion = propio ? seccion : 'lecturas';
  return (
    <div className="abc abc-ficha">
      <div className="abc-cab">
        <span className="abc-et">{obra.grupo}</span>
        <h1>{obra.nombre}</h1>
      </div>
      {!obra.lecturas.IV && (
        <Letras valor={ciclo} elegir={(v) => go('celebracion/' + v + '-' + obra.id)} />
      )}
      {propio && (
        <div className="abc-tabs" role="group" aria-label="Partes de la celebración">
          {(['todo', 'propio', 'lecturas'] as const).map((k, i) => (
            <button key={k} aria-pressed={seleccion === k} onClick={() => elegir(k)}>
              {['Todo', 'Propio', 'Lecturas'][i]}
            </button>
          ))}
        </div>
      )}
      {ciclo !== 'A' && [66, 73, 80].includes(obra.n) && (
        <a className="abc-cruce" href={url(obra, 'A')}>
          Si se lee {obra.n === 66 ? 'Jn 4' : obra.n === 73 ? 'Jn 9' : 'Jn 11'}, ver el ciclo A ›
        </a>
      )}
      {obra.id === 'ssdrprocesion' && (
        <a className="abc-cruce" href={'#celebracion/' + ciclo + '-ssdr'}>
          Ir a la misa de Ramos ›
        </a>
      )}
      {obra.id === 'ssdr' && (
        <a className="abc-cruce" href={'#celebracion/' + ciclo + '-ssdrprocesion'}>
          Evangelio de la procesión ›
        </a>
      )}
      {obra.n === 93 && (
        <p className="abc-info">
          El Viernes Santo se celebra la Pasión del Señor. No hay misa. El propio incluye aquí la
          oración después de la comunión.
        </p>
      )}
      {obra.n === 95 && (
        <p className="abc-info">
          La Vigilia pascual comienza con la liturgia de la luz. La colecta se reza después de las
          lecturas del Antiguo Testamento y del Gloria.
        </p>
      )}
      {obra.n === 140 && (
        <p className="abc-info">En España, este domingo se celebra la Ascensión del Señor.</p>
      )}
      {seleccion !== 'lecturas' && (
        <>
          <AvisoPropio form={form} />
          {parte(0)}
          {obra.n !== 95 && parte(1)}
        </>
      )}
      {seleccion !== 'propio' && <Documento obra={obra} ciclo={ciclo} />}
      {seleccion !== 'lecturas' && (
        <>
          {obra.n === 95 && parte(1)}
          {parte(2)}
          {parte(3)}
          {parte(4)}
        </>
      )}
      {form.fuente && seleccion !== 'lecturas' && (
        <footer className="abc-pie">
          <a href={enlacePropio(form.fuente)} target="_blank" rel="noreferrer">
            Formulario · Textos para la Liturgia ↗
          </a>
          <span>Misal Romano · © Conferencia Episcopal Española</span>
        </footer>
      )}
      <a href={'#ciclos/' + ciclo} className="abc-volver">
        Todas las celebraciones
      </a>
    </div>
  );
}
