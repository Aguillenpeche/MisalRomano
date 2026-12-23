import { useLayoutEffect, useState } from 'react';
import { read, keep } from '../../src/modelo';
import { Grupo, Interruptor } from './Menus';
import './desenfoque.css';

const compatible = CSS.supports('selector(:has(dialog[open]))') && CSS.supports('filter', 'blur(8px)');
const transparencia = matchMedia('(prefers-reduced-transparency: reduce)');

// Se monta con la app para que también cubra los diálogos abiertos fuera de Ajustes.
export function useAjusteMenus() {
  const [activo, activar] = useState(() => read<boolean>('desenfoqueMenus', true));
  const [reducir, actualizar] = useState(transparencia.matches);
  useLayoutEffect(() => {
    const cambio = () => actualizar(transparencia.matches);
    transparencia.addEventListener('change', cambio);
    return () => transparencia.removeEventListener('change', cambio);
  }, []);
  useLayoutEffect(() => {
    const raiz = document.documentElement;
    raiz.toggleAttribute('data-em-desenfoque', compatible && activo && !reducir);
    return () => raiz.removeAttribute('data-em-desenfoque');
  }, [activo, reducir]);
  if (!compatible) return null;
  return (
    <Grupo titulo="Menús emergentes">
      <Interruptor texto="Desenfocar el fondo" activo={activo}
        cambiar={valor => { activar(valor); keep('desenfoqueMenus', valor); }}
        detalle={reducir ? 'El dispositivo tiene activada la opción de reducir transparencia.'
          : 'Si lo desactivas, el fondo se oscurecerá como antes.'}/>
    </Grupo>
  );
}
