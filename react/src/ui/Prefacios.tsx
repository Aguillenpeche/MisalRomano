import { useState } from 'react';
import { book } from '../modelo';
import { buscarPrefacios, catalogo } from '../guia';
import { Icon } from './elementos';

export const prefacios = catalogo(book.prefaces, book.chapters);
type Props = { seleccion?: string; elegir?: (href: string) => void; cancelar?: () => void };

export function BuscadorPrefacios({ seleccion, elegir, cancelar }: Props) {
  const [query, setQuery] = useState('');
  const resultados = buscarPrefacios(prefacios, query);
  const mostrar = !!elegir || !!query.trim();
  return (
    <div className="buscar-pf">
      <div className="campo-pf">
        <Icon name="search" />
        <input
          type="search"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Buscar prefacios"
          aria-label="Buscar prefacios"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button aria-label="Borrar búsqueda" onClick={() => setQuery('')}>
            <Icon name="x" />
          </button>
        )}
      </div>
      {mostrar && (
        <>
          <div className="cuenta-pf">
            <span role="status">
              {resultados.length} {resultados.length === 1 ? 'prefacio' : 'prefacios'}
            </span>
            {cancelar && <button onClick={cancelar}>Volver</button>}
          </div>
          {!resultados.length && (
            <p className="lead">Prueba con el nombre de la celebración o unas palabras del prefacio.</p>
          )}
          <div className="lista-pf" key={query}>
            {elegir && !query && (
              <button onClick={() => elegir('')}>
                Elegir durante la Misa{!seleccion && <Icon name="check" />}
              </button>
            )}
            {resultados.map((item) => {
              const contenido = (
                <>
                  <span>
                    {item.label}
                    <small>{item.hint}</small>
                  </span>
                  <Icon name={item.href === seleccion ? 'check' : 'chevron-right'} />
                </>
              );
              return elegir ? (
                <button
                  key={item.href}
                  aria-pressed={seleccion === item.href}
                  onClick={() => elegir(item.href)}
                >
                  {contenido}
                </button>
              ) : (
                <a key={item.href} href={'#' + item.href}>
                  {contenido}
                </a>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
