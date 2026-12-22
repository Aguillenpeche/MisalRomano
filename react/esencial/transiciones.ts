import type { Paso } from './menus/Transiciones';
export { mostrarPantalla as reveal } from './menus/Transiciones';
export { toggleDetails } from '../src/transiciones';

// El enrutador llama a reveal en el montaje de la nueva sección. Arrancar
// el cambio de inmediato mantiene el indicador sincronizado con el contenido.
export function changePage(_paso: Paso, actualizar: () => void) {
  actualizar();
}
