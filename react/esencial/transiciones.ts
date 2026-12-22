import { changePage as cambiarPagina } from '../src/transiciones';

export { reveal, toggleDetails } from '../src/transiciones';

// Al tocar una pestaña, la animación de entrada de la sección y el indicador
// arrancan juntos, sin esperar a que el navegador capture la pantalla entera.
export function changePage(...[direccion, actualizar]: Parameters<typeof cambiarPagina>) {
  if (direccion === 'tab') return actualizar();
  return cambiarPagina(direccion, actualizar);
}
